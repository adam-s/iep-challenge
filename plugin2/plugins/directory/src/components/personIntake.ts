// personIntake — the person/student intake domain logic as pure functions, no
// React (component-logic-separation.md). The validators + id/slug builders +
// role/edge maps that AddPersonForm used to inline now live here so they are
// unit-testable headless and reusable. The form's hook (useAddPersonForm)
// composes these; the component renders only.

import type { PersonaKind } from "@plugin/domain-rights";

export type Intent = "family" | "student" | "staff" | "transfer_in";

export const STAFF_KINDS: ReadonlyArray<PersonaKind> = [
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "administrator",
  "evaluator",
  "auditor",
];

export const INTENT_LABEL: Readonly<Record<Intent, string>> = {
  family: "Family + student",
  student: "Student only",
  transfer_in: "Transfer-in",
  staff: "Staff",
};

export const INTENT_HINT: Readonly<Record<Intent, string>> = {
  family: "Add a parent or guardian and their child in one step.",
  student: "Add a student whose family is already in the system.",
  transfer_in:
    "Student arriving with an existing IEP from another district.",
  staff: "Add a case manager, teacher, evaluator, or administrator.",
};

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

export function newStudentId(name: string): string {
  return `matter-${slugify(name)}-${randomSuffix()}`;
}

export function newPartyId(name: string): string {
  return `${slugify(name)}-${randomSuffix()}`;
}

export function defaultRoleForKind(kind: PersonaKind): string {
  switch (kind) {
    case "case_manager":
      return "Case Manager";
    case "family":
      return "Parent";
    case "special_ed_teacher":
      return "Special Education Teacher";
    case "gen_ed_teacher":
      return "General Education Teacher";
    case "related_service_provider":
      return "Related Service Provider";
    case "administrator":
      return "Administrator";
    case "evaluator":
      return "Evaluator";
    case "auditor":
      return "Auditor";
    case "student":
      return "Student";
    case "system":
      return "System";
  }
}

export function staffEdgeKindFor(
  kind: PersonaKind,
): "case_manager" | "teacher" | null {
  if (kind === "case_manager") return "case_manager";
  if (kind === "special_ed_teacher" || kind === "gen_ed_teacher") {
    return "teacher";
  }
  return null;
}

// Validators return the first blocking error message, or null when the inputs
// are intake-ready. Each takes the RAW (untrimmed) field values the way the
// form holds them, so the form and any test exercise the same predicate.

function nameError(value: string, label: string): string | null {
  if (value.trim().length === 0) return `${label} is required.`;
  if (slugify(value).length === 0) {
    return `${label} must contain at least one letter or number.`;
  }
  return null;
}

export function familyError(parent: string, student: string): string | null {
  return (
    nameError(parent, "Parent or guardian name") ??
    nameError(student, "Student name")
  );
}

export function transferInError(
  parent: string,
  student: string,
  priorDistrict: string,
  priorIepDate: string,
): string | null {
  const base = familyError(parent, student);
  if (base !== null) return base;
  if (priorDistrict.trim().length === 0) {
    return "Prior district name is required.";
  }
  if (priorIepDate.trim().length === 0) {
    return "Date of the prior IEP is required.";
  }
  return null;
}

export function studentOnlyError(student: string): string | null {
  return nameError(student, "Student name");
}

export function staffError(name: string): string | null {
  return nameError(name, "Name");
}

export function guardianNameError(parent: string): string | null {
  return nameError(parent, "Parent or guardian name");
}
