import { z } from "zod";

// Discriminated transfer-lifecycle event. One entry point handles seven
// events; the domain machine decides which transitions are legal from
// the current snapshot.

const noteOptional = z
  .string()
  .max(4000)
  .optional()
  .transform((s) => (s && s.trim().length > 0 ? s.trim() : undefined));

const partnerLea = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s.length > 0, "Partner LEA name is required.");

export const transferEventSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("initiate"),
    studentId: z.string().uuid(),
    partnerLea,
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("intake"),
    studentId: z.string().uuid(),
    partnerLea,
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("mark_records_sent"),
    studentId: z.string().uuid(),
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("mark_records_received"),
    studentId: z.string().uuid(),
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("mark_comparable_services_started"),
    studentId: z.string().uuid(),
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("mark_receiving_ard_held"),
    studentId: z.string().uuid(),
    notes: noteOptional,
  }),
  z.object({
    action: z.literal("close"),
    studentId: z.string().uuid(),
    notes: z
      .string()
      .transform((s) => s.trim())
      .refine(
        (s) => s.length >= 5,
        "Note required when closing a transfer (5+ chars).",
      ),
  }),
]);

export type TransferEventInput = z.infer<typeof transferEventSchema>;
