import { evaluationTransitionSchema } from "@iep/domain/forms";
import {
  canTransitionTo,
  type EvaluationSnapshot,
  type EvaluationState,
  type ReedAreasMetadata,
} from "@iep/domain/evaluations";
import type { EmitAuditInput, NewEvaluation } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

type Need = Pick<Services, "db" | "audit" | "evaluations" | "rights" | "machineDeps">;
type Out = {
  evaluationId: string;
  studentId: string;
  from: string;
  to: EvaluationState;
  before: unknown;
  after: unknown;
};

export const evaluationTransitionedMutation: MutationDefinition<
  typeof evaluationTransitionSchema,
  Out,
  Need
> = {
  name: "evaluation.transition",
  schema: evaluationTransitionSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const evalRow = await services.evaluations.get(tx, input.evaluationId);
    if (!evalRow) throw new Error("evaluation not found");

    await assertCanSeeStudent(tx, services, persona, evalRow.studentId);

    if (!canTransitionTo(evalRow.state as EvaluationState, input.to)) {
      throw new Error(`Cannot transition from ${evalRow.state} to ${input.to}.`);
    }

    const assessmentsConducted = Array.isArray(evalRow.assessmentsConducted)
      ? evalRow.assessmentsConducted
      : [];

    // OBL-006: read REED areas off ground truth so the
    // report_drafted → report_finalized guard doesn't silently bypass.
    const reedRecord = await services.evaluations.getReedForEvaluation(
      tx,
      input.evaluationId,
    );
    const reedAreas =
      (reedRecord?.metadata as
        | { evaluationAreas?: ReedAreasMetadata }
        | null
        | undefined)?.evaluationAreas ?? null;

    const proposed: EvaluationSnapshot = {
      state: evalRow.state as EvaluationState,
      consentReceivedAt: evalRow.consentReceivedAt,
      reportDueAt: input.reportDueAt ?? evalRow.reportDueAt,
      reportFinalizedAt: evalRow.reportFinalizedAt,
      eligibilityDeterminedAt: evalRow.eligibilityDeterminedAt,
      eligibilityOutcome: input.eligibilityOutcome ?? evalRow.eligibilityOutcome,
      assessmentsConducted,
      reedAreas,
    };
    const decision = services.evaluations.machine.next(
      proposed,
      { type: "advance" },
      services.machineDeps,
    );
    if (!decision.ok || decision.snapshot.state !== input.to) {
      throw new Error(decision.ok ? "Transition mismatch" : decision.reason ?? "guard failed");
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const patch: Partial<NewEvaluation> = { state: input.to };
    if (input.to === "report_finalized") {
      patch.reportFinalizedAt = todayIso;
      if (input.reportDueAt) patch.reportDueAt = input.reportDueAt;
    }
    if (input.to === "eligibility_determined") {
      patch.eligibilityDeterminedAt = todayIso;
      if (input.eligibilityOutcome) {
        patch.eligibilityOutcome = input.eligibilityOutcome;
      }
    }
    if (input.to === "report_drafted" && input.reportDueAt) {
      patch.reportDueAt = input.reportDueAt;
    }

    const after = await services.evaluations.update(tx, input.evaluationId, patch);
    if (!after) throw new Error("evaluation vanished mid-update");
    return {
      evaluationId: input.evaluationId,
      studentId: evalRow.studentId,
      from: evalRow.state,
      to: input.to,
      before: evalRow,
      after,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: `evaluation.${output.to}`,
      resourceKind: "evidence",
      resourceId: output.evaluationId,
      metadata: {
        studentId: output.studentId,
        from: output.from,
        to: output.to,
      },
      before: output.before,
      after: output.after,
    },
  ],
};
