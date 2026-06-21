import { z } from "zod";

// Autism + VI supplement payloads. Form posts ActionSchema fields as
// FormData plus a nested payloadJson string — the action pre-parses
// and hands a flat merged shape to the mutation.

const autismStrategyEntrySchema = z.object({
  considered: z.boolean(),
  included: z.boolean(),
  rationaleIfNotIncluded: z.string().max(2000).optional(),
});

export const autismSupplementUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  strategies: z.record(z.string(), autismStrategyEntrySchema),
});

export const viSupplementUpsertSchema = z.object({
  iepId: z.string().uuid(),
  studentId: z.string().uuid(),
  evaluationsCompleted: z.record(z.string(), z.boolean()),
  eccAreasAddressed: z.record(z.string(), z.boolean()),
  brailleStatus: z.enum(["required", "exempted_by_ard"]),
  brailleExemptionRationale: z.string().max(2000).optional(),
  brailleExemptionEvidenceRef: z.string().max(500).optional(),
});

export type AutismSupplementUpsertInput = z.infer<typeof autismSupplementUpsertSchema>;
export type ViSupplementUpsertInput = z.infer<typeof viSupplementUpsertSchema>;
