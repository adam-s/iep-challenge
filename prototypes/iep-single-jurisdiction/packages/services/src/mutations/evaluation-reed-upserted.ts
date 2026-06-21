import { evaluationReedUpsertSchema, REED_DECISIONS } from "@iep/domain/forms";
import {
  REED_AREAS,
  type ReedAreasMetadata,
  type ReedDecision,
} from "@iep/domain/evaluations";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

type Need = Pick<Services, "db" | "audit" | "evaluations" | "rights">;
type Out = {
  evaluationId: string;
  studentId: string;
  reedId: string;
  before: unknown;
  after: unknown;
  isUpdate: boolean;
};

function parseAttendees(raw: string): Array<{ displayName: string; role?: string }> {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (a): a is { displayName: string; role?: string } =>
          a &&
          typeof a === "object" &&
          typeof (a as { displayName?: unknown }).displayName === "string",
      )
      .map((a) => ({
        displayName: a.displayName.trim(),
        role:
          typeof a.role === "string" && a.role.trim().length > 0
            ? a.role.trim()
            : undefined,
      }))
      .filter((a) => a.displayName.length > 0);
  } catch {
    return [];
  }
}

function parseAreas(raw: string): ReedAreasMetadata | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const out: Partial<ReedAreasMetadata> = {};
    // OBL-006: accept partial entries — areas with invalid/missing
    // decisions are dropped; the caller checks "at least one area"
    // downstream.
    for (const area of REED_AREAS) {
      const entry = (parsed as Record<string, unknown>)[area];
      if (!entry || typeof entry !== "object") continue;
      const decision = (entry as Record<string, unknown>).decision;
      if (
        typeof decision !== "string" ||
        !REED_DECISIONS.includes(decision as ReedDecision)
      ) continue;
      const rationale = (entry as Record<string, unknown>).rationale;
      out[area] = {
        decision: decision as ReedDecision,
        rationale:
          typeof rationale === "string" && rationale.trim().length > 0
            ? rationale.trim()
            : undefined,
      };
    }
    if (Object.keys(out).length === 0) return null;
    return out as ReedAreasMetadata;
  } catch {
    return null;
  }
}

export const evaluationReedUpsertedMutation: MutationDefinition<
  typeof evaluationReedUpsertSchema,
  Out,
  Need
> = {
  name: "reed.upserted",
  schema: evaluationReedUpsertSchema,
  // Aligned with the REED page's requirePersonaKind. Specialist is
  // the canonical author of a §300.305 review — leaving them out of
  // the policy made the route accept their visit but the mutation
  // silently reject the submit, with no persistence and no error
  // surfaced to the harness or the operator. CLAUDE.md's "legal
  // floor has three enforcement points; align them or document the
  // divergence" pattern.
  policy: ["specialist", "case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const evalRow = await services.evaluations.get(tx, input.evaluationId);
    if (!evalRow) throw new Error("evaluation not found");
    // REED is a §300.305 pre-evaluation review. Refuse on terminal states.
    if (
      evalRow.state === "report_finalized" ||
      evalRow.state === "eligibility_determined"
    ) {
      throw new Error(
        "REED can't be edited after the evaluation report is finalized — start a new evaluation.",
      );
    }
    await assertCanSeeStudent(tx, services, persona, evalRow.studentId);

    const areas = parseAreas(input.areasJson);
    if (!areas) {
      throw new Error(
        "Capture at least one §300.305 area decision before saving the REED (OBL-006).",
      );
    }
    const attendees = parseAttendees(input.attendeesJson);

    const additionalAssessmentsNeeded = (
      Object.values(areas) as ReadonlyArray<{ decision: ReedDecision }>
    ).some((a) => a.decision === "additional_assessment_needed");

    const before = await services.evaluations.getReedForEvaluation(
      tx,
      input.evaluationId,
    );
    const after = await services.evaluations.upsertReedForEvaluation(tx, {
      studentId: evalRow.studentId,
      evaluationId: input.evaluationId,
      conductedAt: input.conductedAt,
      parentInformedOfRightToRequestAt: input.parentInformedAt ?? null,
      attendees,
      additionalAssessmentsNeeded,
      rationale: input.rationale ?? null,
      metadata: { evaluationAreas: areas },
    });
    return {
      evaluationId: input.evaluationId,
      studentId: evalRow.studentId,
      reedId: after.id,
      before: before ?? null,
      after,
      isUpdate: !!before,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: output.isUpdate ? "reed.updated" : "reed.created",
      resourceKind: "evidence",
      resourceId: output.reedId,
      metadata: {
        studentId: output.studentId,
        evaluationId: output.evaluationId,
      },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
