# Navigation — IEP case-management

A map of every route, who lands there, and what they can complete in one click. Companion to [primitives.md](primitives.md) (the canonical primitive grammar every route composes from) and [scenarios.md](scenarios.md) (the seed students each scenario can be demoed against).

## Interaction rules (load-bearing)

These bind every navigation decision. If a new surface violates one of them, justify it before shipping.

1. **Whole-row link** when the user is scanning many records and one click closes the next decision. Verb is read for affordance; the destination is the contract.
2. **Full page** when the user enters a workflow that needs persistence, tabs, review, audit history, or deep context.
3. **Wizard** when the action is legally consequential, multi-step, or easy to get wrong: ARD scheduling, manifestation determination, records response, evaluation finalization. PWN drafting is currently *single-page with live checks* (faster for experienced case managers); the multistep variant is reserved for first-time / consequential flows.
4. **Inline toggle** for high-frequency, low-risk capture: support delivered, modified, not applicable, blocked, quick measurement.
5. **Every number drills.** No indicator is a dead-end. `CareGapCard` enforces this — there's no `href`-less variant.
6. **Every action-queue row has one verb** and lands as close as possible to completing that verb. The home page never shows a count without a destination.
7. **Plain language first on family surfaces.** Schema vocabulary stays behind progressive disclosure (Layer 3 of `DisclosureCard`).
8. **Persistent identity strip across student sub-routes.** `StudentHeaderBar` mounts from `layout.tsx`; the student is never lost as the body changes.
9. **Two-voice rendering, audience-determined.** The same data renders as deadline chips for the case manager and as obligation IDs for the administrator. The voice swap happens at the call site, not in the primitive.

## Whose minutes are we spending?

Every dead-end and every extra click is a user-minute we're charging to someone. Rank navigation work by who pays:

- **Gen-ed teacher** — phone in hand between bells, 50-minute periods, 4 students with IEP/504 across a 28-student roster. If "mark delivered" takes 8 taps, we've stolen a minute from the lesson, and the teacher stops using us by November.
- **Related-service provider** — moves between 3 campuses Mon/Wed/Fri, no laptop time, logs sessions in the hall before the next room.
- **Special-education teacher** — captures goal data at lunch and between transitions. `/` → "Capture data" → land on the goal in < 2 seconds is the whole product.
- **Case manager** — phone-bound 7:15–4:30, laptop after 4:30. Mobile triage in the morning, deep authoring at night. Both must work.
- **Parent / surrogate** — between dinner and pickup, sometimes with translation, sometimes after bad news. Every dead link reads as the school not caring; every plain-language card reads as the school showing up.
- **Evaluator** — paced by a 45-school-day FIIE clock that doesn't stop for our UI. School-day countdown must be hero-sized and correct.
- **Administrator** — 15-minute blocks between meetings. Sign / return / drill must complete in place.

**Rule, in one line:** if a teacher cannot finish a task in the available minutes, the task does not exist.

---

## Route groups

The app uses Next.js route groups to keep two distinct chromes for two distinct audiences. The root `src/app/layout.tsx` is minimal (`<html>`, `<body>`, fonts, `Providers`). Chrome lives one level down:

- **`(staff)`** — Slack-pattern left rail with persona-aware nav + `PersonaSwitcher` at the bottom. Family persona is redirected to `/family`.
- **`(family)`** — mobile-first container (≤ 44 rem). Header band with org identity + actor name; footer band with `PersonaSwitcher`. Non-family personas redirect to `/`.

The route group prefix is invisible in URLs — `/` lives at `src/app/(staff)/page.tsx`; `/family` lives at `src/app/(family)/family/page.tsx`. See [primitives.md § Scaffolding](primitives.md#scaffolding-route-level-structure).

---

## Route map

**Source columns reference `prototypes/iep-case-management/` because the prototype is the canonical design artifact for these routes.** Production surfaces live in `apps/web` — one Next.js app with per-persona route subtrees under `admin/`, `case-manager/`, `specialist/`, `parent/`, `teacher/`, `audit/`, each gated by `requirePersonaKind`. Where a row's Source link points at a prototype path, the apps/web counterpart may not exist yet or may be partial. See [paradigm.md § Surface inventory](paradigm.md#surface-inventory) for the route-to-repo mapping.

### Staff surfaces

| Route | Source | Persona | What completes here |
|---|---|---|---|
| **`/`** | [`(staff)/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/page.tsx) | case_manager · administrator · sped teacher · evaluator · (gen-ed / RSP — landing) | One-sentence headline names today's decision. Up to 3 `CareGapCard`s above a dense `TrackBoardRow` list of students, sorted by acuity. District snapshot footer (`totalActiveIeps`). |
| **`/today`** | [`(staff)/today/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/today/page.tsx) | gen-ed teacher · related-service provider · sped teacher | Reintroduced in Cluster 9 as the per-day implementer landing. Surfaces unacknowledged role-assignment slices from `implementation_notices` (Cluster 9 fan-out) and incoming ARD-invitation RSVPs (Cluster 2). One row → one verb. |
| **`/students`** | [`(staff)/students/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/students/page.tsx) | all staff (scope-gated) | Alphabetical roster using `EntityLookupRow` + `?q=` name search. Different question than home: "find this student," not "where's the fire." |
| **`/students/[id]`** | [`(staff)/students/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/students/[id]/page.tsx) | all staff (rights-gated via `deriveVisibility`) | Multi-disciplinary care plan body: goals grouped by domain, each with `VitalsTrendStrip`. Right rail: `ProblemList` (overdue review + missing notices + stale-data flags) + `JustificationTrail`. `StudentHeaderBar` (with Overview/Current IEP/Draft PWN tabs) from the layout. |
| **`/students/[id]/transition`** | [`(staff)/students/[id]/transition/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/students/[id]/transition/page.tsx) | case_manager · sped teacher · administrator | Cluster 5 transition surface: closed 10-issue Texas checklist (TEC §29.011 / 19 TAC §89.1055(g)) for age-14+ and federal 4-domain postsecondary goals at age 16. Per-issue rationale and per-domain measurable goals link to annual goals. |
| **`/students/[id]/transfer`** | [`(staff)/students/[id]/transfer/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/students/[id]/transfer/page.tsx) | case_manager · administrator | Cluster 7 inter-district transfer detail: outgoing-records 10-school-day clock or incoming records_requested → records_received → comparable_services_in_effect → receiving_ard_held progression. |
| **`/ieps/[id]`** | [`(staff)/ieps/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/page.tsx) | all staff (rights-gated) | Structured plan-of-care document. Properties strip (effective / renewal-absolute-date-or-overdue / goals / services). Goals × `VitalsTrendStrip`, each with inline `FlagForRevisionButton` (Cluster 10). Services + supports. Right rail: `OutstandingOrdersPanel` (missing notices) + version chain + `MUST_BE_INFORMED_OF` watchers. Post-finalize: "Mark implementation underway" verb (Cluster 9) stamps `implementationEffectiveAt`. Conditional Autism + VI supplement editors mount when `students.metadata.primaryDisability` matches (Cluster 15). Per-goal + rollup `ChecksPanel` gates finalize (Cluster 1). Inherits `StudentHeaderBar` with Overview/Current IEP/Notify/Progress tabs. |
| **`/ieps/[id]/autism-supplement`** | [`(staff)/ieps/[id]/autism-supplement/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/autism-supplement/page.tsx) | case_manager · sped teacher | Cluster 15 / OBL-025: 19 TAC §89.1055(g)–(h) 11-strategy checklist with per-strategy considered/included + rationale; persisted on `iepVersions.metadata.autismSupplement`. |
| **`/ieps/[id]/vi-supplement`** | [`(staff)/ieps/[id]/vi-supplement/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/vi-supplement/page.tsx) | case_manager · sped teacher · evaluator | Cluster 15 / OBL-026: 4 required evaluations + 9 ECC areas + braille-default-required with evidence-backed `exempted_by_ard` carve-out; persisted on `iepVersions.metadata.viSupplement`. |
| **`/ieps/[id]/print`** | [`(staff)/ieps/[id]/print/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/print/page.tsx) | all staff | Cluster 12 print view: global print CSS, browser-print the active IEP. Pair with `/pwn/[id]/print` and `/ieps/[id]/progress-report/print`. |
| **`/ieps/[id]/notify`** | [`(staff)/ieps/[id]/notify/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/notify/page.tsx) | case_manager · administrator | `PrReviewersList` one-row-per-recipient. Status pill (Acknowledged / Sent / Pending / Failed) + inline Send/Resend (`SendNoticeButton` → `POST /api/notices action: send`). Batch action surfaces when ≥ 2 pending. |
| **`/ieps/[id]/progress-report`** | [`(staff)/ieps/[id]/progress-report/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/progress-report/page.tsx) | case_manager · sped teacher · administrator | Quarterly report rendered from `buildProgressReportDraft`. Each goal: `DisclosureCard` + `GoalStatusOverride` (click pill to cycle Met → Continued → Modified → Discontinued; persists per-(version × goal) to localStorage). Services delivered/planned. Drafted narrative below. Finalize-and-send is **not yet wired** — see open backlog. |
| **`/pwn/new`** | [`(staff)/pwn/new/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/pwn/new/page.tsx) | case_manager · sped teacher · administrator | `PrCreationShell` single-page drafter. 7 § 300.503(b) fields + live `ChecksPanel` (N/7 passing) + `ReviewerCard` (administrator resolved) + Spanish-routing flag when applicable. `?student=&trigger=&scope=` query params bind to a real student; absent → preview mode. Autosave to localStorage per (student × trigger × scope). Submit → `POST /api/pwn action: draft`. |
| **`/pwn/[id]`** | [`(staff)/pwn/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/pwn/[id]/page.tsx) | administrator only | Review-and-sign surface. 7 § 300.503(b) fields rendered as `audience="admin"` `DisclosureCard`s. Prior return notes from `metadata.adminReturns`. Sign-and-send (`POST /api/pwn action: deliver`) + Return-with-note (`POST /api/pwn action: return`). Replaces the old `/admin/signature/[id]` route. |
| **`/evaluations`** | [`(staff)/evaluations/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/evaluations/page.tsx) | evaluator · administrator · case_manager | 5-column kanban by FIE state (consent_pending → in_progress → report_drafted → report_finalized → eligibility_determined). Each item is stacked `ActionRow`: compact school-day countdown (`countSchoolDaysBetween` from the deadline engine), student name, evaluation type, state, and one Open verb. Section above the kanban surfaces Cluster 14 triennial-trigger CareGapCards (approaching / overdue per `classifyTriennial`). Cards link to `/evaluations/[id]`. |
| **`/evaluations/[id]`** | [`(staff)/evaluations/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/evaluations/[id]/page.tsx) | evaluator · administrator · case_manager (rights-gated) | Evaluation detail: state-machine transitions via `/api/evaluations/[id]/transition`, REED link, eligibility decision. |
| **`/evaluations/[id]/reed`** | [`(staff)/evaluations/[id]/reed/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/evaluations/[id]/reed/page.tsx) | evaluator (or CM with the right edge) | Cluster 14 / OBL-006 REED editor: per-area decisions (cognitive / academic / behavioral / motor / communication / health / vocational) + attendees + parent-informed timestamp. Idempotent on evaluationId. |
| **`/ards`** | [`(staff)/ards/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/page.tsx) | case_manager · administrator · sped teacher | ARD lifecycle track-board. Rows by state (scheduled / noticed / held / recessed / signed / closed). |
| **`/ards/[id]`** | [`(staff)/ards/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/[id]/page.tsx) | case_manager · administrator | ARD detail / agenda. Renders special-factors-considered (OBL-045 partial). |
| **`/ards/[id]/prep`** | [`(staff)/ards/[id]/prep/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/[id]/prep/page.tsx) | case_manager · administrator | Cluster 2: pre-meeting `ChecksPanel` (OBL-007 5-school-day notice + OBL-010 §300.321 role coverage). `ParticipantsList` renders one row per required role with present/excused/missing; gen-ed teacher picker pulls from section enrollments. Inline excusal action (OBL-049) requires written input. Send-notice gates on coverage. |
| **`/ards/[id]/minutes`** | [`(staff)/ards/[id]/minutes/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/[id]/minutes/page.tsx) | case_manager · administrator | Decision recording + Cluster 2 `SignatureCeremony` (OBL-037) — each required participant self-signs with agreement posture; recording transition blocked until every required role has signed or been excused with input. Terminal-state `TrustSignal` from Cluster 11 names the post-verb destination. |
| **`/ards/[id]/invitations`** | [`(staff)/ards/[id]/invitations/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/[id]/invitations/page.tsx) | implementer (gen-ed / RSP / SPED with invite) | Cluster 9 implementer RSVP surface. Reached from `/today`. Decline-with-input required by API (OBL-049). |
| **`/ards/[id]/packet`** | [`(staff)/ards/[id]/packet/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/[id]/packet/page.tsx) | case_manager · administrator | ARD pre-meeting packet, print-friendly (Cluster 12 global print CSS). |
| **`/ards/amendments/new`** | [`(staff)/ards/amendments/new/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/ards/amendments/new/page.tsx) | case_manager · administrator | Cluster 4 OBL-020 wizard: amendment-without-an-ard-meeting. Scope validator (`src/lib/ard/amendment-scope.ts`) refuses red-zone changes (annual goals, eligibility, placement); permitted green-zone changes write a synthetic `meetings` row + `ardDecisions` row and prefill a PWN handoff. |
| **`/discipline`** | [`(staff)/discipline/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/discipline/page.tsx) | administrator · case_manager · sped teacher | Cluster 3 discipline board: cumulative-day rollups (OBL-057), active IAES rows with end-date countdown + close-placement action (OBL-059), stay-put pill (OBL-060), and past-7-day restraint rows with parent-notice status (OBL-061). |
| **`/discipline/[id]`** | [`(staff)/discipline/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/discipline/[id]/page.tsx) | administrator (primary) · case_manager | Cluster 3 detail surface: admin signs MDR yes/no with rationale + FBA/BIP flags (OBL-058); emits `discipline.manifestation_signed`. |
| **`/compliance`** | [`(staff)/compliance/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/compliance/page.tsx) | administrator (primary audience) · case_manager | Surveyor / state-monitoring voice. Obligation IDs + CFR citations visible. Three `CareGapCard` rollups anchor three obligation sections (OBL-004 annual review · OBL-014 implementation notice · OBL-008 service-minute delivery). Each section is a list of offending students linked to their detail. |
| **`/admin`** | [`(staff)/admin/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/admin/page.tsx) | administrator | District snapshot. Headline names today's decision ("3 notices need your signature."). Six `CareGapCard` buckets (composed by `src/db/queries/admin-queue.ts`): signature queue + overdue reviews + outstanding acknowledgements + records requests + §504 review/reevaluation + Cluster 7 outgoing-transfer countdown + Cluster 8 surrogate-needed students. |
| **`/admin/disclosures/[studentId]`** | [`(staff)/admin/disclosures/[studentId]/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/admin/disclosures/[studentId]/page.tsx) | administrator | Cluster 6 OBL-015: full §99.32 disclosure audit table with filters; carve-out for §99.32(d) school-officials-with-LEI. |
| **`/admin/surrogate/new`** | [`(staff)/admin/surrogate/new/page.tsx`](../../prototypes/iep-case-management/src/app/(staff)/admin/surrogate/new/page.tsx) | administrator | Cluster 8 OBL-046 surrogate-parent appointment form. Picks one of four §300.519 triggers, supplies appointee name + email; writes a fresh `persons` row + `IS_LEGAL_PARTY_FOR` edge with `metadata.partyType: surrogate_parent`. |

### Family surfaces

| Route | Source | Persona | What completes here |
|---|---|---|---|
| **`/family`** | [`(family)/family/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/page.tsx) | family (gated by `IS_LEGAL_PARTY_FOR`) | Welcome + first-name greeting. Trust signal at top: green "You're all caught up" or blue "We have a few things." Per-child section listing pending consents + unacknowledged notices as `DisclosureCard audience="family"` rows. |
| **`/family/consent/[id]`** | [`(family)/family/consent/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/consent/[id]/page.tsx) | family | Decision aid. Side-by-side "If you say YES" / "If you say NO" `DisclosureCard`s with consent-type-specific outcome copy. `ConsentResponseForm` POSTs `/api/consent action: respond` with `decision: "received" \| "refused"`. |
| **`/family/notices/[id]`** | [`(family)/family/notices/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/notices/[id]/page.tsx) | family | Three layered `DisclosureCard`s (plain-language summary + Layer 2 context + Layer 3 verbatim §300.503(b) citation). `AcknowledgeForm` PATCHes `/api/notices/[id]`. Cluster 5 transfer-of-rights notice (OBL-018) renders here in plain-language framing. |
| **`/family/consent/[id]` (revoke)** | [`(family)/family/consent/[id]/RevokeConsentButton.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/consent/[id]/RevokeConsentButton.tsx) | family | Cluster 13 / OBL-048: family-side revoke verb. Two-tap inline confirmation; `/api/consent action: revoke` auto-drafts a cessation-of-services PWN for the CM to deliver. |
| **`/family/records`** | [`(family)/family/records/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/records/page.tsx) | family | Cluster 6 OBL-047: family records-request form (child + scope picker). Routes through the existing admin queue with pre-meeting deadline shortening intact. |
| **`/family/disclosures`** | [`(family)/family/disclosures/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/disclosures/page.tsx) | family | Cluster 6 OBL-015: parent inspection log of recordable disclosures (records-request responses etc.) + roster of school officials with LEI. |
| **`/family/progress`** | [`(family)/family/progress/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/progress/page.tsx) | family | OBL-009 family-side progress-report render. Finalized progress reports from `/ieps/[id]/progress-report` land here. |
| **`/family/iep/[id]`** | [`(family)/family/iep/[id]/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/iep/[id]/page.tsx) | family | Browser-printable English copy of the active IEP. Spanish translation deferred to post-MVP. |
| **`/family/messages`** + **`/family/messages/[threadId]`** | [`(family)/family/messages/page.tsx`](../../prototypes/iep-case-management/src/app/(family)/family/messages/page.tsx) | family | Read-only message thread list and detail. Inline reply is post-MVP. |

### API routes (engine-layer, unchanged through the regen)

These survived the May 2026 teardown — they're the network interface to `src/lib/`.

| Route | Method | Action discriminator |
|---|---|---|
| `/api/persona` | POST | Sets the persona cookie + invalidates server-rendered pages |
| `/api/persona` | DELETE | Clears the cookie |
| `/api/personas` | GET | List of switchable personas |
| `/api/pwn` | POST | `action: "draft" \| "deliver" \| "return"` |
| `/api/pwn/[id]` | PATCH | `action: "acknowledge"` (parent-facing — currently unused; family acks land in `/api/notices/[id]`) |
| `/api/notices` | POST | `action: "send"` — case manager / administrator sends an implementation notice |
| `/api/notices/[id]` | PATCH | `action: "acknowledge"` — implementer or family acks |
| `/api/consent` | POST | `action: "record" \| "respond" \| "revoke"` |
| `/api/measurements` | POST | Captures a goal measurement |
| `/api/sessions` | POST | Logs a service session |
| `/api/support-deliveries` | POST | Records support delivery (per-lesson) |
| `/api/progress-reports` | POST | Draft / submit / approve a progress report |
| `/api/records-requests` | POST | Family or staff requests records |
| `/api/section-504-plans` | POST | §504 plan create / update |
| `/api/ieps/[id]/finalize` | POST | Cluster 1 finalize gate — runs `validateIepGoals` + `validateServiceGoalLinkage`; 409 on any failing goal/service line. Cluster 9 fans out per-implementer `implementation_notices` rows on success. |
| `/api/ieps/[id]/mark-implementing` | POST | Cluster 9 OBL-008 — stamps `implementationEffectiveAt` on the version and mirrors `effective_at` onto every fanned-out implementation_notice. |
| `/api/ieps/[id]/supplement` | POST | Cluster 15 — autism / VI supplement upsert (`iepVersions.metadata.{autismSupplement,viSupplement}`). |
| `/api/ieps/[id]/transition` | POST | Cluster 5 — OBL-030 / OBL-031 transition checklist + 4-domain goals. |
| `/api/ards/amendments` | POST | Cluster 4 OBL-020 — amendment-without-meeting (scope-validated). |
| `/api/ards/[id]/{participants,rsvp,excusal,send-notice,mark-held,decisions,sign}` | POST | Cluster 2 ARD lifecycle verbs — composition / RSVP / excusal-with-input / 5-school-day notice / hold / record / sign-with-agreement. |
| `/api/discipline/[id]/{manifest,iaes,restraint-ack}` | POST | Cluster 3 — MDR sign, IAES close-out, TEA-format restraint documentation. |
| `/api/evaluations/[id]/transition` | POST | Evaluation state-machine step. |
| `/api/evaluations/[id]/reed` | POST | Cluster 14 OBL-006 — REED upsert (idempotent on evaluationId). |
| `/api/students/[id]/transfer-in` | POST | Cluster 7 OBL-051 — incoming-transfer step (records → comparable services → receiving ARD). |
| `/api/students/[id]/transfer-out` | POST | Cluster 7 OBL-050 — outgoing-records 10-school-day clock. |
| `/api/students/[id]/transfer-of-rights-notice` | POST | Cluster 5 OBL-018 — idempotent on (iepVersionId, recipientPersonId, responsibilityRef); fans out one `implementation_notices` row per active legal party. |
| `/api/students/[id]/goals/[goalId]/flag-for-revision` | POST | Cluster 10 OBL-024 — pre-meeting `ardDecisions` row with `kind: "flag_for_revision"` and null `meetingId`. Per-goal idempotent. |
| `/api/students/[id]/contact-log` | POST | Cluster 13 — family contact log (§300.300(b)(4)). |
| `/api/progress-reports/[iepVersionId]/{entries,finalize}` | POST | Cluster 10 — per-goal override entries + finalize. Prefill seeds from flag-for-revision notes. |
| `/api/surrogate-appointments` | POST | Cluster 8 OBL-046 — write `persons` row + `IS_LEGAL_PARTY_FOR` edge with `metadata.partyType: surrogate_parent`. |

All write routes go through [`withWriteRoute`](../../prototypes/iep-case-management/src/lib/api/with-write-route.ts) — parses the body, resolves persona + tenant + edges, opens a transaction, runs `canPerform()`, and writes an audit row alongside the data write.

### Removed routes (teardown)

Routes that existed before the regen and were intentionally collapsed. Two of the original five (`/today`, `/family/records`) came back during Clusters 6 and 9 — they're documented in the route tables above.

| Old route | Replacement |
|---|---|
| `/admin/signature/[id]` | Folded into `/pwn/[id]` so admins use the same surface case managers do. |
| `/people/[id]` | Person details surface as part of the future `Team` view on a student; standalone route removed. |
| `/design` | Demo route — moved out of the production app. |

---

## One-click verbs that work today

| Persona | Surface | Action | API | Result |
|---|---|---|---|---|
| Case manager | `/` | Open student | navigate | Land on `/students/[id]` |
| Case manager | `/students/[id]` | "Draft PWN" tab | navigate | `/pwn/new?student=…` opens in real-notice mode |
| Case manager | `/pwn/new` | Submit draft | `POST /api/pwn action: draft` | Draft persisted; admin sees it in `/admin` queue |
| Case manager | `/ieps/[id]/notify` | Send / Resend | `POST /api/notices action: send` | Notice row created or `deliveredAt` bumped; row status flips |
| Case manager | `/ieps/[id]/progress-report` | Click status pill | (localStorage only) | Cycles Met → Continued → Modified → Discontinued |
| Administrator | `/admin` | "Review & sign →" | navigate | `/pwn/[id]` opens |
| Administrator | `/pwn/[id]` | Sign-and-send | `POST /api/pwn action: deliver` | PWN → delivered; audit logged |
| Administrator | `/pwn/[id]` | Return with note | `POST /api/pwn action: return` | PWN stays drafted; `metadata.adminReturns` appended |
| Family | `/family/consent/[id]` | Yes / No | `POST /api/consent action: respond` | Consent record terminal; redirect to `/family` |
| Family | `/family/notices/[id]` | I've read this | `PATCH /api/notices/[id] action: acknowledge` | Notice acknowledged; idempotent on re-click |
| Implementer (on staff route) | `/ieps/[id]/notify` | (no direct ack from this surface yet) | — | Implementer acks today by visiting the family-equivalent or via direct PATCH; surface for staff-self-ack is a P2 |
| Any | `(staff)/layout` or `(family)/layout` | Switch persona | `POST /api/persona` | Page refreshes as the new persona |

---

## Dead ends closed (regen)

These shipped during the May 2026 paradigm regen:

| # | Who paid the cost | Fix |
|---|---|---|
| 1 | All staff | Persona-aware sidebar nav — case manager doesn't see Admin/District; family persona is redirected. |
| 2 | All staff | Track-board rows on `/` now navigate to `/students/[id]` (the old version 404'd until Phase 2 of the regen). |
| 3 | All staff | `/students/[id]/{anything}` retains the persistent `StudentHeaderBar` — student never gets "lost" across sub-routes. |
| 4 | Case manager | PWN drafter shows live `N/7 §300.503(b)` checks instead of validating only on submit. |
| 5 | Case manager | Submit on `/pwn/new` redirects to `/students/[id]` rather than leaving the case manager wondering whether the submit landed. |
| 6 | Administrator | `/admin` shows the actual signature queue (was previously an IndicatorCard grid with no per-PWN rows). |
| 7 | Administrator | `/pwn/[id]` is the sign-or-return surface (was `/admin/signature/[id]` with separate URL space — now collapsed). |
| 8 | Family | `/family/consent/[id]` and `/family/notices/[id]` post the correct JSON shapes to the API (was previously dropping the request — wrong action enum). |
| 9 | Case manager | Send/Resend on `/ieps/[id]/notify` now creates real implementation_notices rows (was a query-string redirect to a handler that didn't exist). |
| 10 | Case manager | `/ieps/[id]/progress-report` lets the CM override per-goal status (was auto-inferred only, no manual control). |
| 11 | Evaluator | `/evaluations` countdowns now use school-day counting via the deadline engine (was 5/7 calendar-day approximation). |
| 12 | Administrator | Persona switcher menu now actually switches personas (was throwing on open + silently no-op'ing on click — Base UI vs Radix API confusion). |

---

## Open dead ends (backlog)

Ordered by user-minute cost. ✅ = shipped in the May 2026 persona-by-persona pass.

| # | Who pays | Gap | Suggested target |
|---|---|---|---|
| 1 ✅ | Case manager | Admin returns a PWN with a note (`metadata.adminReturns` is recorded). The CM has no surface that surfaces those notes proactively. | Pending admin-return notes now headline `/` and appear on `/students/[id]`. |
| 2 ✅ | All staff | `/pwn/new` opens blank; the CM retypes trigger/scope the system already knows. | `/pwn/new?obligation=annual_review` pre-fills via `src/lib/pwn/prefill.ts`. |
| 3 ✅ | Case manager | Progress report per-goal overrides live in localStorage only — no finalize-and-deliver. | `progress_report_entries` table + `/api/progress-reports/[iepVersionId]/{entries,finalize}` ship the finalize loop end-to-end. |
| 4 ✅ | All staff | No ARD workflow despite `meetings` table + `ard-lifecycle` machine. | `/ards` track-board + `/ards/[id]` agenda + `/ards/[id]/prep` checklist + `/ards/[id]/minutes` decisions with PWN handoff. |
| 5 ✅ | All staff | No discipline / manifestation-determination surface. State machine exists; no UI. | Cluster 3 shipped `/discipline` board + `/discipline/[id]` detail (MDR sign, IAES close-out, restraint ack). |
| 6 ✅ | Administrator | `/admin` queue was PWN-only. Pending MDRs, records, §504 unsurfaced. | Four buckets compose `/admin` via `src/db/queries/admin-queue.ts`. |
| 7 | All staff | Sidebar nav doesn't reach all of `/discipline`, `/admin/disclosures/[studentId]`, audit trail per student, team panel per student. `/ards`, `/discipline` boards now present. | Add nav items as the surfaces ship. |
| 8 ✅ | Evaluator | `/evaluations` cards were read-only. | `/evaluations/[id]` + `src/lib/machines/evaluation.ts` + `/api/evaluations/[id]/transition` ship the REED + state transitions. |
| 9 ✅ | All staff | No `loading.tsx` / `error.tsx` at route-group level. | Skeletons + calm errors live in `(staff)/` and `(family)/`. |
| 10 ✅ | Family | No message thread / progress timeline / IEP download. | `/family/messages` (read-only), `/family/progress`, `/family/iep/[id]` (browser-print) all ship. Inline message reply is on the follow-on list. |
| 11 | Family | `parentLanguage !== "en"` triggers a translation-routing warning in admin UI, but no translated copy is actually produced anywhere. | **Deferred to post-MVP** — see "Deferred to post-MVP" below. |
| 12 ✅ | Case manager | PWN `evaluationBasis` and `optionsConsidered` are free-text arrays. | Quick-add chips backed by `src/lib/pwn/vocabulary.ts` mount in `PwnDrafter`. |

## Deferred to post-MVP

These are real gaps with shipped supporting plumbing — they were intentionally cut from the persona-by-persona MVP pass and live here so the next dev knows where to pick them up.

- **Translation pipeline (Spanish PWN + ARD-notice copy via LLM).** The system already routes `parentLanguage === "es"` correctly (`spanishMandatoryRouting` in `src/lib/pwn/index.ts` fires, and the prep `ChecksPanel` surfaces a "Spanish-language routing acknowledged" check). What's missing is the actual translated artifact production: an LLM-backed renderer that takes a draft's 7 §300.503(b) fields, returns a Spanish version that an admin reviews before delivery, persists in a `pwn_translations` table, and is what the family sees on `/family/notices/[id]` when their persona language is `es`. Treated as a focused architectural project (LLM provider choice, prompt design, review-before-deliver gate, audit shape) rather than a UI-shape decision, so kept out of the persona MVP loop. Pick this up after the seven personas have stable end-to-end loops.
- **Inline message reply from the family portal.** `/family/messages/[threadId]` is read-only in MVP. The `messages` table + `withWriteRoute` pattern are ready; a `POST /api/family/messages` endpoint plus a small form is the unblocking work.
- **REED waiver-capture verb.** Cluster 14 shipped the REED editor and triennial trigger; the parent/team written-waiver path that lets a team skip the reevaluation entirely (§300.303(b)(2)) is deferred.
- **OBL-038 anti-majority-vote gate at ARD decision recording.** Per-member signature with agreement (OBL-037) shipped in Cluster 2; the explicit gate that refuses majority-vote disposition is still missing.

## Out-of-scope by design

These are not on the backlog — they're conscious omissions:

- **Auditor persona.** The `roleTypeEnum` includes it; the regen maps it to administrator (broad-read access) since the access patterns differ enough that a separate nav wasn't worth it.
- **In-app real-time messaging.** Reaching the case manager is `mailto:` or future `/family/messages`. Don't half-build a thread.
- **Per-student email notifications.** Email routing lives outside this app's surface area.
- **Per-route Auth provider.** Persona switching IS the auth model in v1. Production auth (SSO, JIT provisioning) is a separate concern.
- **Db-level row-level security.** Visibility filtering is currently application-layer via `deriveVisibility`. Postgres RLS policies were called out in the original vision as the right v2 target — not yet built.

---

## Reading list

- [paradigm.md](paradigm.md) — the WHY: hybrid healthcare-stewardship + GitHub change-management, rights graph + state machines + compliance regime.
- [primitives.md](primitives.md) — the canonical primitive grammar every surface composes from.
- [scenarios.md](scenarios.md) — the seed students each surface can be demoed against.
- [principles.md](principles.md) — the design tokens (colors / type / spacing / motion).
- [analogs/](analogs/) — depth on each external product we draw from (GitHub, Linear, Stripe, OneMedical, long-term-care EHR, ED track board, etc.).
- [`prototypes/iep-case-management/src/components/primitives/`](../../prototypes/iep-case-management/src/components/primitives/) — primitive implementations.
- [`prototypes/iep-case-management/src/lib/`](../../prototypes/iep-case-management/src/lib/) — engine layer (rights, machines, deadlines, validators).
