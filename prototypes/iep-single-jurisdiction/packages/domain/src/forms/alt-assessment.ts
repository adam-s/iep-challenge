import { z } from "zod";

// OBL-029 — alternate-assessment justification upsert. The nested
// per-content-area shape is strict-parsed in the mutation (parsePayload)
// so unknown keys drop rather than reject; the schema here only
// guarantees the wire envelope.

export const altAssessmentUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  payloadJson: z.string().max(32000),
});

export type AltAssessmentUpsertInput = z.infer<typeof altAssessmentUpsertSchema>;
