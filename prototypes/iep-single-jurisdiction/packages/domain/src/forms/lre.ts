import { z } from "zod";

// OBL-027 — LRE harmful-effects analysis upsert. Strict per-item parsing
// happens in the mutation; the schema only enforces the envelope.

export const lreHarmfulEffectsUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  payloadJson: z.string().max(32000),
});

export type LREHarmfulEffectsUpsertInput = z.infer<
  typeof lreHarmfulEffectsUpsertSchema
>;
