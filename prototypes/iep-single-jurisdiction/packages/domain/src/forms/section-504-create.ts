import { z } from "zod";

// §504 plan creation. The form posts the action fields as FormData plus
// a `payloadJson` string with nested arrays of accommodations + committee
// members. The action pre-parses payloadJson and hands the merged shape
// to the mutation.

export const section504AccommodationSchema = z.object({
  description: z.string().trim().max(2000),
  setting: z.string().trim().max(500).optional(),
  frequency: z.string().trim().max(500).optional(),
  responsiblePartyId: z.string().uuid().optional(),
});

export const section504CommitteeMemberSchema = z.object({
  personId: z.string().uuid(),
  role: z.string().trim().max(200).optional(),
});

export const section504CreateSchema = z.object({
  studentId: z.string().uuid(),
  handicapBasis: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, "Handicap basis is required."),
  majorLifeActivityLimited: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, "Major life activity is required."),
  effectiveAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Effective date required."),
  coordinatorPersonId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  reevaluationCadenceYears: z.coerce.number().int().min(1).max(5).default(3),
  accommodations: z.array(section504AccommodationSchema),
  placementCommittee: z.array(section504CommitteeMemberSchema),
});

export type Section504CreateInput = z.infer<typeof section504CreateSchema>;
