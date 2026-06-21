import { z } from "zod";

// ARD minutes-phase actions all key off an IEP version id; only
// sign-agreement carries a posture (agree / disagree / agree_with_exceptions).

export const ardConsensusSchema = z.object({
  iepVersionId: z.string().uuid(),
});

// OBL-019 / 19 TAC §89.1050(g) — 10-school-day recess on parent
// disagreement with required elements. The form captures the
// statement-of-disagreement narrative; endsAt is computed server-side
// via addSchoolDays so the calendar is the single source of truth.

export const ardRecessSchema = z.object({
  iepVersionId: z.string().uuid(),
  dissentReason: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, "Statement of disagreement is required."),
});

export const ardReconveneSchema = z.object({
  iepVersionId: z.string().uuid(),
});

export const ardSignAgreementSchema = z.object({
  iepVersionId: z.string().uuid(),
  agreement: z.enum(["agree", "disagree", "agree_with_exceptions"]),
});

export const ardFinalizeSchema = z.object({
  iepVersionId: z.string().uuid(),
});

export type ArdConsensusInput = z.infer<typeof ardConsensusSchema>;
export type ArdSignAgreementInput = z.infer<typeof ardSignAgreementSchema>;
export type ArdFinalizeInput = z.infer<typeof ardFinalizeSchema>;
export type ArdRecessInput = z.infer<typeof ardRecessSchema>;
export type ArdReconveneInput = z.infer<typeof ardReconveneSchema>;
