# Administrator (district SPED director, campus assistant principal acting on SPED matters) — Texas SPED journey

## Who

Dr. Washington (district director) and a small handful of building-level administrators who carry her delegated authority on individual cases. She is responsible for **SPP/APR indicators**, signature on PWN deliveries that change placement, manifestation determination reviews ([OBL-058]), IAES decisions ([OBL-059]), surrogate-parent appointments ([OBL-046]), §504 oversight, and is the named recipient of any TEA complaint or due-process filing. She makes board decisions; she does not draft lesson plans.

## Weekly journey

1. **Monday morning · `/admin`** — district health overview. Aggregate indicator bands (calm green when on-track) + signature queue at the top.
2. **Signature queue** — PWNs awaiting her sign-off ([OBL-014]) before delivery to parent. Manifestation determinations awaiting her sign-off within the 10-school-day window ([OBL-058]). She clicks a row → drawer → reads the document → signs (or sends back with a note).
3. **Mid-week · indicator drill-down** — taps a card ("Initial evaluations on time — 92%") → lands on `/compliance?indicator=initialEval` → DataTable of the at-risk students with countdown + owner CM. One-click "send reminder" to the CM. This is how she manages SPP/APR Indicator 11 ([OBL-001]) proactively.
4. **Discipline cluster oversight ([OBL-057-062])** — review 10-school-day removal aggregates by campus; sign IAES decisions for special-circumstance cases ([OBL-059]); confirm stay-put placements ([OBL-060]); audit restraint event documentation ([OBL-061]).
5. **Surrogate parent appointments ([OBL-046])** — when a student has no known parent, she appoints a surrogate; the surrogate-appointment validator confirms criteria are met.
6. **§504 oversight** — periodic review of campus 504 plans ([OBL-063-066]); coordinator hat.
7. **Records-disclosure audit ([OBL-015])** — when an external party requests records, she or her delegate logs the disclosure; the FERPA audit trail under §99.32 builds.
8. **Forensic-replay confidence** — the TrustSignal on her surface confirms the audit log replays cleanly across all tenants. If it doesn't, the surface goes amber and she investigates before the day's other work.

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing · 〰 deferred per [navigation.md § Deferred to post-MVP](../navigation.md#deferred-to-post-mvp).

| OBL | Title | Trigger | What the administrator does | Surface today |
|-----|-------|---------|-----------------------------|---------------|
| [OBL-014] | PWN sign-off before delivery | CM-drafted PWN | review + sign or return | ✅ `/admin` queue + `/pwn/[id]` sign-and-send / return-with-note |
| [OBL-015] | FERPA disclosure audit trail | records disclosed to external party | log the disclosure | ⚠ `audit_logs` substrate captures every write; no admin UI to review or generate the §99.32(c) parent disclosure log |
| [OBL-019] | 10-school-day ARD recess oversight | parent disagrees at ARD | confirm offer was made unless carve-out applies | ❌ state machine wired; no oversight surface |
| [OBL-046] | Surrogate parent appointment | no known parent | appoint per criteria | ❌ no appointment workflow |
| [OBL-047] | Parent records access — 45 days + before meeting | parent requests records | ensure timely access | ⚠ records-requests bucket appears in `/admin` queue with overdue flagging; family-side request surface still missing |
| [OBL-057] | 10-school-day removal threshold + services from day 11 | discipline removals accumulate | review aggregates; ensure services continue past day 10 | ❌ no aggregate surface |
| [OBL-058] | Manifestation determination 10-school-day window | placement change for discipline | sign off on MDR | ⚠ `/admin` queue surfaces pending MDRs with countdowns; no `/discipline/[id]` review surface |
| [OBL-059] | 45-school-day IAES (special circumstances) | special-circumstance offense | approve IAES placement | ❌ no IAES decision surface |
| [OBL-060] | Stay-put during discipline appeals | parent appeals discipline | enforce stay-put placement | ❌ no enforcement UI |
| [OBL-061] | Restraint event documentation + parent notice | restraint event occurs | confirm verbal-same-day + written-within-1-school-day per [§89.1053(e)] | ❌ state machine wired; no UI |
| [OBL-063] | §504 child find + preplacement evaluation | §504 referral | designate evaluator + ensure preplacement eval | ❌ no §504 workflow |
| [OBL-064] | §504 placement decision by group | §504 evaluation done | confirm group decision | ❌ |
| [OBL-067] | §504 annual review | annual window | confirm annual review | ⚠ `/admin` queue flags §504 plans needing attention via `nextAnnualReviewAt`/`nextReevaluationDueAt`; no detail surface |
| [OBL-070] | Indicator 13 — 8-component transition IEP | transition IEPs by age 16 | monitor compliance rate via Indicator 13 | ⚠ `/compliance` exists; no Indicator-13 dashboard |
| [OBL-054] | Product accessibility — WCAG 2.1 AA | always | the platform must meet AA; she signs off on procurement | ❌ no in-app conformance audit or VPAT |

## Required surfaces

1. ✅ **`/admin`** — district headline + four-bucket queue (PWNs · MDRs · records requests · §504 plans) + per-bucket CareGapCards (primary, desktop-primary)
2. ✅ **`/compliance`** — surveyor voice; rebuild with `?indicator=` filter still desired
3. ✅ **`/pwn/[id]`** — sign-and-send + return-with-note (collapses the old `/admin/signature/[id]`)
4. ❌ **`/discipline/[id]`** — MDR + IAES + stay-put + restraint review surface (planned; same shape as `/pwn/[id]`)
5. ❌ **`/admin/surrogate`** — surrogate-parent appointment workflow
6. ❌ **`/admin/disclosures/[studentId]`** — parent right-of-inspection report under FERPA §99.32(c)

## Out of scope

- Daily lesson logs
- Individual goal-data
- Family-facing chrome
- IEP authoring
- The 7-persona switcher is the demo affordance; production gating happens via campus + district scope

## Non-negotiables

- Indicator cards lead to the at-risk students that produce them — every number drills.
- Signature queue is the first action card.
- Trust signal is persistent and calm. If it degrades to amber, she's notified before she opens the surface.
- Drill-down preserves context — she always knows where she came from.
- §504 oversight is a first-class concern, not an afterthought.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** the admin's primary lever — the signature queue — is now a generalized four-bucket queue covering PWNs + MDRs + records requests + §504 plans, with overdue counters and CareGapCards per bucket. ARD oversight is visible via the shared `/ards` + `/ards/[id]` surfaces.

**Remaining gaps, ordered by legal exposure × admin minutes per week:**

1. **`/discipline/[id]` review surface (OBL-058 + OBL-059 + OBL-060 + OBL-061)** — admin can see MDRs pending in the queue but cannot review and sign one. Highest-leverage admin work after PWN sign-off. Same shell as `/pwn/[id]`; new state machine but similar transitions.
2. **FERPA disclosure log materialization (OBL-015 + OBL-055 + OBL-056)** — `audit_logs` capture every disclosure; nothing materializes them into the §99.32(c) report a parent has the right to inspect, and nothing surfaces them to admin for audit.
3. **Surrogate parent appointment (OBL-046)** — when no known parent, the appointment workflow with criteria validation. Low frequency, high stakes; cheap to build (form + audit row + edge insertion).
4. **§504 detail surface (OBL-063 + OBL-064 + OBL-067)** — `/admin` queue flags §504 plans needing attention; nothing detail-renders them or routes to a finalization workflow.
5. **WCAG 2.1 AA conformance audit (OBL-054 / ADA Title II)** — in-app surface, automated checks, VPAT artifact. Not a single sprint; treat as cross-cutting.

[OBL-001]: ../../case-management-research/obligations.md#obl-001
[OBL-014]: ../../case-management-research/obligations.md#obl-014
[OBL-015]: ../../case-management-research/obligations.md#obl-015
[OBL-019]: ../../case-management-research/obligations.md#obl-019
[OBL-046]: ../../case-management-research/obligations.md#obl-046
[OBL-047]: ../../case-management-research/obligations.md#obl-047
[OBL-054]: ../../case-management-research/obligations.md#obl-054
[OBL-057]: ../../case-management-research/obligations.md#obl-057
[OBL-058]: ../../case-management-research/obligations.md#obl-058
[OBL-059]: ../../case-management-research/obligations.md#obl-059
[OBL-060]: ../../case-management-research/obligations.md#obl-060
[OBL-061]: ../../case-management-research/obligations.md#obl-061
[OBL-063]: ../../case-management-research/obligations.md#obl-063
[OBL-064]: ../../case-management-research/obligations.md#obl-064
[OBL-070]: ../../case-management-research/obligations.md#obl-070
