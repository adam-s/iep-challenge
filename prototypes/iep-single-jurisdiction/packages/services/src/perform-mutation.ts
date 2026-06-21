import { DEBUG } from "@iep/domain";
import type { ActingPersona } from "@iep/domain/rights";
import type { ZodTypeAny, z } from "zod";
import type {
  MutationDefinition,
  MutationServices,
  Result,
  ValidationIssue,
} from "./types";

// Single orchestrator for the standard state-mutation pipeline. Pulls
// every cross-cutting concern out of presentation:
//   1. parse rawInput via mutation.schema
//   2. check persona.kind ∈ mutation.policy
//   3. call mutation.validate(input) if present
//   4. inside services.db.transaction:
//        a. mutation.mutate(tx, services, input, persona)
//        b. for each row of mutation.audit(output, input, persona):
//             services.audit.emit(tx, row)
//   5. return { ok: true, data: output } | { ok: false, error, issues? }
//
// Action handlers in apps/ become thin shells:
//   - resolve persona + services
//   - call performMutation
//   - on success, do revalidatePath / redirect / etc.

export async function performMutation<
  Schema extends ZodTypeAny,
  Output,
  S extends MutationServices,
>(args: {
  persona: ActingPersona;
  services: S;
  rawInput: unknown;
  mutation: MutationDefinition<Schema, Output, S>;
}): Promise<Result<Output>> {
  const { persona, services, rawInput, mutation } = args;

  // 1. Parse
  const parse = mutation.schema.safeParse(rawInput);
  if (!parse.success) {
    const issues: ValidationIssue[] = parse.error.issues.map((iss) => ({
      path: iss.path.map((p) => (typeof p === "symbol" ? String(p) : p)),
      message: iss.message,
    }));
    DEBUG("services.mutation", "parse failed", () => ({
      name: mutation.name,
      issues,
    }));
    return {
      ok: false,
      error: issues[0]?.message ?? "Invalid input",
      issues,
    };
  }
  const input = parse.data as z.infer<Schema>;

  // 2. Policy
  if (
    mutation.policy.length > 0 &&
    !mutation.policy.includes(persona.kind)
  ) {
    DEBUG("services.mutation", "policy denied", () => ({
      name: mutation.name,
      personaKind: persona.kind,
      allowed: mutation.policy,
    }));
    return { ok: false, error: "Not authorized for this action." };
  }

  // 3. Domain validator
  if (mutation.validate) {
    const v = mutation.validate(input);
    if (!v.ok) {
      DEBUG("services.mutation", "validate failed", () => ({
        name: mutation.name,
        error: v.error,
      }));
      return v;
    }
  }

  // 4. Transactional mutate + audit
  try {
    const output = await services.db.transaction(async (tx) => {
      const result = await mutation.mutate(tx, services, input, persona);
      const auditRows = mutation.audit(result, input, persona);
      for (const row of auditRows) {
        await services.audit.emit(tx, row);
      }
      return result;
    });
    return { ok: true, data: output };
  } catch (err) {
    DEBUG("services.mutation", "transaction failed", () => ({
      name: mutation.name,
      err: (err as Error).message,
      code: (err as { code?: string }).code,
    }));
    return {
      ok: false,
      error:
        (err as Error).message ||
        "Could not complete the action. Check the server log for details.",
    };
  }
}
