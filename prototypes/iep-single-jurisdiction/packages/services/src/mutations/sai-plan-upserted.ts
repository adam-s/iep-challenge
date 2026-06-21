import { saiPlanUpsertSchema } from "@iep/domain/forms";
import {
  SAI_ASSESSMENTS,
  SAI_MODALITIES,
  type SAIAssessment,
  type SAIModality,
  type SAIPlanState,
} from "@iep/domain/sai";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-032 — upsert the Supplemental Accelerated Instruction plan for an
// IEP. Each call replaces the plan; the readiness gate (listSaiPlanGaps)
// is read-side so the team can stage partial drafts.

type SaiUpsertedServices = Pick<
  Services,
  "db" | "audit" | "saiPlan" | "transitions" | "rights"
>;

type SaiUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: SAIPlanState | null;
  after: SAIPlanState;
};

const ASSESSMENT_KEYS = new Set<string>(SAI_ASSESSMENTS.map((a) => a.key));
const MODALITY_KEYS = new Set<string>(SAI_MODALITIES.map((m) => m.key));

function trim(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const t = value.trim();
  return t.length > 0 ? t.slice(0, max) : undefined;
}

function parseNumber(value: unknown, min: number, max: number): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < min || value > max) return undefined;
    return value;
  }
  if (typeof value === "string") {
    const n = Number.parseFloat(value);
    if (Number.isFinite(n) && n >= min && n <= max) return n;
  }
  return undefined;
}

function parseAssessment(value: unknown): SAIAssessment | undefined {
  if (typeof value === "string" && ASSESSMENT_KEYS.has(value)) {
    return value as SAIAssessment;
  }
  return undefined;
}

function parseModality(value: unknown): SAIModality | undefined {
  if (typeof value === "string" && MODALITY_KEYS.has(value)) {
    return value as SAIModality;
  }
  return undefined;
}

function parsePayload(raw: string): Omit<SAIPlanState, "updatedAt" | "updatedBy"> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    return {
      assessment: parseAssessment(obj.assessment),
      gradeLevel: parseNumber(obj.gradeLevel, 1, 12),
      subjectArea: trim(obj.subjectArea, 200),
      modality: parseModality(obj.modality),
      totalHoursPlanned: parseNumber(obj.totalHoursPlanned, 0, 2000),
      scheduleSummary: trim(obj.scheduleSummary, 2000),
      instructor: trim(obj.instructor, 200),
      instructorTraining: trim(obj.instructorTraining, 2000),
      materials: trim(obj.materials, 2000),
      parentCopyDeliveredAt: trim(obj.parentCopyDeliveredAt, 40),
    };
  } catch {
    return null;
  }
}

export const saiPlanUpsertedMutation: MutationDefinition<
  typeof saiPlanUpsertSchema,
  SaiUpsertedOutput,
  SaiUpsertedServices
> = {
  name: "iep.sai_plan_upserted",
  schema: saiPlanUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const payload = parsePayload(input.payloadJson);
    if (!payload) throw new Error("invalid SAI plan payload");

    await services.saiPlan.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) throw new Error("forbidden");

    const before = await services.saiPlan.getForIep(tx, input.iepId);
    const nextState: SAIPlanState = {
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: persona.personId,
    };
    const updated = await services.saiPlan.upsertForIep(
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
      action: "iep.sai_plan_upserted",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iepId: output.iepId },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
