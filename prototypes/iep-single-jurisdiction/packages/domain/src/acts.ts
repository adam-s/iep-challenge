// Named-action registry. The same vocabulary of user-meaningful actions
// is shared by three places:
//   - the domain (this file defines them)
//   - the UI    (@iep/ui ActButton / ActLink / ActForm label affordances)
//   - the control room (workflow JSON drives Playwright by act name)
//
// The discipline rule: an act is a user-meaningful action that mutates
// state, makes a decision, or submits a form. Don't label static text,
// layout chrome, or anything `getByText` / `getByRole` finds reliably.

export type ActDefinition<
  Intents extends readonly string[] = readonly string[],
  Subject extends boolean = boolean,
> = {
  readonly intents: Intents;
  // Whether the act is meaningless without a subjectId. pwn.send needs
  // the PWN id; pwn.acknowledge needs the PWN id; evaluation.create
  // does not (no entity exists yet). When `true`, actAttrs / ActButton /
  // ActLink make subjectId a required prop at compile time.
  readonly requiresSubject?: Subject;
};

export type ActRegistry = Readonly<Record<string, ActDefinition>>;

export function defineActs<R extends ActRegistry>(registry: R): R {
  return registry;
}

// The registry grows incrementally. Add an entry the first time a workflow
// exercises an act. Removing an entry requires updating every <ActButton>
// that references it.
export const ACTS = defineActs({
  "evaluation.create":            { intents: [] },
  "evaluation.record-reed":       { intents: [], requiresSubject: true },
  // Affordance on the evaluation detail page that opens the REED editor.
  // Distinct from `record-reed` (the submit button on the editor): one
  // opens the room, the other writes the record.
  "evaluation.start-reed":        { intents: [], requiresSubject: true },
  // Add-assessment form submit on the evaluation detail page. The
  // `in_progress → report_drafted` transition is gated on at least one
  // assessment row, so workflows that finalize a report must record one.
  "evaluation.record-assessment": { intents: [], requiresSubject: true },
  // Intents are the destination EvaluationState. The Phase A workflow
  // exercises report_drafted, report_finalized, eligibility_determined;
  // in_progress is registered because the transition form drives it
  // when advancing from consent_pending.
  "evaluation.transition":  {
    intents: ["in_progress", "report_drafted", "report_finalized", "eligibility_determined"],
    requiresSubject: true,
  },
  // Admin-side role grant — the "Grant role" button on /roles/new. The
  // role being granted (administrator / case_manager / teacher / ...) is
  // carried in the `role` form field, not the intent — the intent space
  // would otherwise have to enumerate every role × scope combination.
  "role.grant": { intents: [] },
  // Prior Written Notice lifecycle — the "Send notice" affordance on
  // /pwns/[id]. Delivery channel rides on the form's `deliveryChannel`
  // <select>, not on data-intent — both the call site (admin pwns
  // page) and the workflow JSON (admin-drafts-pwn.json's `values`)
  // pass channel via the form field. Keeping intents empty here
  // matches actual emission. The snapshot's status guard + 7-field
  // validator + Spanish-translation gate run server-side per
  // @iep/domain/pwn/machine `validateSend`; PWN_DELIVERY_CHANNELS
  // is the option set the form's <select> reads from.
  "pwn.send": {
    intents: [],
    requiresSubject: true,
  },
  // Parent-side acknowledgement of a portal-delivered PWN. Lives on
  // /parent/notices/[id]; intents empty (one verb).
  "pwn.acknowledge": { intents: [], requiresSubject: true },
  // Navigational affordance — open the detail view for a specific
  // PWN. Lives on the admin /pwns list and on the parent /parent
  // landing's Notices card. The harness drives navigation via
  // subjectId without needing to know the PWN's UUID at workflow-
  // author time.
  "pwn.open": { intents: [], requiresSubject: true },
  // Parent-side acknowledgement of a general implementation notice
  // (the broader `notices` table — distinct from PWNs which live in
  // their own pwn table with §300.503(b) gates). Acknowledge means
  // "I have read it"; it doesn't imply agreement. Lives on
  // /parent/notices/[id]. Intents empty.
  "notice.acknowledge": { intents: [], requiresSubject: true },
  // Navigational affordance — open a specific implementation notice
  // from the parent landing's notice card. Same shape as `pwn.open`.
  "notice.open": { intents: [], requiresSubject: true },
  // Teacher-side append-only behavior observation log (A-B-C entries).
  // Lives on /teacher/log/behavior. Feeds FBA + progress reporting;
  // distinct from discipline_incidents (which are removals).
  "observation.log": { intents: [] },
  // Discipline lifecycle — case manager records a removal incident
  // from /discipline/new. The machine consumes the row + computes
  // the next state (regular_placement, tracking_with_services,
  // iaes_placement) per OBL-057 + §300.530(g).
  "discipline.record-removal": { intents: [] },
  // Case manager records an amendment without a meeting per OBL-020
  // (34 CFR §300.324(a)(4)). Lives on
  // /case-manager/students/[id]/amendments. Server-side green/red-zone
  // scope check is in @iep/services amendmentRecordedMutation.
  "amendment.record": { intents: [], requiresSubject: true },
  // Teacher RSVPs to an ARD invitation per §300.321(e). Accept is
  // the one-tap path (stamps confirmedAt); decline-with-input requires
  // a writtenInput string that substitutes for attendance. Lives on
  // /teacher/invitations/[meetingId]; the form binds the action with
  // the meetingId.
  "ard.accept-invitation":  { intents: [], requiresSubject: true },
  "ard.decline-invitation": { intents: [], requiresSubject: true },
  // Administrator appoints a surrogate parent per 34 CFR §300.519 when
  // the LEA determines no biological parent is available. Lives on
  // /surrogates/new. Subject is the studentId being appointed for.
  "surrogate.appoint": { intents: [] },
  // Guardian files a records-access request per 34 CFR §300.613. Lives
  // on /parent/records. Subject is the request id (assigned on submit).
  "records.request": { intents: [] },
  // Administrator opens (creates) a §504 plan after the placement
  // committee meeting (OBL-063 / OBL-064 / decision-0006). Lives on
  // /section-504/new. Subject is the studentId. Finalization is a
  // separate act once a §504 state machine lands (Block 7B,
  // escalation-gated).
  "section-504.create": { intents: [] },
  // Case manager signs the manifestation determination on a
  // pending MDR. Intent names the outcome so the workflow can drive
  // either branch without re-entering the form.
  "discipline.sign-manifestation": {
    intents: ["is_manifestation", "is_not_manifestation"],
    requiresSubject: true,
  },
} as const);

export type ActName = keyof typeof ACTS;

// IntentOf<"evaluation.transition"> resolves to
// "report_drafted" | "report_finalized" | "eligibility_determined". Acts
// with an empty intents tuple resolve to `never`.
export type IntentOf<A extends ActName> =
  (typeof ACTS)[A]["intents"] extends readonly (infer I extends string)[] ? I : never;

// SubjectRequired<"pwn.send"> resolves to `true` (registry declares
// `requiresSubject: true`); SubjectRequired<"evaluation.create"> resolves
// to `false`. actAttrs / ActButton / ActLink use this to make subjectId
// required or optional at compile time. The `extends` chain checks
// presence first because the registry entry's shape may not include the
// key at all (we don't write `requiresSubject: false` on every act —
// absence means "false").
export type SubjectRequired<A extends ActName> =
  "requiresSubject" extends keyof (typeof ACTS)[A]
    ? (typeof ACTS)[A]["requiresSubject"] extends true
      ? true
      : false
    : false;
