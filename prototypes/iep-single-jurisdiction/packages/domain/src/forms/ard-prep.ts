import { z } from "zod";

export const ARD_REQUIRED_ROLES = [
  "lea_representative",
  "gen_ed_teacher",
  "special_ed_teacher",
  "evaluator",
  "parent",
  "transition_designee",
  "related_service_provider",
  "interpreter",
  "advocate",
  "other",
] as const;

export const ardSendNoticeSchema = z.object({
  iepVersionId: z.string().uuid(),
});

export const ardConveneSchema = z.object({
  iepVersionId: z.string().uuid(),
});

// Attendance: deliberately narrow. Signatures + posture stamp via the
// minutes-phase sign_agreement flow. excused.agreementOnFile is NOT
// acceptable from the client (OBL-049 fraud vector).
export const ardRecordAttendanceSchema = z.object({
  iepVersionId: z.string().uuid(),
  personId: z.string().uuid(),
  requiredRole: z.enum(ARD_REQUIRED_ROLES),
  attended: z.boolean(),
});

export const ardSpecialFactorsSchema = z.object({
  behavior_impedes_learning: z.boolean(),
  limited_english_proficiency: z.boolean(),
  blind_or_visually_impaired: z.boolean(),
  deaf_or_hard_of_hearing: z.boolean(),
  communication_needs: z.boolean(),
  assistive_technology: z.boolean(),
});

export const ardRecordMeetingSchema = ardSpecialFactorsSchema.extend({
  iepVersionId: z.string().uuid(),
});

export type ArdSendNoticeInput = z.infer<typeof ardSendNoticeSchema>;
export type ArdConveneInput = z.infer<typeof ardConveneSchema>;
export type ArdRecordAttendanceInput = z.infer<typeof ardRecordAttendanceSchema>;
export type ArdRecordMeetingInput = z.infer<typeof ardRecordMeetingSchema>;
export type ArdSpecialFactors = z.infer<typeof ardSpecialFactorsSchema>;
