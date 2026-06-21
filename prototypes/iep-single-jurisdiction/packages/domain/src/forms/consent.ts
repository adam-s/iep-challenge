import { z } from "zod";

export const consentDecisionSchema = z.object({
  consentId: z.string().uuid(),
  decision: z.enum(["received", "refused"]),
});

export type ConsentDecisionInput = z.infer<typeof consentDecisionSchema>;
