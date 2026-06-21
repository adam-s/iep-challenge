/**
 * Directory server actions — the canary for the access-control
 * framework migration (Phase A / T1 per
 * `plugin2/temp/access-control-design.md`).
 *
 * Every action declares its policy by qualified name (`directory.X`)
 * + a static targetShape; the framework's `ServerActionRegistry`
 * evaluates the policy before the handler runs and writes a
 * `access_control.denied` audit row on refusal. Handlers access
 * plugin-internal state (the SQLite store) via the bind-on-activate
 * singleton in `./store.ts`.
 */
import type { ServerActionContext } from "@plugin/core";
import { defineServerAction } from "@plugin/core";
import { PERSONA_KINDS, type PersonaKind } from "@plugin/domain-rights";
import { matterApiRef, type MatterApi } from "@plugin/matter";
import { computeStopgapEndsAt, iepConfigApiRef, type IepConfigApi } from "@plugin/plugin-iep";
import { SEED_PARTIES } from "./seed.js";
import {
  getDirectoryStore,
  PREDICATE_BY_EDGE_KIND,
  type AddPersonInput,
} from "./store.js";
import type { MatterEdgeKind } from "./types.js";

const SEED_KIND_BY_ID: ReadonlyMap<string, PersonaKind> = new Map(
  SEED_PARTIES.map((p) => [p.id, p.kind]),
);

function resolveActorKind(actor: string): PersonaKind | undefined {
  const seedKind = SEED_KIND_BY_ID.get(actor);
  if (seedKind !== undefined) return seedKind;
  return getDirectoryStore().getById(actor)?.kind;
}

const PERSONA_KIND_SET: ReadonlySet<string> = new Set(PERSONA_KINDS);

export interface AddPersonResult {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PersonaKind;
}

 
function asObject(raw: unknown, action: string): Record<string, unknown> {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: input must be an object`);
  }
  return raw as Record<string, unknown>;
}

function nonEmptyString(
  value: unknown,
  field: string,
  action: string,
): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${action}: "${field}" must be a non-empty string`);
  }
  return value.trim();
}

function deriveInitials(displayName: string): string {
  const tokens = displayName.split(/\s+/).filter((t) => t.length > 0);
  if (tokens.length === 0) return "?";
  const first = tokens[0]!.charAt(0);
  const last = tokens.length > 1 ? tokens[tokens.length - 1]!.charAt(0) : "";
  return (first + last).toUpperCase();
}

const MATTER_EDGE_KINDS: ReadonlySet<MatterEdgeKind> = new Set([
  "case_manager",
  "family",
  "teacher",
  "student",
  "evaluator",
]);

function shortId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

 
async function withAudit<R>(
  ctx: ServerActionContext<Record<string, unknown>>,
  spec: {
    readonly eventId: string;
    readonly severityLevel?: "low" | "medium" | "high" | "critical";
    readonly meta: Readonly<Record<string, unknown>>;
    readonly successMeta?: (result: R) => Readonly<Record<string, unknown>>;
  },
  fn: () => R | Promise<R>,
): Promise<R> {
  const event = ctx.auditor.createEvent({
    eventId: spec.eventId,
    ...(spec.severityLevel !== undefined
      ? { severityLevel: spec.severityLevel }
      : {}),
    meta: spec.meta,
  });
  try {
    const result = await fn();
    await event.success(
      spec.successMeta !== undefined ? spec.successMeta(result) : undefined,
    );
    return result;
  } catch (err) {
    await event.fail(err);
    throw err;
  }
}

export const addPersonAction = defineServerAction<
  {
    readonly id: string;
    readonly displayName: string;
    readonly kind: PersonaKind;
    readonly role: string;
    readonly initials?: string;
  },
  AddPersonResult
>({
  name: "addPerson",
  policy: "directory.addPerson",
  targetShape: {},
  validateInput(raw): {
    readonly id: string;
    readonly displayName: string;
    readonly kind: PersonaKind;
    readonly role: string;
    readonly initials?: string;
  } {
    const r = asObject(raw, "directory.addPerson");
    const id = nonEmptyString(r["id"], "id", "directory.addPerson");
    const displayName = nonEmptyString(
      r["displayName"],
      "displayName",
      "directory.addPerson",
    );
    const kind = nonEmptyString(r["kind"], "kind", "directory.addPerson");
    if (!PERSONA_KIND_SET.has(kind)) {
      throw new Error(
        `directory.addPerson: "kind" must be one of ${PERSONA_KINDS.join(", ")} (got "${kind}")`,
      );
    }
    const role = nonEmptyString(r["role"], "role", "directory.addPerson");
    const initials = r["initials"];
    const base = { id, displayName, kind: kind as PersonaKind, role };
    return initials === undefined
      ? base
      : {
          ...base,
          initials: nonEmptyString(initials, "initials", "directory.addPerson"),
        };
  },
  async handler(input, ctx): Promise<AddPersonResult> {
    const store = getDirectoryStore();
    const initials =
      input.initials !== undefined && input.initials.length > 0
        ? input.initials
        : deriveInitials(input.displayName);
    return withAudit(
      ctx,
      {
        eventId: "directory.person_added",
        severityLevel: "low",
        meta: {
          partyId: input.id,
          kind: input.kind,
          displayName: input.displayName,
        },
      },
      () => {
        const writeInput: AddPersonInput = {
          id: input.id,
          displayName: input.displayName,
          kind: input.kind,
          role: input.role,
          initials,
          createdByPartyId: ctx.actor,
        };
        const created = store.addPerson(writeInput);
        return {
          id: created.id,
          displayName: created.displayName,
          kind: created.kind,
        };
      },
    );
  },
});

interface AttachInputShape {
  readonly partyId: string;
  readonly matterId: string;
  readonly edgeKind: MatterEdgeKind;
}

function validateAttachInput(raw: unknown): AttachInputShape {
  const r = asObject(raw, "directory action");
  const partyId = r["partyId"];
  if (typeof partyId !== "string" || partyId.length === 0) {
    throw new Error("directory action: partyId is required");
  }
  const matterId = r["matterId"];
  if (typeof matterId !== "string" || matterId.length === 0) {
    throw new Error("directory action: matterId is required");
  }
  const edgeKind = r["edgeKind"];
  if (
    typeof edgeKind !== "string" ||
    !MATTER_EDGE_KINDS.has(edgeKind as MatterEdgeKind)
  ) {
    throw new Error(
      `directory action: edgeKind must be one of ${[...MATTER_EDGE_KINDS].join(", ")} (got "${String(edgeKind)}")`,
    );
  }
  return { partyId, matterId, edgeKind: edgeKind as MatterEdgeKind };
}

export const attachToMatterAction = defineServerAction<
  AttachInputShape,
  { readonly id: string }
>({
  name: "attachToMatter",
  policy: "directory.attachToMatter",
  targetShape: {
    partyId: "string",
    matterId: "string",
    edgeKind: "string",
  },
  validateInput: validateAttachInput,
  async handler(input, ctx): Promise<{ readonly id: string }> {
    const store = getDirectoryStore();
    const predicate = PREDICATE_BY_EDGE_KIND[input.edgeKind];
    const id = shortId(`${input.edgeKind}-${input.matterId}`);
    return withAudit(
      ctx,
      {
        eventId: "directory.matter_attached",
        severityLevel: "low",
        meta: { ...input, predicate },
      },
      () => {
        store.addEdge({
          partyId: input.partyId,
          matterId: input.matterId,
          predicate,
          id,
        });
        return { id };
      },
    );
  },
});

export const detachFromMatterAction = defineServerAction<
  AttachInputShape,
  { readonly removed: number }
>({
  name: "detachFromMatter",
  policy: "directory.detachFromMatter",
  targetShape: {
    partyId: "string",
    matterId: "string",
    edgeKind: "string",
  },
  validateInput: validateAttachInput,
  async handler(input, ctx): Promise<{ readonly removed: number }> {
    const store = getDirectoryStore();
    const predicate = PREDICATE_BY_EDGE_KIND[input.edgeKind];
    return withAudit(
      ctx,
      {
        eventId: "directory.matter_detached",
        severityLevel: "low",
        meta: { ...input, predicate },
        successMeta: ({ removed }) => ({ removed }),
      },
      () => ({
        removed: store.endEdge({
          partyId: input.partyId,
          matterId: input.matterId,
          predicate,
        }),
      }),
    );
  },
});

interface ChangeKindInputShape {
  readonly partyId: string;
  readonly newKind: PersonaKind;
}

function validateChangeKindInput(raw: unknown): ChangeKindInputShape {
  const r = asObject(raw, "directory.changeKind");
  const partyId = r["partyId"];
  if (typeof partyId !== "string" || partyId.length === 0) {
    throw new Error("directory.changeKind: partyId is required");
  }
  const newKind = r["newKind"];
  if (typeof newKind !== "string" || !PERSONA_KIND_SET.has(newKind)) {
    throw new Error(
      `directory.changeKind: newKind must be one of ${PERSONA_KINDS.join(", ")} (got "${String(newKind)}")`,
    );
  }
  return { partyId, newKind: newKind as PersonaKind };
}

interface GrantInputShape extends AttachInputShape {
  readonly startAt?: string;
  readonly endAt?: string;
}

function validateGrantInput(raw: unknown): GrantInputShape {
  const base = validateAttachInput(raw);
  const r = asObject(raw, "directory.grantEdge");
  const startAt = r["startAt"];
  if (startAt !== undefined && typeof startAt !== "string") {
    throw new Error("directory.grantEdge: startAt must be ISO 8601 string");
  }
  const endAt = r["endAt"];
  if (endAt !== undefined && typeof endAt !== "string") {
    throw new Error("directory.grantEdge: endAt must be ISO 8601 string");
  }
  return {
    ...base,
    ...(startAt !== undefined ? { startAt } : {}),
    ...(endAt !== undefined ? { endAt } : {}),
  };
}

export const grantEdgeAction = defineServerAction<
  GrantInputShape,
  { readonly id: string }
>({
  name: "grantEdge",
  policy: "directory.grantEdge",
  targetShape: {
    partyId: "string",
    matterId: "string",
    edgeKind: "string",
  },
  validateInput: validateGrantInput,
  async handler(input, ctx): Promise<{ readonly id: string }> {
    const store = getDirectoryStore();
    const predicate = PREDICATE_BY_EDGE_KIND[input.edgeKind];
    const id = shortId(`grant-${input.edgeKind}-${input.matterId}`);
    return withAudit(
      ctx,
      {
        eventId: "directory.edge_granted",
        severityLevel: "medium",
        meta: { ...input, id, predicate, grantedBy: ctx.actor },
      },
      () => {
        store.addEdge({
          partyId: input.partyId,
          matterId: input.matterId,
          predicate,
          id,
          grantedBy: ctx.actor,
          ...(input.startAt !== undefined ? { startAt: input.startAt } : {}),
          ...(input.endAt !== undefined ? { endAt: input.endAt } : {}),
        });
        return { id };
      },
    );
  },
});

interface RevokeInputShape extends AttachInputShape {
  readonly atTime?: string;
}

function validateRevokeInput(raw: unknown): RevokeInputShape {
  const base = validateAttachInput(raw);
  const r = asObject(raw, "directory.revokeEdge");
  const atTime = r["atTime"];
  if (atTime !== undefined && typeof atTime !== "string") {
    throw new Error("directory.revokeEdge: atTime must be ISO 8601 string");
  }
  return atTime !== undefined ? { ...base, atTime } : base;
}

export const revokeEdgeAction = defineServerAction<
  RevokeInputShape,
  { readonly revoked: number }
>({
  name: "revokeEdge",
  policy: "directory.revokeEdge",
  targetShape: {
    partyId: "string",
    matterId: "string",
    edgeKind: "string",
  },
  validateInput: validateRevokeInput,
  async handler(input, ctx): Promise<{ readonly revoked: number }> {
    const store = getDirectoryStore();
    const predicate = PREDICATE_BY_EDGE_KIND[input.edgeKind];
    return withAudit(
      ctx,
      {
        eventId: "directory.edge_revoked",
        severityLevel: "medium",
        meta: { ...input, predicate, revokedBy: ctx.actor },
        successMeta: ({ revoked }) => ({ revoked }),
      },
      () => ({
        revoked: store.endEdge({
          partyId: input.partyId,
          matterId: input.matterId,
          predicate,
          ...(input.atTime !== undefined ? { atTime: input.atTime } : {}),
        }),
      }),
    );
  },
});

interface UpdatePersonInputShape {
  readonly partyId: string;
  readonly displayName?: string;
  readonly role?: string;
  readonly initials?: string;
}

function validateUpdatePersonInput(raw: unknown): UpdatePersonInputShape {
  const r = asObject(raw, "directory.updatePerson");
  const partyId = nonEmptyString(r["partyId"], "partyId", "directory.updatePerson");
  const out: { -readonly [K in keyof UpdatePersonInputShape]: UpdatePersonInputShape[K] } = {
    partyId,
  };
  for (const field of ["displayName", "role", "initials"] as const) {
    const v = r[field];
    if (v !== undefined) {
      out[field] = nonEmptyString(v, field, "directory.updatePerson");
    }
  }
  if (
    out.displayName === undefined &&
    out.role === undefined &&
    out.initials === undefined
  ) {
    throw new Error(
      "directory.updatePerson: at least one of displayName / role / initials is required",
    );
  }
  return out;
}

export const updatePersonAction = defineServerAction<
  UpdatePersonInputShape,
  { readonly partyId: string }
>({
  name: "updatePerson",
  policy: "directory.updatePerson",
  targetShape: { partyId: "string" },
  validateInput: validateUpdatePersonInput,
  async handler(input, ctx): Promise<{ readonly partyId: string }> {
    const store = getDirectoryStore();
    return withAudit(
      ctx,
      {
        eventId: "directory.person_updated",
        severityLevel: "low",
        meta: { ...input },
      },
      () => {
        const updated = store.updatePerson(input);
        return { partyId: updated.id };
      },
    );
  },
});

// Client payload — only the two facts the form actually knows. The
// receivedAt + stopgapEndsAt dates are computed server-side from the
// configured §300.323(e) timeline so they can't drift from the rule.
interface TransferInClientInputShape {
  readonly priorDistrict: string;
  readonly priorIepDate: string;
}

interface AddStudentInputShape {
  readonly studentId: string;
  readonly displayName: string;
  readonly initials?: string;
  readonly transferIn?: TransferInClientInputShape;
}

function validateTransferIn(
  raw: unknown,
  action: string,
): TransferInClientInputShape {
  const r = asObject(raw, action);
  return {
    priorDistrict: nonEmptyString(r["priorDistrict"], "priorDistrict", action),
    priorIepDate: nonEmptyString(r["priorIepDate"], "priorIepDate", action),
  };
}

function validateAddStudentInput(raw: unknown): AddStudentInputShape {
  const r = asObject(raw, "directory.addStudent");
  const studentId = nonEmptyString(r["studentId"], "studentId", "directory.addStudent");
  const displayName = nonEmptyString(
    r["displayName"],
    "displayName",
    "directory.addStudent",
  );
  const initials = r["initials"];
  const transferInRaw = r["transferIn"];
  const base: AddStudentInputShape = { studentId, displayName };
  const withInitials: AddStudentInputShape =
    initials === undefined
      ? base
      : {
          ...base,
          initials: nonEmptyString(initials, "initials", "directory.addStudent"),
        };
  return transferInRaw === undefined
    ? withInitials
    : {
        ...withInitials,
        transferIn: validateTransferIn(transferInRaw, "directory.addStudent.transferIn"),
      };
}

const ADD_STUDENT_DEPS = {
  matters: matterApiRef,
  iepConfig: iepConfigApiRef,
} as const;

export const addStudentAction = defineServerAction<
  AddStudentInputShape,
  { readonly studentId: string; readonly partyId: string },
  typeof ADD_STUDENT_DEPS
>({
  name: "addStudent",
  policy: "directory.addStudent",
  targetShape: { studentId: "string" },
  deps: ADD_STUDENT_DEPS,
  validateInput: validateAddStudentInput,
  async handler(
    input,
    ctx,
  ): Promise<{ readonly studentId: string; readonly partyId: string }> {
    const matters: MatterApi = ctx.deps.matters;
    const store = getDirectoryStore();
    const partyId = `party-${input.studentId}`;
    const matterTitle = input.displayName;
    const initials =
      input.initials !== undefined && input.initials.length > 0
        ? input.initials
        : deriveInitials(input.displayName);
    return withAudit(
      ctx,
      {
        eventId: "directory.student_added",
        severityLevel: "low",
        meta: { studentId: input.studentId, partyId, displayName: input.displayName },
      },
      () => {
        let identifiers: Readonly<Record<string, unknown>> = {};
        if (input.transferIn !== undefined) {
          const iepConfig: IepConfigApi = ctx.deps.iepConfig;
          const receivedAt = new Date();
          const stopgapEndsAt = computeStopgapEndsAt(
            receivedAt,
            iepConfig.resolveTimeline,
          );
          identifiers = {
            transferIn: {
              priorDistrict: input.transferIn.priorDistrict,
              priorIepDate: input.transferIn.priorIepDate,
              receivedAt: receivedAt.toISOString().slice(0, 10),
              stopgapEndsAt,
            },
          };
        }
        matters.createMatter({
          id: input.studentId,
          type: "student",
          title: matterTitle,
          ...(input.transferIn !== undefined ? { identifiers } : {}),
        });
        
        store.addPerson({
          id: partyId,
          displayName: input.displayName,
          kind: "student",
          role: "Student",
          initials,
          createdByPartyId: ctx.actor,
        });
        
        store.addEdge({
          id: `is-${input.studentId}`,
          predicate: PREDICATE_BY_EDGE_KIND.student,
          partyId,
          matterId: input.studentId,
          grantedBy: ctx.actor,
        });
        if (resolveActorKind(ctx.actor) === "case_manager") {
          store.addEdge({
            id: `cm-${input.studentId}-${ctx.actor}`,
            predicate: PREDICATE_BY_EDGE_KIND.case_manager,
            partyId: ctx.actor,
            matterId: input.studentId,
            grantedBy: ctx.actor,
          });
        }
        return { studentId: input.studentId, partyId };
      },
    );
  },
});

export const changeKindAction = defineServerAction<
  ChangeKindInputShape,
  { readonly partyId: string; readonly newKind: PersonaKind }
>({
  name: "changeKind",
  policy: "directory.changeKind",
  targetShape: { partyId: "string", newKind: "string" },
  validateInput: validateChangeKindInput,
  async handler(
    input,
    ctx,
  ): Promise<{ readonly partyId: string; readonly newKind: PersonaKind }> {
    const store = getDirectoryStore();
    return withAudit(
      ctx,
      {
        eventId: "directory.kind_changed",
        severityLevel: "medium",
        meta: { ...input },
      },
      () => {
        const updated = store.changeKind(input);
        return { partyId: updated.id, newKind: updated.kind };
      },
    );
  },
});
