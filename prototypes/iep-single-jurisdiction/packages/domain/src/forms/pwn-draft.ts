import { z } from "zod";

// PWN draft form schema — Prior Written Notice §300.503(b). The seven
// required content elements are defined in @iep/domain/pwn/machine
// (validatePwn). This schema is the FormData → typed-input contract;
// validatePwn checks the typed input is finalization-ready.

export const pwnDraftTrigger = z.enum([
  "propose_initiate",
  "propose_change",
  "refuse_initiate",
  "refuse_change",
]);

export const pwnDraftScope = z.enum([
  "identification",
  "evaluation",
  "placement",
  "fape_provision",
]);

export const pwnDraftSchema = z.object({
  studentId: z.string().uuid(),
  triggerEvent: pwnDraftTrigger,
  triggerScope: pwnDraftScope,
  parentLanguage: z.string().min(2).max(8),
  actionDescription: z.string(),
  rationale: z.string(),
  evaluationBasis: z.array(
    z.object({
      kind: z.string(),
      reference: z.string(),
      reviewedAt: z.string().optional(),
    }),
  ),
  proceduralSafeguardsStatement: z.string(),
  parentAssistanceSources: z.string(),
  optionsConsidered: z.array(
    z.object({ option: z.string(), reasonRejected: z.string() }),
  ),
  otherRelevantFactors: z.string(),
});

export type PwnDraftInput = z.infer<typeof pwnDraftSchema>;
