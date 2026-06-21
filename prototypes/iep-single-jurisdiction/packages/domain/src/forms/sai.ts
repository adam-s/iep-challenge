import { z } from "zod";

// OBL-032 — Supplemental Accelerated Instruction (HB 4545) plan upsert.
// Strict per-field parsing happens in the mutation; the wire envelope
// keeps only the lock-down fields here.

export const saiPlanUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  payloadJson: z.string().max(16000),
});

export type SaiPlanUpsertInput = z.infer<typeof saiPlanUpsertSchema>;
