# Paradigm — Long-term care stewardship meets GitHub change-management

This is the **WHY** of every UI decision: what shape of product we're actually building, what analogs it most closely resembles, and how the three load-bearing systems unique to this product (the rights graph, the state machines, the compliance regime) integrate with that shape.

Read this before designing or critiquing any new surface. Surface-level rules in [principles.md](principles.md), composition rules in [primitives.md](primitives.md), and route-level decisions in [navigation.md](navigation.md) all depend on this paradigm being settled.

This doc is **normative for paradigm choices** and descriptive for the specific analog tables (which are references, not contracts).

## The paradigm

**Long-term care stewardship meets GitHub change-management.** A case manager looks after a panel of students over years, with a multi-disciplinary team, periodic comprehensive assessments, formal family communication, and a regulatory regime. *That* shape — the stewardship — comes from healthcare: long-term care + behavioral health + outpatient panel management for daily work, ED track boards for at-a-glance roster status, ICU dashboards for trends. When a change is proposed to a student's plan, *that* layer borrows GitHub's pull-request model: structured proposal, required reviewers, audit trail, notified watchers.

Intuitive products map their UI 1:1 to a mental model the user already has. Diana's mental model is **a long-term-care nurse with a panel of residents** combined with **an outpatient panel manager closing care gaps** — not a developer with a repository list. The medical analogs carry most of the weight; GitHub contributes the change-management layer because no medical product does proposed-change-with-review as cleanly.

Three load-bearing systems weave through every surface and have no native analog in either world:

- **Rights graph** — visibility is derived from a directed graph of relationships (`Diana IS_RESPONSIBLE_FOR Riley`, `Riley HAS_PLAN iep_version_42`, `Yvette MUST_BE_INFORMED_OF iep_version_42`), not from static role × repo permissions or clinical-role hierarchy. Richer than either.
- **State machines** — every entity (PWN, IEP version, ARD meeting, discipline event, progress report) has a formal lifecycle. The current state determines which actions are valid.
- **Compliance regime** — federal (IDEA, §504, FERPA) + state (TAC, ARD-specific procedures) law drives deadlines, required artifacts, required reviewers, and consent gates. **Never in user-facing copy. Always in system behavior.**

The paradigm is healthcare-stewardship-shaped with a GitHub-change-management layer for proposed changes; the three woven systems are extensions neither tradition has natively.

## Why a hybrid, not a single anchor

We considered pure-GitHub and pure-EHR as alternatives. Neither alone is right:

**Where healthcare wins:**
1. **Student-centric data model with persistent context.** The patient-header-bar pattern (from inpatient EHRs) keeps the student loaded as you navigate sub-views. GitHub navigates between separate entities; healthcare keeps the person loaded.
2. **Multi-disciplinary care plan structure.** Long-term care software (PointClickCare, MatrixCare) renders PT/OT/ST/nursing goals on one plan — the IEP equivalent of speech / OT / academic / behavioral goals all on one plan, with cross-discipline coordination first-class.
3. **Periodic comprehensive assessment cadence.** MDS-style structured assessments at fixed intervals map directly to annual reviews + triennial reevaluations. GitHub has no concept of periodic comprehensive review.
4. **Trends-as-first-class.** ICU dashboards and behavioral health treatment plans render measurements as trend lines with target overlays, not single values. Goal measurement charts should follow this pattern, not GitHub's commit-list pattern.
5. **Track-board at-a-glance acuity.** ED track boards solve the "all my patients/students on one screen with acuity coloring and LOS timers" problem better than GitHub Notifications.
6. **Care-gap framing.** Outpatient panel management surfaces *"care due, not yet completed"* as the headline. The IEP equivalent of obligations outstanding maps cleanly.

**Where GitHub wins:**
1. **PR-as-proposed-change is the cleanest model for PWN we'll ever find.** A PWN is literally a pull request: structured proposal, evaluation basis, required reviewer signatures, audited delivery to affected stakeholders. Medical software has no clean analog — clinical "order entry" workflows are the closest but lack the diff/review/merge ceremony.
2. **Role × scope × permission overlay.** GitHub's "Diana has maintain access here, write access there" maps to how IEP teams actually overlap. EHR role-based-access is more rigid.
3. **Audit trail as first-class history.** Every commit signed, every PR preserved, every merge deliberate. IDEA's audit requirement is `git log --all --signed`. In GitHub, history *is* the product; in EHRs it's hidden behind audit-log views.

**Ethical case for keeping the stewardship framing healthcare-shaped rather than GitHub-shaped:** Calling a child's plan a "repository" carries a maintenance framing — something to keep working. Calling it a "care plan" or "treatment plan" carries a stewardship framing — something whose subject is a growing person. Special education already fights deficit framing daily; care-plan-shaped framing aligns better than repo-shaped, *as long as* we avoid the "patient" deficit-language trap. (Use "student," never "patient.")

**The ethical case matters too.** Calling a child a "patient" carries deficit framing — care is delivered TO them; they're passive. Calling a child's plan a "repository they're the subject of" carries growth framing — something is being built, collaborators contribute, history accumulates. Special education already fights deficit framing daily. The paradigm should help, not hurt.

## The mapping

| GitHub | IEP world |
|---|---|
| Repository | Student |
| README + structured files at HEAD of `main` | The currently effective IEP version |
| Branches | Proposed plan changes under development |
| Pull request | PWN — a proposed change with rationale, basis, required review |
| Commits / file history | Goal measurements, service-session logs, audit events |
| Issues | Concerns raised on a student that aren't yet a proposed change |
| Releases / tags | IEP versions (v1 effective Apr 2025, v2 effective Apr 2026) |
| Required reviewers / CODEOWNERS | Administrator signature on a PWN, parental consent on initial eval |
| Watchers / subscribers | Implementers who `MUST_BE_INFORMED_OF` a new IEP version |
| Notifications inbox | Case manager action queue |
| Org / team permissions | Persona × scope × student — derived from the rights graph |
| Discussions | Family ↔ school threaded conversations, ARD prep |
| Insights / pulse | Progress trajectory, goal trends, service-delivery cadence |
| Branch protection rules | Which obligations require consent or signature before they can proceed |
| Public README view | Family-portal view of the plan |

### Long-term care / behavioral health mapping (stewardship semantics)

Closer to Diana's daily mental model than the GitHub mapping. The two tables are not redundant — the GitHub mapping captures *change-flow* semantics; this one captures *stewardship* semantics.

| Long-term care / behavioral health | IEP world |
|---|---|
| Resident / client | Student |
| Care plan / treatment plan | The currently effective IEP version |
| Care-plan goals (PT / OT / ST / nursing) | IEP goals across domains (academic / SLP / OT / PT / social-emotional) |
| MDS comprehensive assessment | Annual IEP review |
| Significant-change-in-status MDS | PWN-triggering event (proposed change to identification / placement / FAPE / evaluation) |
| Plan-of-care meeting | ARD meeting |
| Care team (multi-disciplinary panel) | IEP team (case manager + implementers + evaluator + family + admin) |
| Family conference | Parent meeting |
| State surveyor visit | TEA / state-monitoring visit |
| Outcome measurement (PHQ-9, GAD-7, ABLLS-R) | Goal measurement (rubric scores, observation data) |
| Care-gap dashboard | Outstanding-obligation queue |
| Resident header bar (always visible) | Student header bar |
| Treatment-plan review (Met / Continued / Modified / Discontinued) | Annual-review preparation |

## How the three woven systems integrate

### Rights graph

Visibility isn't "what role do you have" — it's "what graph path connects you to this entity." Diana sees Riley's IEP because `Diana → IS_RESPONSIBLE_FOR → Riley → HAS_PLAN → iep_version_42`.

On every protected view this shows up as two things:

1. **A "Why can I see this?" affordance** that opens the actual justification trail. Component: [`JustificationTrail`](../../prototypes/iep-case-management/src/components/primitives/JustificationTrail.tsx). On the IEP detail right rail it reads: *"You can see this plan because you're Riley's case manager. Edit permissions →"* — entity-language, not graph-language.
2. **A `Team` tab on every student**, mirroring `Insights → Contributors` on a GitHub repo. Centered on the student, showing case manager, implementers, family, evaluator (current and historical), administrator. Each with their *predicate* as an edge (not a "role" — a *relationship verb*).

### State machines

State machines drive *what the user can do at this moment*. Lifecycles live in [`src/lib/machines/`](../../prototypes/iep-case-management/src/lib/machines/) — `progress-report`, `ard-lifecycle`, `discipline`.

On every entity this shows up as:

1. **A status pill** reflecting the current machine state. Not decorative — the *available actions are filtered* to legal transitions only. A delivered PWN can't be re-drafted; the UI suppresses that affordance entirely. GitHub's equivalent: greying out "Merge" until checks pass.
2. **A "what happens next" affordance** that names the next valid transition. On a `drafted` PWN: *"Awaiting administrator signature."* On a `returned_for_revision` PWN: *"Address admin's note and re-submit."* GitHub's equivalent: the status box at the bottom of every PR.
3. **A state-chart visualization** (the [`VizBadge`](../../prototypes/iep-case-management/src/components/viz/VizBadge.tsx) plumbing exists) for the rare case where a user wants the full lifecycle. Always quiet — never the dominant affordance.

### Compliance regime

Federal + state law is **never the user-facing vocabulary.** The case manager doesn't see "§300.503(b)" or "OBL-044" or "IDEA Indicator 11." But the system *knows* these and uses them to drive:

1. **Deadline chips on entities** with the legal countdown — *"Renewal due Apr 26,"* not *"34 CFR §300.324(b)(1) due 2026-04-26."*
2. **Required-field validation** on artifacts. PWN's 7 §300.503(b) fields are gated by [`validatePwn`](../../prototypes/iep-case-management/src/lib/pwn/index.ts). On the drafter, this surfaces as a checks panel like GitHub PR's "All checks passing · 7/7" — not a legal citation. The citation is reachable through a quiet § popover for administrators who want the receipt.
3. **Required-reviewer gates.** Some PWNs require parental consent before they can be drafted (initial evaluation). The system enforces this as a state-machine precondition; the UI surfaces *"Awaiting parent consent — last sent Apr 3 (no response). Resend →,"* not the obligation code.
4. **Procedural-safeguards routing.** Spanish-speaking families trigger Texas's Spanish-translation requirement automatically. The drafter auto-flags *"Notice will be delivered in Spanish + English."* *Actual translated copy production is a post-MVP effort* — see [navigation.md § Deferred to post-MVP](navigation.md#deferred-to-post-mvp). In MVP the system flags the requirement and admin receives an English copy with a Spanish-required warning; the family-visible `es` artifact ships after MVP.
5. **A compliance board** that exists for *administrators auditing the system* — legal vocabulary visible because that's the appropriate audience. For case managers, the same underlying data shows as deadline chips and validation checks. Same signal, two voices, audience-determined.

## Surface inventory

Each route is anchored to its closest analog (medical or software), with secondary patterns from the reference tables below. The anchor names the *primary* pattern the surface should look like. Medical anchors dominate the stewardship surfaces; GitHub anchors dominate the change-flow surfaces.

**Route-to-repo mapping.** The product ships from a single Next.js app, `apps/web`, with persona-scoped route subtrees:

- **`apps/web/src/app/admin/**`** — surveyor / district / read-only-signal surfaces: `/admin`, `/admin/atlas`, `/admin/audit-log`, `/admin/compliance`, `/admin/discipline`, `/admin/evaluations`, `/admin/graph`, `/admin/ieps`, `/admin/people`, `/admin/pwns`, `/admin/roles`, `/admin/scenarios`, `/admin/schools`, `/admin/search`, `/admin/section-504`, `/admin/students`, `/admin/surrogates`. Persona kind: `administrator`.
- **`apps/web/src/app/{case-manager,specialist,parent,teacher,audit}/**`** — per-persona shells. Persona kinds: `case_manager`, `specialist` (formerly `evaluator`), `guardian`, `teacher`, `auditor`. Each subtree is gated by `requirePersonaKind` so a teacher cannot see the case-manager workspace and vice versa.

Persona-switching happens via the `iep_persona` cookie (HMAC-signed). When the cookie's persona kind doesn't match the route's allowed list, the route 404s — the user has no "switch persona inline" affordance today. The control-room harness sets the cookie explicitly when authenticating each persona context.

Surfaces marked `(stub)` in the table below have a route but only render a placeholder; surfaces marked `(missing)` have no route file at all.

| Route | Primary anchor | Borrowed patterns |
|---|---|---|
| `/` (home — case manager / sped / gen-ed / RSP / evaluator / admin landing) | **ED track board + outpatient care-gap dashboard** | Track-board row · acuity column · LOS timer · care-gap framing · GitHub Notifications terminal "all caught up" |
| `/students` (alphabetical roster) | **Salesforce rep queue + Linear list view** | Search-first list · `EntityLookupRow` per student · `?q=` query param scoping |
| `/students/[id]` | **Long-term-care resident view + ICU patient dashboard** | Persistent student header bar · multi-disciplinary care plan structure · vitals trend strips on goals · care-team panel · problem list |
| `/ieps/[id]` | **Long-term-care plan-of-care document + GitHub README at HEAD** | Properties strip · structured-document layout · absolute-date renewal countdown · version chain right rail |
| `/pwn/new` | **GitHub PR creation** *(GitHub wins outright here)* | Required-reviewer card · checks panel · diff view · language-routing flag · TurboTax progressive form |
| `/pwn/[id]` | **GitHub PR review + clinical order verification** | Audience-admin DisclosureCards · sign-and-send + return-with-note actions · prior-return-note callout |
| `/ieps/[id]/notify` | **GitHub PR reviewers + clinical care-team panel** | Dense reviewer-list rows · acknowledged-vs-pending status · inline action |
| `/ieps/[id]/progress-report` | **Behavioral-health structured session note + GitHub release notes** | SOAP/DAP template · goal-by-goal status (Met/Continued/Modified/Discontinued) · trend strip · click-pill override |
| `/family` (family portal home) | **OneMedical patient experience** | Plain-language framing · mobile-first · single-decision-per-screen |
| `/family/consent/[id]` | **Clinical consent-to-treat + Stripe two-party authorization** | Side-by-side "if I agree" vs "if I refuse" outcomes · plain-language decision aid |
| `/family/notices/[id]` | **OneMedical message + clinical notice acknowledgement** | Three-layer DisclosureCard (plain → context → verbatim §) · acknowledge button |
| `/compliance` (admin) | **Long-term-care surveyor dashboard + Datadog SLO board** | Acuity-stratified panel · drill-down to evidence · obligation IDs visible to this audience |
| `/admin` | **Healthcare system COO dashboard + GitHub org dashboard** | District-wide signal · signature queue · stratified care gaps |
| `/evaluations` | **Outpatient evaluation pipeline + GitHub review queue** | Time-bounded write windows · 45-school-day countdown · structured intake (MDS-style) |
| `/evaluations/[id]/reed` (Cluster 14) | **MDS-style structured assessment** | Per-area decision rows · attendees · parent-informed timestamp · idempotent on evaluation |
| `/ards` + `/ards/[id]/{prep,minutes,invitations,packet}` (Cluster 2) | **ED track board + clinical care-team huddle + GitHub PR review** | Lifecycle track-board · per-role coverage check · per-member signature ceremony · written-input excusal |
| `/ards/amendments/new` (Cluster 4) | **GitHub PR — small-diff path** | Scope-validated green-zone changes · PWN handoff prefilled · no meeting required |
| `/discipline` + `/discipline/[id]` (Cluster 3) | **ED discipline tracker + clinical sign-and-record** | Cumulative-day rollup · IAES countdown with stay-put pill · MDR sign-with-rationale · TEA-format restraint ack |
| `/students/[id]/transition` (Cluster 5) | **Care-plan structured-section editor** | Closed 10-issue Texas checklist · 4-domain postsecondary goals · linked annual-goal refs |
| `/students/[id]/transfer` (Cluster 7) | **EHR records-transmittal queue** | Outgoing 10-school-day clock · incoming records → comparable services → receiving-ARD progression |
| `/ieps/[id]/{autism,vi}-supplement` (Cluster 15) | **Behavioral-health structured-supplement editor** | Conditional surface gated by `primaryDisability` · per-strategy considered/included + rationale · braille-default-required with evidence-backed exemption |
| `/today` (Cluster 9, restored) | **Outpatient panel manager day list** | Per-implementer role-assignment slices · ARD-invitation RSVPs · one row → one verb |
| `/admin/disclosures/[studentId]` (Cluster 6) | **EHR audit-log view** | Full §99.32 disclosure table · school-officials-with-LEI roster · filters |
| `/admin/surrogate/new` (Cluster 8) | **EHR proxy-assignment form** | §300.519 trigger picker · writes `IS_LEGAL_PARTY_FOR` edge with `metadata.partyType: surrogate_parent` |
| `/family/records` + `/family/disclosures` (Cluster 6) | **OneMedical records request + audit-log view** | Plain-language scope picker · pre-meeting deadline shortening · officials-with-access roster |
| `/family/progress` (Cluster 10) | **OneMedical progress timeline** | Finalized progress-report render · per-goal status framing |
| `/family/iep/[id]` (Cluster 12) | **OneMedical document download** | Browser-print English plan · Spanish copy deferred |

## Analog reference table

Specific moves to borrow when designing a surface. Refer to this rather than listing analogs from scratch each time.

Each row links into a section in **[analogs/](analogs/)** — workflows, components, layout decisions, anti-patterns, and where each analog lands in our app. The table below is the at-a-glance summary; analogs/ is the depth.

| Analog | The move to steal |
|---|---|
| **GitHub Notifications** | Bucketed inbox by reason, terminal "all caught up" state, snooze, batch archive |
| **GitHub PR view** | Required reviewers, status box at the bottom that names the next action, threaded review comments on diffs, "Changes requested" → "Approved" state |
| **GitHub Insights** | Pulse, contributors, dependency graph — the analytics pattern for student progress |
| **Linear issue detail** | Persistent right-rail of properties, keyboard-driven, calm typography, priority as icon not color |
| **Stripe Dashboard / Disputes** | Compact status chips, absolute "Respond by Fri Mar 8" deadlines, primary action prominence, one-click batch evidence upload |
| **Cerner / Epic patient chart** | Persistent patient header (for steady-state stewardship), role-based view variants |
| **OneMedical patient portal** | Plain-language clinical communication, mobile-first family experience |
| **Apple Reminders / Things 3** | Terminal states, absolute dates with red text (no chip needed) for overdue, today/tomorrow/this-week/later buckets |
| **PagerDuty / Datadog** | Severity tags always present, SLA-breach surfacing, on-call routing |
| **Salesforce / HubSpot rep queue** | Per-entity (per-account, per-student) rollup so N rows of the same template = one card |
| **TurboTax / Plaid Link** | Progress bar + estimated time remaining + save-and-resume across sessions |
| **Slack** | Persistent left-rail nav with workspace (tenant/district) switching |
| **Long-term care EHR (PointClickCare / MatrixCare)** | Multi-disciplinary care plan on one surface; periodic MDS assessment cycle; family-communication formality; resident header bar persistent across views |
| **Behavioral health (Valant / TherapyNotes / SimplePractice / Headway)** | Treatment plan with goals + outcome-measurement trends (PHQ-9, GAD-7) charted over time; structured DAP/SOAP session notes; periodic treatment-plan review |
| **ED track board (Epic ED / Cerner FirstNet / Wellsoft)** | Single dense at-a-glance table; color-coded acuity column; length-of-stay timer that escalates; disposition status per row |
| **Outpatient panel management (Athena / OneMedical / Practice Fusion)** | Care-gaps dashboard (overdue preventive care); bucketed inbox (labs / messages / refills); schedule-driven prep view |
| **ICU patient dashboard (Epic Critical Care / Philips IntelliVue)** | Persistent patient header; vitals trend sparklines with normal-range overlay; rounds-list ordering; trends-as-first-class |
| **Pediatric primary care (OneMedical, Brave Care)** | Growth charts; developmental milestones; school-coordination view; parent-portal patterns |
| **Care management (Salesforce Health Cloud, Care Logistics, TopBraid)** | Risk stratification (high/medium/low); social-determinants context; outreach tracking |

## Visual pattern library

Specific UI patterns from the medical software corpus that we adopt by name. When designing a surface, pick the pattern by name and apply its known visual treatment + interaction model. Don't reinvent.

| Pattern | Origin | Composition | Where we use it |
|---|---|---|---|
| **Track-board row** | ED EHR | Identifier, name, acuity column (color-coded), LOS timer (escalating color), assigned-to, disposition/status, action affordance — all on one dense row | Case manager home (`/`) and acuity/stewardship boards |
| **Entity lookup row** | Salesforce / Linear list view | Name, stable identity context, plan/status, one destination — optimized for safe selection rather than triage | `/students` roster and future lookup surfaces |
| **Action row** | ED task board / GitHub Notifications | Status, subject, context, time/state, one verb — compact full-width list or stacked kanban-card variant | `/evaluations`, meeting/task queues, non-student work items |
| **Persistent student header bar** | Inpatient EHR | Name, identifier, grade/school, primary language, key alerts, plan status — always visible across sub-views | `/students/[id]` and all student sub-views |
| **Vitals trend strip** | ICU + outpatient | Small sparkline with recent values, target line overlaid, status color from trajectory | Per-goal cards in `/students/[id]` and `/ieps/[id]` |
| **Care-gap card** | Outpatient panel mgmt | One-liner: *"X due (last completed Y ago) [Action]"* — gap framed in absolute time + an action | Aggregate gap summaries, indicator card replacement |
| **Problem list** | Universal EHR | Short prioritized list of active issues, each click-expandable | Student-detail concerns / outstanding tasks summary |
| **Outstanding orders panel** | Inpatient | Orders placed but not yet completed (lab pending, imaging ordered, consult requested) | Notices delivered-but-not-acknowledged, evaluations in progress, drafts awaiting signature |
| **Handoff / sign-out tool** | Inpatient + behavioral health | Structured "what's changed / what's pending / what to watch" between shifts | Substitute-CM / shift-coverage view (future) |
| **Structured visit-note template** | Universal clinical | SOAP / DAP template with smart-phrase insertion | Progress report drafting, PWN sub-section templates |
| **Treatment-plan review** | Behavioral health + long-term care | Goal-by-goal status: Met / Continued / Modified / Discontinued | Annual-review preparation surface (future) |
| **MDS-style structured assessment** | Long-term care | Checkbox + ranked-scale assessment captured at fixed intervals | Triennial reevaluation structured intake |
| **Telephone-encounter quick-log** | Outpatient | Single-screen "logged a call with X about Y, decided Z" entry | Family-contact log (currently missing entirely) |
| **Stoplight / acuity column** | Care management | Green / yellow / red column with explicit thresholds (e.g., "yellow if no contact in 14 days, red if 30+") | Caseload roster health column |
| **PR creation flow** | GitHub | Diff view + required-reviewer card + checks panel + base/head + reviewers' availability | PWN drafter (`/pwn/new`) |
| **PR reviewers list** | GitHub | Dense one-row-per-reviewer with status (Approved / Changes requested / Pending) + inline action | `/ieps/[id]/notify` |
| **Notifications inbox** | GitHub | Bucketed by reason (Review requested / Mentioned / Assigned / Subscribed) + terminal "all caught up" state | Used selectively where bucketed-action framing fits better than care-gap framing |

## What we're explicitly NOT building

The negative space matters as much as the positive paradigm. These have clear-market existing tools; we integrate or stay out:

- **Not a Student Information System (SIS).** PowerSchool, Infinite Campus, Skyward handle attendance, grades, transcripts.
- **Not a Learning Management System (LMS).** Teachers deliver instruction in their own tools.
- **Not an assessment platform.** WJ-IV, WIAT, FBA tools exist.
- **Not a document editor.** PWNs and IEPs are *structured artifacts* with required fields, not free-form Word docs. The PWN drafter is a form, not a text editor.
- **Not a brand identity / color system.** Tokens are generated from [`docs/ied-design-system/tokens/tokens.json`](../ied-design-system/) — propose token changes at the source.

Keeping this negative space clean prevents the product from drifting into "everything school administrators want" mush.

## When this doc gets updated

- A new paradigm-level decision is made (e.g., a different anchor analog wins).
- A new surface is added that doesn't have a row in the surface inventory.
- A new system-level integration emerges that needs a "woven system" section.

Tactical decisions (specific token values, route deltas, primitive composition) belong in [principles.md](principles.md), [primitives.md](primitives.md), or [navigation.md](navigation.md) — not here.
