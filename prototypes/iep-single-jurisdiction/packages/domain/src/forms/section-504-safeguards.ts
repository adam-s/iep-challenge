import { z } from "zod";
import { SECTION_504_SAFEGUARDS_MILESTONE_KEYS } from "../section504";

// OBL-066 — record delivery of a §504 procedural-safeguards notice for
// one milestone. One milestone per submission so the audit row maps
// cleanly to a single delivery event.

export const section504SafeguardsRecordedSchema = z.object({
  planId: z.string().uuid(),
  milestone: z.enum([
    SECTION_504_SAFEGUARDS_MILESTONE_KEYS[0],
    ...SECTION_504_SAFEGUARDS_MILESTONE_KEYS.slice(1),
  ] as [string, ...string[]]),
  deliveredAt: z
    .string()
    .min(10)
    .max(40)
    .refine(
      (v) => !Number.isNaN(new Date(v).valueOf()),
      "deliveredAt must parse as a date or ISO datetime",
    ),
  deliveryMethod: z.enum([
    "hand_delivered",
    "mailed",
    "emailed",
    "secure_portal",
  ]),
  notes: z.string().max(2000).optional(),
});

export type Section504SafeguardsRecordedInput = z.infer<
  typeof section504SafeguardsRecordedSchema
>;
