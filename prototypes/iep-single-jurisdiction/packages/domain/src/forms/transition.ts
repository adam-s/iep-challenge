import { z } from "zod";

// Transition consideration form — strict parsing of the nested
// taxonomy lives in the mutation (parsePayload), not in zod, because
// the schema must drop unknown keys rather than reject them.

export const transitionUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  payloadJson: z.string().max(32000),
});

export const transitionSendTransferOfRightsSchema = z.object({
  studentId: z.string().uuid(),
  iepVersionId: z.string().uuid(),
});

export type TransitionUpsertInput = z.infer<typeof transitionUpsertSchema>;
export type TransitionSendTransferOfRightsInput = z.infer<
  typeof transitionSendTransferOfRightsSchema
>;
