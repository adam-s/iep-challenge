import { z } from "zod";

// OBL-022 — service-basis attestation upsert. Nested per-basis ack +
// rationale gets strict-parsed in the mutation; the wire schema only
// enforces the envelope.

export const serviceBasisUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  payloadJson: z.string().max(16000),
});

export type ServiceBasisUpsertInput = z.infer<typeof serviceBasisUpsertSchema>;
