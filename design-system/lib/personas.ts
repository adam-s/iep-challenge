// The rights model — one source of truth for "who can do what", consumed by
// every surface so an affordance, its action, and its data scope never drift.
// Pure (no server/client deps) so it's importable from both. The personas are
// real people in the directory (lib/sample/people.ts) — switching the viewer in
// the topbar re-renders affordances and persona-aware copy across the app.

export type PersonaKind =
  | "case_manager"
  | "parent"
  | "evaluator"
  | "sped_teacher"
  | "administrator";

export type Persona = {
  kind: PersonaKind;
  name: string;
  initials: string;
  role: string;
  // family = sees only their own student's surfaces, in plain language.
  family?: boolean;
};

export const PERSONAS: Record<PersonaKind, Persona> = {
  case_manager: { kind: "case_manager", name: "Aisha Roberts", initials: "AR", role: "Case manager" },
  parent: { kind: "parent", name: "Elena Rivera", initials: "ER", role: "Parent · Alex Rivera", family: true },
  evaluator: { kind: "evaluator", name: "Dr. Priya Chen", initials: "PC", role: "School psychologist" },
  sped_teacher: { kind: "sped_teacher", name: "Marcus Jensen", initials: "MJ", role: "Special education" },
  administrator: { kind: "administrator", name: "Avery Singh", initials: "AS", role: "Director of Special Education" },
};

export const PERSONA_ORDER: PersonaKind[] = [
  "case_manager",
  "parent",
  "evaluator",
  "sped_teacher",
  "administrator",
];

export const DEFAULT_PERSONA: PersonaKind = "case_manager";

// Every gated capability in the demo. Naming: `<area>.<verb>`. The UI gate, the
// action, and the data scope all read canPerform for the same key.
export type Action =
  | "pwn.send" // draft + issue a Prior Written Notice
  | "pwn.acknowledge" // family acknowledges/objects to a sent PWN
  | "plan.edit" // edit the IEP / plan content
  | "plan.message" // message the team about a record
  | "meeting.schedule" // schedule / convene a meeting
  | "eligibility.determine" // record an eligibility determination
  | "consent.respond" // grant / refuse consent
  | "caseload.rebalance" // move students between caseloads
  | "staff.manage" // add / remove staff
  | "probe.record" // record a progress-monitoring data point
  | "behavior.log"; // log a behavior incident

// The policy table — which personas hold each capability. The single place a
// permission is defined; surfaces never hard-code `persona.kind === ...`.
const POLICY: Record<Action, PersonaKind[]> = {
  "pwn.send": ["case_manager", "administrator"],
  "pwn.acknowledge": ["parent"],
  "plan.edit": ["case_manager", "sped_teacher"],
  "plan.message": ["case_manager", "parent", "evaluator", "sped_teacher", "administrator"],
  "meeting.schedule": ["case_manager", "administrator"],
  "eligibility.determine": ["evaluator", "case_manager"],
  "consent.respond": ["parent"],
  "caseload.rebalance": ["case_manager", "administrator"],
  "staff.manage": ["administrator"],
  "probe.record": ["case_manager", "sped_teacher", "evaluator"],
  "behavior.log": ["case_manager", "sped_teacher"],
};

// The one predicate every layer reads. Hide an affordance the viewer can't act
// on; where a persona has a different verb (family acknowledges, staff sends),
// render that alternative instead of disabling.
export function canPerform(persona: PersonaKind, action: Action): boolean {
  return POLICY[action].includes(persona);
}

// Persona-aware copy. The same field/section reads differently to a family than
// to staff (the §300.503 PWN labels are the canonical example). One resolver so
// the register is consistent wherever copy is persona-dependent.
type LabelKey =
  | "directoryTitle"
  | "directoryEyebrow"
  | "pwnProposed"
  | "pwnReason"
  | "deadlinesHeading";

const FAMILY_LABELS: Record<LabelKey, string> = {
  directoryTitle: "Your team",
  directoryEyebrow: "The people around Alex",
  pwnProposed: "What the school is proposing",
  pwnReason: "Why they’re proposing it",
  deadlinesHeading: "What’s coming up for Alex",
};

const STAFF_LABELS: Record<LabelKey, string> = {
  directoryTitle: "People",
  directoryEyebrow: "Directory",
  pwnProposed: "Proposed action",
  pwnReason: "Reason for the action",
  deadlinesHeading: "Caseload deadlines",
};

export function labelFor(persona: PersonaKind, key: LabelKey): string {
  return (PERSONAS[persona].family ? FAMILY_LABELS : STAFF_LABELS)[key];
}
