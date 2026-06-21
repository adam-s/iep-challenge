/**
 * Schemas for the 8 meetings config sections.
 *
 * Lifted in shape (not field-by-field fidelity) from
 * apps/meetings/config/profiles/federal.yml + the district overlay
 * files. The point: prove the framework supports 8 layered sections
 * end-to-end. Production-grade field fidelity (every text label,
 * every citation URL) lands in a follow-up iteration when
 * apps/meetings actually cuts over.
 *
 * Per D-0022: federal/state/district inheritance flows through the
 * framework's Resolver. Each schema marks federal-anchored fields
 * with .floor() so districts can't loosen the legal floor.
 */
import { c, type Infer } from "@plugin/core";

// ─── district ───────────────────────────────────────────────────────
// All scalars optional — district config defaults to empty when no
// layer seeds it; admin form prompts on first edit. Strict
// validation belongs at "save" time, not at first-read time.
export const District = c.object({
  name: c.string().optional().label("District name"),
  jurisdiction: c
    .enum([
      "federal",
      "texas",
      "california",
      "new-york",
      "florida",
      "massachusetts",
      "illinois",
      "pennsylvania",
      "new-jersey",
    ])
    .default("federal")
    .optional()
    .label("Jurisdiction"),
  schoolYearLabel: c.string().optional().label("School-year label"),
});
export type District = Infer<typeof District>;

// ─── roles ──────────────────────────────────────────────────────────
// Iter 73 (D-0050): `eligibleKinds` declares which directory PersonaKind
// values may fill this IEP-team role. §300.321(d) explicitly allows a
// single agency member to serve multiple required-role slots when they
// meet the qualifications. The eligibility list lets the admin UI
// filter participant pickers to plausible candidates (e.g. evaluator
// dropdown shows people whose kind is in the federal floor's list:
// evaluator OR special_ed_teacher OR related_service_provider).
//
// Districts may override per role (the list as a whole is replaceable
// by id-match merge) — narrowing is the typical move (a district that
// requires its evaluator be specifically credentialed would shorten
// the federal floor's list). Widening is also allowed but is a
// regulatory red flag; the federal list captures the IDEA reading.
export const Role = c.object({
  id: c.string().identity().label("Role ID"),
  label: c.string().optional().label("Display name"),
  required: c.boolean().default(false).floor().label("Required by IDEA"),
  citation: c.string().optional().label("Citation"),
  eligibleKinds: c
    .list(c.string())
    .optional()
    .label("Eligible directory kinds"),
});
export type Role = Infer<typeof Role>;
export const Roles = c.list(Role).merge("keyed").orderable().label("Roles");

// ─── factors ────────────────────────────────────────────────────────
export const Factor = c.object({
  id: c.string().identity().label("Factor ID"),
  label: c.string().optional().label("Display name"),
  citation: c.string().optional().label("Citation"),
});
export type Factor = Infer<typeof Factor>;
export const Factors = c
  .list(Factor)
  .merge("keyed")
  .orderable()
  .label("Special factors");

// ─── gates (OBL severity overrides) ─────────────────────────────────
// Reuses the same shape as plugin-example's gates — districts can
// loosen severity warns within "warn" but the floor enforces "block".
export const MeetingGate = c.object({
  id: c.string().identity().label("OBL ID"),
  severity: c
    .enum(["block", "warn", "off"])
    .default("block")
    .floor()
    .label("Severity"),
  citation: c.string().optional().widget("textarea").label("Citation"),
});
export type MeetingGate = Infer<typeof MeetingGate>;
export const MeetingGates = c
  .list(MeetingGate)
  .merge("keyed")
  .orderable()
  .label("Gates");

// ─── pwn-fields (Prior Written Notice §300.503(b)) ──────────────────
export const PwnField = c.object({
  id: c.string().identity().label("Field ID"),
  label: c.string().optional().label("Display label"),
  required: c.boolean().default(false).floor().label("Required by §300.503(b)"),
});
export type PwnField = Infer<typeof PwnField>;
export const PwnFields = c
  .list(PwnField)
  .merge("keyed")
  .orderable()
  .label("PWN fields");

// ─── timelines ──────────────────────────────────────────────────────
// IDEA timeline clocks. Districts can TIGHTEN but never loosen the
// federal floor (e.g., 60 calendar days for initial evaluation).
export const Timeline = c.object({
  id: c.string().identity().label("Timeline ID"),
  days: c.number().floor().label("Days"),
  clock: c
    .enum(["calendar", "school"])
    .default("calendar")
    .label("Clock kind"),
  citation: c.string().optional().label("Citation"),
});
export type Timeline = Infer<typeof Timeline>;
export const Timelines = c
  .list(Timeline)
  .merge("keyed")
  .orderable()
  .label("Timelines");

// ─── terminology ────────────────────────────────────────────────────
// State terminology overlay ("ARD" vs "IEP team meeting", etc.).
// Schema is a flat object of label keys; districts override per key.
export const Terminology = c.object({
  meetingTeamName: c.string().optional().label("Meeting team name"),
  meetingTerm: c.string().optional().label("Meeting term"),
  finalizedTerm: c.string().optional().label("Finalized term"),
  caseManagerTerm: c.string().optional().label("Case manager term"),
  leaRepTerm: c.string().optional().label("LEA rep term"),
  parentTerm: c.string().optional().label("Parent term"),
  studentTerm: c.string().optional().label("Student term"),
  noticeTerm: c.string().optional().label("Notice term"),
  pwnTerm: c.string().optional().label("PWN term"),
  safeguardsTerm: c.string().optional().label("Safeguards term"),
});
export type Terminology = Infer<typeof Terminology>;

// ─── citations ──────────────────────────────────────────────────────
export const Citation = c.object({
  id: c.string().identity().label("Citation ID"),
  statute: c.string().optional().label("Statute"),
  url: c.string().optional().label("URL"),
});
export type Citation = Infer<typeof Citation>;
export const Citations = c
  .list(Citation)
  .merge("keyed")
  .orderable()
  .label("Citations");
