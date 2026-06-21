import { serviceBasisUpsertSchema } from "@iep/domain/forms";
import {
  PROHIBITED_BASIS_KEYS,
  type ProhibitedBasisKey,
  type ServiceBasisAttestationState,
} from "@iep/domain/service-basis";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-022 — record the team's attestation that service decisions were
// based on individualized needs, not on the five prohibited bases. Same
// shape contract as the transition/alt-assessment upserts: closed-key
// strict-parse, per-IEP advisory lock around the metadata jsonb r-m-w.

type ServiceBasisUpsertedServices = Pick<
  Services,
  "db" | "audit" | "serviceBasis" | "transitions" | "rights"
>;

type ServiceBasisUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: ServiceBasisAttestationState | null;
  after: ServiceBasisAttestationState;
};

const BASIS_KEYS = new Set<string>(PROHIBITED_BASIS_KEYS);

function trim(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const t = value.trim();
  return t.length > 0 ? t.slice(0, max) : undefined;
}

function parsePayload(
  raw: string,
): Pick<
  ServiceBasisAttestationState,
  "individualizationRationale" | "prohibitedBasisAcknowledged"
> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    const rationale = trim(obj.individualizationRationale, 4000);
    const ackIn = (obj.prohibitedBasisAcknowledged ?? {}) as Record<
      string,
      unknown
    >;
    const prohibitedBasisAcknowledged: ServiceBasisAttestationState["prohibitedBasisAcknowledged"] = {};
    for (const k of Object.keys(ackIn)) {
      if (!BASIS_KEYS.has(k)) continue;
      if (ackIn[k] === true) {
        prohibitedBasisAcknowledged[k as ProhibitedBasisKey] = true;
      }
    }
    return {
      individualizationRationale: rationale,
      prohibitedBasisAcknowledged,
    };
  } catch {
    return null;
  }
}

export const serviceBasisUpsertedMutation: MutationDefinition<
  typeof serviceBasisUpsertSchema,
  ServiceBasisUpsertedOutput,
  ServiceBasisUpsertedServices
> = {
  name: "iep.service_basis_upserted",
  schema: serviceBasisUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const payload = parsePayload(input.payloadJson);
    if (!payload) throw new Error("invalid service-basis payload");

    await services.serviceBasis.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) throw new Error("forbidden");

    const before = await services.serviceBasis.getForIep(tx, input.iepId);
    const nextState: ServiceBasisAttestationState = {
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: persona.personId,
    };
    const updated = await services.serviceBasis.upsertForIep(
      tx,
      input.iepId,
      nextState,
    );
    if (!updated) throw new Error("IEP not found");
    return {
      studentId: input.studentId,
      iepId: input.iepId,
      before: before ?? null,
      after: nextState,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "iep.service_basis_upserted",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iepId: output.iepId },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
