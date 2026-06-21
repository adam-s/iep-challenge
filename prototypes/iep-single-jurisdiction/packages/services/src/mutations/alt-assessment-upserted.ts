import { altAssessmentUpsertSchema } from "@iep/domain/forms";
import {
  ALT_ASSESSMENT_CONTENT_AREA_KEYS,
  type AltAssessmentAreaEntry,
  type AltAssessmentContentAreaKey,
  type AltAssessmentParticipation,
  type AltAssessmentState,
} from "@iep/domain/alt-assessment";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-029 — record per-content-area assessment participation + the
// 3-field justification when alternate is selected. Mirrors the
// transition-upserted pattern: closed-key strict-parse, advisory lock
// around the read-modify-write of ieps.metadata.alternateAssessment.

type AltAssessmentUpsertedServices = Pick<
  Services,
  "db" | "audit" | "altAssessment" | "transitions" | "rights"
>;

type AltAssessmentUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: AltAssessmentState | null;
  after: AltAssessmentState;
};

const AREA_KEYS = new Set<string>(ALT_ASSESSMENT_CONTENT_AREA_KEYS);
const PARTICIPATIONS = new Set<AltAssessmentParticipation>([
  "general",
  "alternate",
  "not_participating",
]);

function trim(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const t = value.trim();
  return t.length > 0 ? t.slice(0, max) : undefined;
}

function parsePayload(raw: string): Pick<AltAssessmentState, "areas"> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    const areasIn = (obj.areas ?? {}) as Record<string, unknown>;
    const areas: AltAssessmentState["areas"] = {};
    for (const k of Object.keys(areasIn)) {
      if (!AREA_KEYS.has(k)) continue;
      const entry = areasIn[k] as Record<string, unknown> | undefined;
      if (!entry || typeof entry !== "object") continue;
      const participationRaw = entry.participation as AltAssessmentParticipation;
      if (!PARTICIPATIONS.has(participationRaw)) continue;
      const value: AltAssessmentAreaEntry = {
        participation: participationRaw,
      };
      if (participationRaw === "alternate") {
        const reasonNotGeneral = trim(entry.reasonNotGeneral, 2000);
        const reasonAlternateAppropriate = trim(
          entry.reasonAlternateAppropriate,
          2000,
        );
        if (reasonNotGeneral) value.reasonNotGeneral = reasonNotGeneral;
        if (reasonAlternateAppropriate)
          value.reasonAlternateAppropriate = reasonAlternateAppropriate;
      }
      const elJointDocumentation = trim(entry.elJointDocumentation, 2000);
      if (elJointDocumentation) value.elJointDocumentation = elJointDocumentation;
      const accommodationsDetail = trim(entry.accommodationsDetail, 2000);
      if (accommodationsDetail && participationRaw !== "not_participating") {
        value.accommodationsDetail = accommodationsDetail;
      }
      areas[k as AltAssessmentContentAreaKey] = value;
    }
    return { areas };
  } catch {
    return null;
  }
}

export const altAssessmentUpsertedMutation: MutationDefinition<
  typeof altAssessmentUpsertSchema,
  AltAssessmentUpsertedOutput,
  AltAssessmentUpsertedServices
> = {
  name: "iep.alt_assessment_upserted",
  schema: altAssessmentUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const payload = parsePayload(input.payloadJson);
    if (!payload) throw new Error("invalid alt-assessment payload");

    await services.altAssessment.acquireIepLock(tx, input.iepId);
    // Reuse the transitions service's getIepById — it's the same query
    // shape and the alt-assessment wrapper doesn't carry one.
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) throw new Error("forbidden");

    const before = await services.altAssessment.getForIep(tx, input.iepId);
    const nextState: AltAssessmentState = {
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: persona.personId,
    };
    const updated = await services.altAssessment.upsertForIep(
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
      action: "iep.alt_assessment_upserted",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iepId: output.iepId },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
