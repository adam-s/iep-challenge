# Case manager — Texas SPED journey

## Who

Ms. Alvarez. Texas-certified special educator, fourteen years in the role. Case manager of record for 22 students across two Lincoln-feeder elementary campuses. She is the **IEP author** for each of those students, the named recipient of every parent communication, the drafter of every Prior Written Notice, the scheduler of every ARD, and the educator district admin will look at first when a deadline slips. Her phone is in her hand from 7:15 to 4:30; her laptop runs the deep work after 4:30.

## Mental model

Closest analogy: **a long-term-care nurse with a panel of residents, plus an outpatient panel manager closing care gaps.** Not a developer with a repository list, not a sales rep with a pipeline. She thinks in *students* (each a person with a plan, family, team, history), *things owed to each student* (acks, renewals, drafts), *the team around each* (different roles, overlapping responsibilities), and *the school-year rhythm* (annual reviews, quarterly reports, evaluation windows). Per the paradigm in [paradigm.md](../paradigm.md), her surfaces lean on long-term-care + behavioral health + ED track board + outpatient panel patterns for daily work; only the change-flow (PWN drafting, review, signature) borrows from GitHub's PR model.

## Weekly journey

1. **Monday 7:30 am · `/` action queue.** Triage overdue acknowledgments under [OBL-014]. Each row → drawer → "Send reminder" (re-fires the notice; logs an audit event). Triage upcoming annual ARDs under [OBL-004] — surface students whose `annual_review_due_at` falls in the next 30 school days.
2. **Monday 9 am · `/today`.** Glance at the day's lessons (mostly relevant for the students she supports in resource room with Mr. Diaz). If she has consult periods, log them.
3. **Tuesday morning · ARD prep.** A 30-school-day post-FIIE ARD is due Thursday [OBL-002]. From `/students/[id]`, open the linked evaluation, draft the ARD invitation, send to parent — five-school-day notice [OBL-007] starts now. Confirm ARD-committee composition includes a gen-ed teacher per [OBL-010] and use excusal procedure [OBL-049] if any member can't attend.
4. **Tuesday afternoon · IEP authoring.** From `/ieps/[id]`, draft measurable annual goals with the four required components [OBL-011]. For Olivia who takes alternate assessment, add short-term objectives [OBL-012]. For Marcus turning 14, draft transition statements [OBL-013] / [OBL-030]. Special-factor checklist for behavior, LEP, braille, deaf/HH, AT [OBL-045]. If autism is the eligibility, confirm 11-strategy consideration [OBL-025]; if VI, confirm braille presumption + ECC [OBL-026].
5. **Wednesday · service plans.** Frequency / duration / location / start-end per service line [OBL-023]; link each service to the goal it serves [OBL-033]; never base placement on disability category or convenience [OBL-022]; do harmful-effects analysis with specifics, not boilerplate [OBL-027].
6. **Thursday · ARD meeting + PWN.** Held with parent. Capture name + position + signature + agree/disagree per member [OBL-037]; honor majority-vote prohibition [OBL-038]; offer 10-school-day recess if parent disagrees [OBL-019]. Post-meeting: draft PWN for what's proposed/refused [OBL-014] via `/pwn/new`. If LEP family, route translation [OBL-016] and ensure Spanish copy if mandatory [OBL-021]. Implement agreed changes as soon as possible [OBL-008].
7. **Friday · BIP, amendments, transfers.** Author BIPs as part of the IEP for behavior [OBL-028]. For minor non-content changes, use amendment-without-meeting carefully — scope and exclusions [OBL-020]. If a student transfers in, request records [OBL-050] and provide comparable services pending the receiving-team ARD [OBL-051]. Parent always gets a free IEP copy [OBL-043].
8. **Ongoing · transfer of rights notice** at least one year before the student's 18th birthday [OBL-018].

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing · 〰 deferred per [navigation.md § Deferred to post-MVP](../navigation.md#deferred-to-post-mvp).

| OBL | Title | Trigger | What the case manager does | Surface today |
|-----|-------|---------|----------------------------|---------------|
| [OBL-001] | Initial FIE 45 school days | parent consent received | confirm the eval team is on track; ensure ARD is scheduled within 30 calendar days of completion | ✅ `/evaluations/[id]` countdown + state machine |
| [OBL-002] | Post-FIE ARD 30 calendar days | FIE finalized | schedule + send invitation | ⚠ `/pwn/new?obligation=…` pre-fills; no dedicated `/` queue trigger |
| [OBL-004] | Annual ARD ≤ 365 days | annual review window opens | schedule + draft updated IEP | ✅ `/` overdue track-board + ARD `CareGapCard` + `/ards` |
| [OBL-007] | 5-school-day ARD notice | ARD scheduled | send invitation; log delivery date | ✅ `/ards/[id]/prep` ChecksPanel + `/api/ards/[id]/send-notice` |
| [OBL-008] | Implement agreed changes ASAP | ARD adjourns | mark services active; notify implementers under [OBL-044] | ✅ Cluster 9: "Mark implementation underway" verb on `/ieps/[id]` stamps `iep_versions.implementation_effective_at` and cascades onto sibling implementer notices |
| [OBL-010] | ARD committee composition | ARD scheduled | confirm required members; document excusals | ⚠ prep checks count LEA + sped + gen-ed presence but don't gate convening on full §300.321; no excusal capture |
| [OBL-011] | Measurable annual goals (4 components) | annual review | author goals | ❌ no 4-component validator UI |
| [OBL-013] | Transition goals age 14+ | student turns 14 | author transition statements | ❌ no age-trigger or 10-issue checklist |
| [OBL-014] | PWN for proposed/refused changes | ARD action or refusal | draft via wizard | ✅ `/pwn/new` + pre-fill + structured pickers + return-with-note headline on `/` |
| [OBL-016] | LEP parent language access | parent primary language ≠ English | route translation; ensure parent comprehension | 〰 routing flag fires; translated copy production is post-MVP |
| [OBL-018] | Transfer-of-rights notice ≤ 1 year before 18 | student approaching majority | issue notice | ❌ no age-17 trigger or notice surface |
| [OBL-019] | 10-school-day ARD recess on disagreement | parent disagreement at ARD | offer recess; honor unless campus-danger / expellable carve-out | ❌ state machine wired; no UI affordance |
| [OBL-020] | Amendment without meeting | scope-eligible change | use amendment workflow, not full ARD | ❌ no scope validator or wizard |
| [OBL-023] | F/D/L + start/end per service line | service plan authored | enter all four fields | ⚠ `/ieps/[id]` services panel incomplete |
| [OBL-024] | Interim revision triggers | lack of progress / new info | reconvene ARD | ⚠ SPED home freshness queue ships; no CM-side reconvene action |
| [OBL-037] | Per-member signature with agree/disagree | ARD meeting held | capture attendance + position | ⚠ `/ards/[id]/minutes` records decisions; per-member signature ceremony missing |
| [OBL-044] | Notice of specific responsibilities to implementers | new IEP takes effect | distribute service responsibility to gen-ed + RSP | ✅ Cluster 9: finalize fans out one notice per distinct support/service responsible person with a `role_assignment_slice` of just their supports + services |
| [OBL-049] | Team excusal — written consent + input | required member can't attend | secure excusal | ❌ no excusal capture or written-input surface |
| [OBL-050] | Record transmittal on transfer | student transfers | request records from prior LEA | ❌ no transfer-out workflow |
| [OBL-051] | Comparable services on transfer | student transferred in | provide comparable services pending ARD | ❌ no transfer-in workflow |
| [OBL-068] | *Endrew F.* progress standard | every IEP | author goals reasonably calculated for appropriate progress | ❌ no explicit appropriateness check; implicit only |

## Required surfaces

1. ✅ **`/`** — action queue + caseload health, with admin-return PWN headline + overdue-ARD CareGapCard (primary, daily, mobile-first)
2. ✅ **`/students/[id]`** — deep one-student view: goals, problem list (returned PWNs + missing notices), justification trail (desktop-primary)
3. ⚠ **`/ieps/[id]`** — IEP author surface; goal-structure validator + signature ceremony still missing
4. ✅ **`/pwn/new`** — notice wizard with obligation pre-fill, structured pickers, live 7-field ChecksPanel
5. ✅ **`/today`** — for resource-room consult periods (lives on the case manager's path via overdue queue and student detail)
6. ✅ **`/ards`** + **`/ards/[id]`** + **`/ards/[id]/prep`** + **`/ards/[id]/minutes`** — ARD inbox, agenda, prep checklist with 6-check `ChecksPanel`, minutes with structured decisions and PWN handoff. A dedicated `/ards/new` scheduling wizard does not exist yet; meetings are created via seed today.

## Out of scope

- District aggregate metrics (admin)
- Other case managers' caseloads
- Family-facing chrome — she sees parent comms but doesn't read the family portal as a primary surface
- 504 plans (handled by 504 coordinator role; admin in this prototype)

## Non-negotiables

- The action queue surfaces every obligation with a deadline, ordered by urgency, with a verb on every row.
- Every row in the queue is one click from the wizard that closes the loop.
- Mobile-first for the queue and the day-of-meeting flows; desktop-primary for goal/service authoring.
- Schema vocabulary never reaches her view (`MUST_BE_INFORMED_OF`, `iep_version`, `responsible_party` stay backend).
- Save & exit always works; nothing is lost when she gets pulled into a hallway conversation.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** the case manager's daily loop is intact end-to-end — overdue triage, returned-PWN headline, PWN drafting with obligation-aware pre-fill + structured pickers, ARD inbox + agenda + prep + minutes with decision-to-PWN handoff, progress-report finalize-and-deliver, and `/family`-visible progress trends.

**Remaining gaps, ordered by user-minutes per week:**

1. **Goal structure validator (OBL-011 + OBL-033 + OBL-068)** — the foundational 4-component check (present level / measurable goal / benchmarks / evaluation method) is unenforced. Every other goal-data signal downstream depends on this. Same shape as `validatePwn` + `ChecksPanel`; lives on `/ieps/[id]`.
2. **Full §300.321 ARD-composition gate (OBL-010 + OBL-049 + OBL-037)** — prep counts presence but doesn't validate role coverage, doesn't capture written excusal-with-input, doesn't capture per-member signature ceremony at minutes time.
3. **Amendment-without-meeting wizard (OBL-020)** — high frequency, currently invisible. Needs a scope validator (which IEP sections permit amendment).
4. ~~Implementer-specific responsibility notification (OBL-044 + OBL-008)~~ — shipped in Cluster 9. Finalize fans out per-implementer notices with a structured slice; CM stamps `implementation_effective_at` from `/ieps/[id]`; gen-ed/SPED/RSP `/today` surfaces an unacknowledged-assignment CareGapCard.
5. **Transition trifecta (OBL-013 / OBL-030 age 14, OBL-031 age 16, OBL-018 age 17)** — age-triggered care-gap cards + 10-issue Texas checklist + 4-domain federal postsecondary surface + transfer-of-rights notice.
6. **Inter-district transfer (OBL-050 + OBL-051)** — records transmittal + comparable-services state.

[OBL-001]: ../../case-management-research/obligations.md#obl-001
[OBL-002]: ../../case-management-research/obligations.md#obl-002
[OBL-004]: ../../case-management-research/obligations.md#obl-004
[OBL-007]: ../../case-management-research/obligations.md#obl-007
[OBL-008]: ../../case-management-research/obligations.md#obl-008
[OBL-010]: ../../case-management-research/obligations.md#obl-010
[OBL-011]: ../../case-management-research/obligations.md#obl-011
[OBL-012]: ../../case-management-research/obligations.md#obl-012
[OBL-013]: ../../case-management-research/obligations.md#obl-013
[OBL-014]: ../../case-management-research/obligations.md#obl-014
[OBL-016]: ../../case-management-research/obligations.md#obl-016
[OBL-018]: ../../case-management-research/obligations.md#obl-018
[OBL-019]: ../../case-management-research/obligations.md#obl-019
[OBL-020]: ../../case-management-research/obligations.md#obl-020
[OBL-021]: ../../case-management-research/obligations.md#obl-021
[OBL-022]: ../../case-management-research/obligations.md#obl-022
[OBL-023]: ../../case-management-research/obligations.md#obl-023
[OBL-024]: ../../case-management-research/obligations.md#obl-024
[OBL-025]: ../../case-management-research/obligations.md#obl-025
[OBL-026]: ../../case-management-research/obligations.md#obl-026
[OBL-027]: ../../case-management-research/obligations.md#obl-027
[OBL-028]: ../../case-management-research/obligations.md#obl-028
[OBL-030]: ../../case-management-research/obligations.md#obl-030
[OBL-033]: ../../case-management-research/obligations.md#obl-033
[OBL-037]: ../../case-management-research/obligations.md#obl-037
[OBL-038]: ../../case-management-research/obligations.md#obl-038
[OBL-043]: ../../case-management-research/obligations.md#obl-043
[OBL-044]: ../../case-management-research/obligations.md#obl-044
[OBL-045]: ../../case-management-research/obligations.md#obl-045
[OBL-049]: ../../case-management-research/obligations.md#obl-049
[OBL-050]: ../../case-management-research/obligations.md#obl-050
[OBL-051]: ../../case-management-research/obligations.md#obl-051
[OBL-068]: ../../case-management-research/obligations.md#obl-068
