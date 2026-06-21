import { z } from "zod";

// Grant a role to a person on a scope (district/school/section/group/
// student/iep_version). The schema is permissive about empty optional
// fields: datetimes are normalized to ISO-UTC upstream of zod parsing.

export const ROLE_VALUES = [
  "administrator",
  "auditor",
  "case_manager",
  "specialist",
  "teacher",
  "guardian",
] as const;

export const SCOPE_KIND_VALUES = [
  "district",
  "school",
  "section",
  "group",
  "student",
  "iep_version",
] as const;

export const roleGrantSchema = z
  .object({
    personId: z.string().uuid(),
    role: z.enum(ROLE_VALUES),
    scopeKind: z.enum(SCOPE_KIND_VALUES),
    scopeId: z.string().uuid().nullable(),
    startAt: z.string().datetime().nullable(),
    endAt: z.string().datetime().nullable(),
  })
  .refine(
    (v) => v.scopeKind === "district" || v.scopeId !== null,
    { message: "scope_id is required unless scope_kind = district", path: ["scopeId"] },
  )
  .refine(
    (v) =>
      v.startAt === null ||
      v.endAt === null ||
      new Date(v.startAt) <= new Date(v.endAt),
    { message: "start_at must be on or before end_at", path: ["endAt"] },
  );

export type RoleGrantInput = z.infer<typeof roleGrantSchema>;
