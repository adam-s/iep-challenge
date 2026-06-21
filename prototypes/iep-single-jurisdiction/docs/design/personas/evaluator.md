# Evaluator (school psychologist / educational diagnostician / LSSP) — Texas SPED journey

## Who

Dr. Kim, Licensed Specialist in School Psychology. Covers three campuses, runs the full individual evaluation (FIIE) for 11 students at any time. She is the **clinical owner** of the eligibility decision: review existing data, conduct assessments, write the comprehensive evaluation report, present at the eligibility ARD. Her work is paced by the **45-school-day FIIE clock under [OBL-001]** and the REED process under [OBL-006].

## Weekly journey

1. **Monday morning · `/evaluations`** — kanban by stage. Each card shows the **school-day countdown** to the report deadline (not calendar days — [OBL-001] is unambiguous on this; the deadline calculator already speaks school-days; the UI today incorrectly subtracts calendar days from `now()`).
2. **Consent-pending column** — students for whom written parental consent has been received but the 45-school-day clock hasn't started moving on assessments. She schedules each.
3. **In-progress column · drawer** — REED checklist inline ([OBL-006]): existing data reviewed, parent input collected, teacher input collected, observation data, additional-data decision. Assessment-plan list per student: what's planned, what's done, what's remaining.
4. **Mid-week · assessment sessions** — log completion in the per-evaluation drawer.
5. **Report-drafted column** — finalizing the comprehensive evaluation report. Contributing to the eligibility ARD's PWN evaluation-basis section ([OBL-014]).
6. **Finalized column · post-ARD** — the ARD has reached an eligibility decision. The card stays for one week as a "recently completed" reference.
7. **Triennial reevaluation triggers ([OBL-005])** — periodically, students hit their three-year mark. The system surfaces the trigger; she decides whether full reevaluation or REED-only.
8. **504 evaluations under [OBL-063]** — preplacement evaluation for 504 eligibility. Periodic reevaluation under [OBL-065] every three years (district practice). Out of scope for the FIIE kanban; surfaced separately.

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing · 〰 deferred per [navigation.md § Deferred to post-MVP](../navigation.md#deferred-to-post-mvp).

| OBL | Title | Trigger | What the evaluator does | Surface today |
|-----|-------|---------|-------------------------|---------------|
| [OBL-001] | Initial FIE 45 school days | parental consent received | run assessments + write report within the window; extend for ≥3 absences | ✅ `/evaluations` kanban + `/evaluations/[id]` detail; countdown via `countSchoolDaysBetween` (school-day-correct) |
| [OBL-003] | Summer rollover for post-FIE ARD | consent received ≥35 school days before end of school year | apply rollover under TEC §29.004(a-1) | ✅ Cluster 14: OBL-001 resolver branches when `schoolDaysUntilEoy(consent) < 45`; deadline rolls to June 30; receiving-ARD-by-15th-school-day-of-next-year surfaced in notes |
| [OBL-005] | Triennial reevaluation | every 3 years (waivable in writing) | reevaluate or REED-only with team agreement | ✅ Cluster 14: classifier-driven CareGapCard on `/` + section above kanban on `/evaluations`; waiver-capture verb deferred |
| [OBL-006] | REED before reevaluation | reevaluation initiated | run the REED checklist with the team | ✅ Cluster 14: MDS-style editor on `/evaluations/[id]/reed` — closed checklist of §300.305 evaluation areas with per-area decision + rationale + attendees + parent-informed timestamp |
| [OBL-014] | PWN for proposed/refused changes | evaluation outcome leads to eligibility decision | provide evaluation basis for the CM-drafted PWN | ⚠ `evaluationBasis` chip picker exists on `/pwn/new`; no automated pull from this evaluator's report |
| [OBL-016] | LEP parent language access | parent primary language ≠ English | conduct assessments in the appropriate language | 〰 routing flag fires; translated assessment artifacts post-MVP |
| [OBL-029] | Alternate-assessment justification (3 fields) | student takes alt-assessment | contribute psychometric input | ❌ no structured justification surface |
| [OBL-052] | Part C → Part B transition (third-birthday IEP) | Part C child approaches 3 | participate in transition planning | ❌ no transition surface |
| [OBL-063] | §504 child find + preplacement evaluation | 504 referral | perform the §104.35(a)/(b) evaluation | ❌ no §504 evaluation workflow |
| [OBL-065] | §504 periodic reevaluation | 3-year window | reevaluate | ❌ |

## Required surfaces

1. ✅ **`/evaluations`** — caseload kanban by stage + school-day countdown (primary, desktop-primary)
2. ✅ **`/evaluations/[id]`** detail — pipeline strip + REED display + assessments list + transition action via `nextEvaluationState` machine. Editing REED inline is still missing; transitions require the prior state's preconditions to be filled before advancing.
3. ✅ **`/students/[id]`** — student detail with eval history visible via problem list
4. ❌ **§504 evaluation surface** — distinct workflow; out of scope post-MVP

## Out of scope

- IEP authoring (CM)
- District aggregate metrics (admin)
- Goal-data measurement (SPED teacher)
- Family-facing plain-language summaries — she writes them; she doesn't read them on her home surface

## Non-negotiables

- The 45-school-day clock is school-days and honors the instructional calendar (skips weekends, holidays, breaks) — not "now minus consentReceivedAt in calendar days."
- REED is a checklist, not a free-text prompt.
- Stage transitions are explicit, animated, and create audit-log entries.
- Clinical vocabulary is allowed in her surfaces — "REED" and "FIIE" are her vocabulary; the audience-aware translation only fires on family surfaces.
- The countdown is amber at 10 school days remaining, red at 0, neutral above 30.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** the kanban is no longer read-only. `/evaluations/[id]` lands the dedicated detail surface with a pipeline-state strip, the REED record rendering, assessment list, and a transition action gated by `nextEvaluationState` guards (consent → in-progress requires `consentReceivedAt`; in-progress → drafted requires ≥1 assessment; finalized → eligibility requires an outcome). Countdown math uses `countSchoolDaysBetween` via the deadline registry — school-day-correct, not calendar.

**Remaining gaps:**

1. ~~Inline REED editor~~ — shipped in Cluster 14. `/evaluations/[id]/reed` carries an MDS-style closed checklist (cognitive / academic / behavioral / motor / communication / health / vocational) with per-area decision + rationale, plus attendees, parent-informed timestamp, and overall rationale. Idempotent on the evaluation.
2. ~~Triennial reevaluation trigger (OBL-005)~~ — shipped in Cluster 14. CareGapCard on `/` + section above the kanban on `/evaluations`; classifier flips to `approaching` at 90 days before the 3-year mark and `overdue` past it. Waiver-capture verb is a separate piece of work.
3. ~~Summer rollover (OBL-003)~~ — shipped in Cluster 14. `decideObl003Branch` checks `schoolDaysUntilEoy(consent) < 45` and rolls the OBL-001 deadline to June 30 of consent year; surfaces the 15th-school-day-of-next-year receiving-ARD date in `notes`. OBL-002 §89.1011(g) summer carve-out also wired.
4. **§504 evaluation workflow (OBL-063 + OBL-065)** — separate from FIIE; not in this product yet.
5. **Alternate-assessment structured justification (OBL-029)** — 3-field structured form for students taking alt-assessment.

[OBL-001]: ../../case-management-research/obligations.md#obl-001
[OBL-003]: ../../case-management-research/obligations.md#obl-003
[OBL-005]: ../../case-management-research/obligations.md#obl-005
[OBL-006]: ../../case-management-research/obligations.md#obl-006
[OBL-014]: ../../case-management-research/obligations.md#obl-014
[OBL-016]: ../../case-management-research/obligations.md#obl-016
[OBL-029]: ../../case-management-research/obligations.md#obl-029
[OBL-052]: ../../case-management-research/obligations.md#obl-052
[OBL-063]: ../../case-management-research/obligations.md#obl-063
[OBL-065]: ../../case-management-research/obligations.md#obl-065
