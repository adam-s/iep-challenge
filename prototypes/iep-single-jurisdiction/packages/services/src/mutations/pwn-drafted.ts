import { pwnDraftSchema } from "@iep/domain/forms";
import { validatePwn } from "@iep/domain/pwn";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// PWN draft creation. The §300.503(b) finalization-readiness check
// (validatePwn) runs at draft time too — drafts must already carry all
// seven required content elements before they're persisted, otherwise
// the send-step guard would have to re-derive the same complaint.
//
// Policy: case_manager originates and administrator may also originate
// per decision-0004. Guardian is the recipient — never the author.

type PwnDraftedServices = Pick<Services, "db" | "audit" | "pwns" | "rights">;

type PwnDraftedOutput = { id: string; studentId: string };

export const pwnDraftedMutation: MutationDefinition<
  typeof pwnDraftSchema,
  PwnDraftedOutput,
  PwnDraftedServices
> = {
  name: "pwn.drafted",
  schema: pwnDraftSchema,
  policy: ["administrator", "case_manager"],

  validate: (input): Result<void> => {
    const v = validatePwn({
      triggerEvent: input.triggerEvent,
      triggerScope: input.triggerScope,
      parentLanguage: input.parentLanguage,
      actionDescription: input.actionDescription,
      rationale: input.rationale,
      evaluationBasis: input.evaluationBasis,
      proceduralSafeguardsStatement: input.proceduralSafeguardsStatement,
      parentAssistanceSources: input.parentAssistanceSources,
      optionsConsidered: input.optionsConsidered,
      otherRelevantFactors: input.otherRelevantFactors,
    });
    if (!v.ok) {
      const count = v.reasons.length;
      return {
        ok: false,
        error: `Cannot submit: ${count} §300.503(b) field${count === 1 ? "" : "s"} still incomplete.`,
      };
    }
    return { ok: true, data: undefined };
  },

  mutate: async (tx, services, input, persona) => {
    // Caseload gate for non-administrators: re-check at the action
    // boundary so a hand-crafted POST can't bind a PWN to a student
    // outside the case manager's caseload. The page-render gate already
    // enforces this for the initial draft view.
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("That student isn't on your caseload.");
      }
    }

    const row = await services.pwns.create(tx, {
      studentId: input.studentId,
      triggerEvent: input.triggerEvent,
      triggerScope: input.triggerScope,
      parentLanguage: input.parentLanguage,
      actionDescription: input.actionDescription,
      rationale: input.rationale,
      evaluationBasis: input.evaluationBasis,
      proceduralSafeguardsStatement: input.proceduralSafeguardsStatement,
      parentAssistanceSources: input.parentAssistanceSources,
      optionsConsidered: input.optionsConsidered,
      otherRelevantFactors: input.otherRelevantFactors,
      draftedByPersonId: persona.personId,
      status: "drafted",
    });
    return { id: row.id, studentId: row.studentId };
  },

  audit: (output, input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "pwn.drafted",
      resourceKind: "evidence",
      resourceId: output.id,
      after: { status: "drafted" },
      metadata: {
        studentId: output.studentId,
        triggerEvent: input.triggerEvent,
        triggerScope: input.triggerScope,
      },
    },
  ],
};
