import { z } from "zod";
import { AMENDMENT_FIELD_KINDS } from "../ard";

// OBL-020 amendment-without-meeting. Schema validates the form payload;
// the green/red-zone scope check is a domain validator in the mutation.

export const amendmentCreateSchema = z.object({
  studentId: z.string().uuid(),
  iepVersionId: z.string().uuid(),
  fieldKind: z.enum(AMENDMENT_FIELD_KINDS),
  description: z.string().transform((s) => s.trim()),
});

export type AmendmentCreateInput = z.infer<typeof amendmentCreateSchema>;
