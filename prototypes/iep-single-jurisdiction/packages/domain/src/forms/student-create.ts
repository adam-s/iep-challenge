import { z } from "zod";

// Student admission form — bare row only. Case-manager assignment and
// family-edge wiring happen on follow-up steps from the detail page.

export const studentCreateSchema = z.object({
  givenName: z.string().min(1, "Given name is required").max(120),
  familyName: z.string().min(1, "Family name is required").max(120),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .nullable(),
  grade: z.string().max(8).nullable(),
  schoolId: z.string().uuid().nullable(),
});

export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
