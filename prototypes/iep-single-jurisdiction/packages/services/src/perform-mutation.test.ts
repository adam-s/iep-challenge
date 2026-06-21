import type { ActingPersona } from "@iep/domain/rights";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { performMutation } from "./perform-mutation";
import type {
  MutationDefinition,
  MutationServices,
  Result,
} from "./types";

// Tests for the orchestration pipeline. A fake services object provides
// in-memory db.transaction and an audit-emit collector so the tests can
// assert what audit rows actually fired.

interface AuditRow {
  action: string;
  resourceId: string;
}

function fakeServices(): MutationServices & {
  audit: { emit: ReturnType<typeof vi.fn>; emitted: AuditRow[] };
} {
  const emitted: AuditRow[] = [];
  const emit = vi.fn(async (_tx: unknown, row: AuditRow) => {
    emitted.push(row);
    return { auditLogId: `audit-${emitted.length}`, domainEventId: `event-${emitted.length}` };
  });
  return {
    db: {
      transaction: async <R>(fn: (tx: never) => Promise<R>): Promise<R> => {
        return fn(undefined as never);
      },
    },
    audit: { emit: emit as never, emitted } as never,
  };
}

const persona: ActingPersona = {
  personId: "p1",
  displayName: "Alice Admin",
  kind: "administrator",
};

const schema = z.object({ studentId: z.string().uuid() });
type Input = z.infer<typeof schema>;

function mutation(
  overrides: Partial<
    MutationDefinition<typeof schema, { id: string }>
  > = {},
): MutationDefinition<typeof schema, { id: string }> {
  return {
    name: "test.act",
    schema,
    policy: ["administrator"],
    mutate: async (_tx, _services, input: Input) => ({ id: `out-${input.studentId}` }),
    audit: (output, _input, p) => [
      {
        actorPersonId: p.personId,
        action: "test.act",
        resourceKind: "student",
        resourceId: output.id,
      },
    ],
    ...overrides,
  } as MutationDefinition<typeof schema, { id: string }>;
}

describe("performMutation", () => {
  it("success path: parses, authorizes, validates, mutates, emits audit", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona,
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation(),
    });

    expect(result).toEqual({
      ok: true,
      data: { id: "out-123e4567-e89b-42d3-a456-556642440000" },
    });
    expect(services.audit.emit).toHaveBeenCalledTimes(1);
    expect(services.audit.emitted[0]?.action).toBe("test.act");
  });

  it("policy denial: caller's persona.kind not in mutation.policy", async () => {
    const services = fakeServices();
    const teacher: ActingPersona = { ...persona, kind: "teacher" };
    const result = await performMutation({
      persona: teacher,
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation({ policy: ["administrator", "case_manager"] }),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/not authorized/i);
    }
    expect(services.audit.emit).not.toHaveBeenCalled();
  });

  it("schema parse failure: returns first issue + skips mutate/audit", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona,
      services,
      rawInput: { studentId: "not-a-uuid" },
      mutation: mutation(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues?.length).toBeGreaterThan(0);
    }
    expect(services.audit.emit).not.toHaveBeenCalled();
  });

  it("validate failure: schema OK but domain validator rejects, no audit", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona,
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation({
        validate: (): Result<void> => ({
          ok: false,
          error: "missing required field foo",
        }),
      }),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/missing required field/);
    }
    expect(services.audit.emit).not.toHaveBeenCalled();
  });

  it("mutator throws: returns error, no audit row landed", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona,
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation({
        mutate: async () => {
          throw new Error("backing store failure");
        },
      }),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/backing store failure/);
    }
    expect(services.audit.emit).not.toHaveBeenCalled();
  });

  it("multi-row audit: one mutation can emit multiple audit rows", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona,
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation({
        audit: (output, _input, p) => [
          {
            actorPersonId: p.personId,
            action: "test.act",
            resourceKind: "student",
            resourceId: output.id,
          },
          {
            actorPersonId: p.personId,
            action: "test.sideeffect",
            resourceKind: "student",
            resourceId: output.id,
          },
        ],
      }),
    });

    expect(result.ok).toBe(true);
    expect(services.audit.emit).toHaveBeenCalledTimes(2);
    expect(services.audit.emitted.map((r) => r.action)).toEqual([
      "test.act",
      "test.sideeffect",
    ]);
  });

  it("empty policy means no kind is rejected purely by policy (auth enforced upstream)", async () => {
    const services = fakeServices();
    const result = await performMutation({
      persona: { ...persona, kind: "guardian" },
      services,
      rawInput: { studentId: "123e4567-e89b-42d3-a456-556642440000" },
      mutation: mutation({ policy: [] }),
    });

    // empty policy = no policy check; mutation still runs
    expect(result.ok).toBe(true);
  });
});
