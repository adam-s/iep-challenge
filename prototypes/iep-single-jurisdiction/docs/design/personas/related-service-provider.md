# Related-service provider (SLP, OT, PT, counselor) — Texas SPED journey

## Who

Ms. Chen, speech-language pathologist. Serves 19 students across three campuses on Mondays / Wednesdays / Fridays. She moves between speech rooms, classrooms (push-in), and her car. Her billing depends on accurate session logs; her clinical work depends on remembering what each student was doing 48 hours ago. She is the **service-provider author** for the goals she works on; her measurements feed into [OBL-009] progress reporting alongside the SPED teacher's.

## Weekly journey

1. **Before the first session · `/today`** — opens the day's schedule. Each row: time, student, goal focus, last-data preview. She glances down the list to know who needs which goal worked today.
2. **At each session · tap the row → drawer** — sees the linked goals from her IEP service-plan slice, last session's measurement, and a quick-capture sheet. Logs the session ("delivered") and one measurement per goal. The drawer closes; she moves to the next session.
3. **Mid-day · missed sessions** — if a student is absent, tap "Mark missed" with a one-line reason. Compensatory-services tracking (district practice; not federally required) rolls up.
4. **End of week · service-fulfillment review** — confirms her caseload's session minutes match the planned frequency under [OBL-023]. If she is behind, she initiates makeup sessions; if she can't, she flags the case manager.
5. **ARD attendance** — for her students, she attends as related-service provider (required member when service is on the IEP per [OBL-010]). Her input is part of the [OBL-014] PWN draft when changes to her services are proposed.

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing.

| OBL | Title | Trigger | What the RSP does | Surface today |
|-----|-------|---------|-------------------|---------------|
| [OBL-009] | Progress reporting at least as often as report cards | progress-reporting window closes | author progress notes for her goal areas | ⚠ progress-report finalize loop ships (CM-driven via `/ieps/[id]/progress-report`); RSP-side draft prefilled from her measurements is not yet a dedicated surface |
| [OBL-011] | Measurable annual goals (4 components) | new annual IEP | reads + uses goals as session intent | ✅ `/students/[id]` renders goals + sparklines; validator on goal authoring still ❌ on the CM side |
| [OBL-023] | F/D/L + start/end per service line | service plan active | log session-by-session delivery + minutes | ✅ `/today` row + `/api/sessions` (and `/api/support-deliveries`) |
| [OBL-068] | *Endrew F.* progress standard | each authored goal | designs goals for appropriate progress, not formulaic targets | ❌ no appropriateness check |
| [OBL-069] | Measurement methods (TEA Show Me library) | each goal | use prescribed methods (probe vs. observation vs. permanent product) | ❌ no library or method picker |
| [OBL-010] | ARD committee composition | her student's ARD | attends; documents agreement / disagreement under [OBL-037] | ❌ no provider-side invitation surface |

## Required surfaces

1. ✅ **`/today`** — session schedule grouped by period with one-tap delivery logging; RSP personas redirect from `/` (primary, mobile-first)
2. ✅ **`/students/[id]`** — student's IEP slice + sparklines (clinical review)
3. ❌ **Progress-report drafting view** — like the SPED teacher's, prefilled from her measurements; not yet built

## Out of scope

- IEP authoring (CM)
- Goal-data for goals she doesn't work on
- Other providers' caseloads
- Discipline / manifestation reviews
- District metrics, indicator dashboards

## Non-negotiables

- Logging a session takes < 30 seconds end-to-end.
- Last session's measurement is always one glance from the new session (in-row, not buried in expand).
- Missed sessions are tracked as a service-fulfillment signal, never as guilt-trip chrome.
- Goal trendlines use the status palette only — clinical, not gamified.
- Mobile-first: she works from her phone between sessions.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** Ms. Chen lands on `/today` like the gen-ed teacher; her row carries the (student × support) shape and one-tap "Mark delivered" goes through `/api/support-deliveries`. Session-logging via `/api/sessions` is wired but is not yet a per-row inline action — currently the support-delivery + session-session relationship is shared across both API paths.

**Remaining gaps:**

1. **Session-logging inline action (OBL-023 minutes)** — `/today` rows expose delivered/modified, but minutes capture for service sessions (the F/D/L compliance signal) is still a click-into-student-detail rather than an in-row affordance.
2. ~~Progress-note drafting prefilled from her measurements (OBL-009)~~ — shipped in Cluster 10. `/ieps/[id]/progress-report` exposes a per-goal "Prefill from my measurements" verb that summarizes Ms. Chen's own captured measurements (trend + baseline/target) into the narrative.
3. **ARD invitation surface (OBL-010)** — shared with gen-ed teacher; same gap.
4. **TEA Show Me method library (OBL-069)** — measurement-method picker that maps to TEA's prescribed methods.

[OBL-009]: ../../case-management-research/obligations.md#obl-009
[OBL-010]: ../../case-management-research/obligations.md#obl-010
[OBL-011]: ../../case-management-research/obligations.md#obl-011
[OBL-023]: ../../case-management-research/obligations.md#obl-023
[OBL-037]: ../../case-management-research/obligations.md#obl-037
[OBL-068]: ../../case-management-research/obligations.md#obl-068
[OBL-069]: ../../case-management-research/obligations.md#obl-069
