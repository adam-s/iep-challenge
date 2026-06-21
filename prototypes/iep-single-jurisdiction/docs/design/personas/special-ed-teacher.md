# Special-education teacher — Texas SPED journey

## Who

Mr. Diaz. Resource-room teacher at Lincoln Middle School. Provides specially designed instruction to 14 students on Ms. Alvarez's caseload across reading and math. He shares the route `/` with the case manager, but his daily work is **goal data and SDI delivery**, not paperwork. His progress notes are what make IEP review meaningful; his data is what triggers an interim revision under [OBL-024] when a student isn't progressing.

## Weekly journey

1. **Daily, between bells · `/`** — open the goal-data freshness queue. Surface any student whose latest goal measurement is > 7 school days old, who has no measurement on record, or whose recent measurements show three consecutive below-target sessions (interim-revision signal per [OBL-024]).
2. **Per session, in-room · `/students/[id]?goal=…`** — quick-capture today's measurement: one number, optional note, save. The system stamps the time and writer.
3. **Friday afternoon · progress notes** — quarterly progress report drafts are auto-prefilled from his measurements per [OBL-009] ("progress reporting at least as often as report cards"). He reviews each, edits, signs. The case manager is the author of record on the IEP itself; he is the author of record on the progress notes.
4. **Ongoing · service spec compliance** — every session he delivers maps to a service line authored by the case manager [OBL-023]; he logs delivery state (delivered / modified / not-needed) so the service-line completeness rolls up.
5. **Periodic · collaboration with CM** — when his data shows lack of progress for one or more goals, he flags the student to Ms. Alvarez, who reconvenes the ARD under [OBL-024]. The "flag" is an in-product action that creates a draft ARD-revision request, not an email.
6. **ARD meetings · attendance** — when an annual or interim ARD is held for one of his students, he attends as the SPED implementing teacher. [OBL-010] requires SPED teacher participation; his attendance + agree/disagree is captured under [OBL-037].

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing.

| OBL | Title | Trigger | What the SPED teacher does | Surface today |
|-----|-------|---------|----------------------------|---------------|
| [OBL-009] | Progress reporting at least as often as report cards | end of progress-reporting window | author + sign progress notes informed by measurement history | ⚠ `/ieps/[id]/progress-report` finalize-and-deliver ships (CM-driven); auto-prefill from his measurement stream is not yet on a SPED-specific surface |
| [OBL-011] | Measurable annual goals (4 components) | new annual IEP | reads goals to plan SDI; flags unmeasurable goals to CM | ⚠ `/students/[id]` renders goals; goal-structure validator still ❌ |
| [OBL-023] | F/D/L + start/end per service line | service plan active | logs delivery per scheduled session | ✅ `/today` and per-student capture loop |
| [OBL-024] | Interim IEP revision triggers (lack of progress…) | flat trend / target miss | flags student for revision; CM reconvenes ARD | ⚠ SPED home variant ships goal-freshness queue with stale-data flagging via `listGoalFreshness`; explicit "Flag for revision" verb on a row is ❌ |
| [OBL-068] | *Endrew F.* progress-appropriate standard | every authored goal | reads goals through this lens; flags formulaic goals | ❌ no appropriateness check |
| [OBL-069] | Measurement methods (TEA Show Me) | each goal | uses prescribed measurement method consistently | ❌ |
| [OBL-029] | Alternate-assessment justification (3 fields) | student takes alt-assessment | implements the modified curriculum aligned to alt-assessment goals | ❌ |

## Required surfaces

1. ✅ **`/` (SPED-teacher branch)** — goal-data freshness queue grouped by overdue/warning/ok, with inline `CaptureMeasurementInline` on each row to log a measurement without leaving the page. The interim-revision flag affordance is still ❌.
2. ✅ **`/students/[id]?goal=…`** — student detail + sparklines (note: deep-anchor scroll to a specific goal is not yet wired, but the queue links there)
3. ✅ **`/students/[id]`** — read-mode for goal + service context + recent measurements
4. ⚠ **Progress-report drafting view** — CM-driven page at `/ieps/[id]/progress-report` ships finalize-and-deliver; SPED-author auto-prefill from his measurements is not the dedicated surface yet

## Out of scope

- ARD scheduling, PWN drafting, parent communications, consent flows — Ms. Alvarez owns those
- Records requests, transfers, surrogate appointments — admin / CM territory
- Discipline / manifestation reviews
- District metrics

## Non-negotiables

- Quick-capture is two taps from his home surface — sub-30-second per goal.
- Trendlines visualize each goal with the target line — he reads progress at a glance.
- "Flag for revision" is an explicit verb on a row, not a parent-message workflow.
- His role is the data conscience of the IEP — the system surfaces what he saw, not what the CM intended.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** Mr. Diaz now lands on a SPED-specific `/` variant (branched in `(staff)/page.tsx` on `persona.kind === "special_ed_teacher"`). The headline counts "N goals need fresh data today"; the queue is ranked by `daysSinceLastCapture` per `src/db/queries/goal-freshness.ts`, with `VitalsTrendStrip` + inline `CaptureMeasurementInline` on each row.

**Remaining gaps:**

1. ~~"Flag for revision" verb on each goal row (OBL-024)~~ — shipped in Cluster 10. Inline `FlagForRevisionButton` on every goal card on `/ieps/[id]` writes a pre-meeting `ardDecisions` row; the CM sees an open-flag CareGapCard on `/`.
2. **Three-consecutive-below-target detection (OBL-024)** — the band rule is currently cadence-driven (`daysSinceLastCapture`), not value-trajectory-driven. Endrew-F-shaped flagging (target miss × 3) is the next pass.
3. ~~Auto-prefilled progress-report drafter (OBL-009)~~ — shipped in Cluster 10. `/ieps/[id]/progress-report` now offers a "Prefill from my measurements" button per goal that summarizes the author's own captured measurements (trend + baseline/target) and posts the narrative.
4. **TEA Show Me measurement-method library (OBL-069)** — shared gap with RSP.
5. **Alternate-assessment structured implementation (OBL-029)** — students taking alt-assessment carry modified-curriculum signals that aren't yet structured.

[OBL-009]: ../../case-management-research/obligations.md#obl-009
[OBL-011]: ../../case-management-research/obligations.md#obl-011
[OBL-023]: ../../case-management-research/obligations.md#obl-023
[OBL-024]: ../../case-management-research/obligations.md#obl-024
[OBL-029]: ../../case-management-research/obligations.md#obl-029
[OBL-068]: ../../case-management-research/obligations.md#obl-068
[OBL-069]: ../../case-management-research/obligations.md#obl-069
