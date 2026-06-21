# Healthcare stewardship analogs

Five product families. Together they cover the *stewardship* shape of healthcare software: long-term care over years, multi-disciplinary teams, periodic comprehensive assessments, formal family communication, treatment plans, trend lines. Pair with [healthcare-throughput.md](healthcare-throughput.md) — that's the daily-operations layer. This file is the longitudinal layer.

The stewardship analogs carry most of paradigm.md's weight. Diana — our archetypal case manager — has a mental model closer to a long-term-care nurse with a panel of residents than to a developer with a repository list. Read this directory before designing any surface that touches "a child's plan over time."

## How to read each entry

- **Elevator** — what the product *is* in one line.
- **Workflows it solves** — the user journeys that map most cleanly to our case-management work.
- **Patterns to steal** — named UI moves we lift, with one-line composition rules.
- **What doesn't transfer** — moves that look right at first but break in our domain.
- **Where it lands** — the routes / primitives in this app that adopt it.

---

## Long-term care EHR (PointClickCare, MatrixCare)

**Elevator.** The operating system for skilled-nursing facilities (SNFs) and assisted-living communities. Residents stay for months to years. The software is built around a **multi-disciplinary care plan** with periodic comprehensive assessments (MDS) and formal family communication.

### Workflows it solves
- A multi-disciplinary team (RN, PT, OT, ST, social work, dietary) authoring one shared care plan with their domain-specific goals on the same document.
- Periodic comprehensive assessment cycle: the MDS (Minimum Data Set) is captured at fixed intervals (admission, quarterly, annual, significant-change) and drives the entire care plan.
- Family conferences: structured updates to the family on a cadence, with formal records of what was discussed.
- Treatment-plan review: each goal labeled Met / Continued / Modified / Discontinued at periodic review.

### Patterns to steal
- **Multi-disciplinary care plan on one surface.** Reading / Math / Speech / OT / PT goals all on the IEP — same shape as PT/OT/ST/nursing goals on a SNF care plan. *Each domain owns its goals; the plan is the union.*
- **Periodic comprehensive assessment cycle as a first-class system concept.** MDS at admission → quarterly → annual → significant-change. Maps directly to: initial evaluation → triennial reevaluation → annual review → significant-change PWN. Build the cycle into the engine, not just into reminders.
- **Resident header bar persistent across views.** Same as inpatient EHR (see [healthcare-throughput.md](healthcare-throughput.md#inpatient-ehr-patient-chart-cerner-epic)) but with a long-term tone — "admitted 14 months ago" rather than "admitted 2 hours ago."
- **Treatment-plan review template.** Goal-by-goal Met / Continued / Modified / Discontinued status, with optional narrative. Used at annual review. Steal the structure verbatim.
- **Family-communication formality.** Family conferences are scheduled events with structured pre-reads (current status) and structured post-records (what was decided). Same shape as an ARD meeting.

### What doesn't transfer
- **SNF residents are typically adults; decisions are made *for* them.** Our students are children whose age-of-majority shifts the legal-party at 18 (or earlier in Texas under certain circumstances). The legal-party graph is more complex than "patient + guardian."
- **MDS in SNFs is reimbursement-driven** — the assessment dictates Medicare/Medicaid payment. Our equivalent is *not* reimbursement; it's eligibility + FAPE. Don't import metaphors about "RUG levels" or care minute calculations.
- **The "discharge" concept doesn't transfer.** Students don't get discharged from special education; eligibility is *re-evaluated* on a triennial cycle.

### Where it lands
- The multi-disciplinary structure of `/students/[id]` and `/ieps/[id]` — goals grouped by domain.
- `/ieps/[id]/progress-report` — treatment-plan-review template with per-goal status.
- The annual / triennial cycle in [`src/lib/machines/ard-lifecycle.ts`](../../prototypes/iep-case-management/src/lib/machines/ard-lifecycle.ts).
- Future: ARD meeting workflow surface (the family-conference equivalent — flagged as the #4 open backlog item in [navigation.md](../navigation.md)).

---

## Behavioral health (Valant, TherapyNotes, SimplePractice, Headway)

**Elevator.** Outpatient mental-health practice management. Patients seen weekly to monthly; progress measured through structured outcome instruments (PHQ-9, GAD-7, ABLLS-R); treatment plans reviewed periodically.

### Workflows it solves
- Recurring sessions with structured DAP / SOAP / BIRP notes captured against the treatment plan's goals.
- Outcome measurement: the PHQ-9 captured every visit becomes a trend line that drives clinical decision-making.
- Treatment-plan review at a fixed cadence: the clinician reviews each goal's progress, marks it (Achieved / Continuing / Modified / Discontinued), and updates the plan.
- Family / collateral communication when applicable (peds behavioral health especially).

### Patterns to steal
- **Treatment plan with goals + outcome trends charted over time.** Each goal gets a small chart with the outcome measure (rubric score, percent correct, PHQ-9 score) trending; the chart is *the goal*, not a footnote.
- **Structured session note templates (SOAP / DAP / BIRP).** Pre-filled scaffolds with smart-phrase insertion. The case manager fills in the variable parts; the structure is consistent across notes.
- **Periodic treatment-plan review surface.** Goal-by-goal status + narrative. The clinician walks through the list explicitly; the review is a structured event, not "look at the plan."
- **Outcome instrument as a first-class concept.** PHQ-9 isn't a free-text field — it's a structured score with a defined range, a clinical interpretation, and historical comparability. Our equivalent: rubric scores, observation data, mastery levels.

### What doesn't transfer
- **Behavioral health is single-clinician-per-patient** typically. We're explicitly multi-disciplinary. Don't import a UI that assumes one author.
- **Visit-driven workflow.** Behavioral health software is paced by appointments; IEPs are paced by *the school year* + *triggered events* (discipline, mid-year revision). The "next appointment" framing doesn't fit.

### Where it lands
- Primitive: [`VitalsTrendStrip`](../../prototypes/iep-case-management/src/components/primitives/VitalsTrendStrip.tsx) — outcome trends per goal.
- `/ieps/[id]/progress-report` — treatment-plan-review template.
- Per-goal sparklines on `/students/[id]` and `/ieps/[id]`.

---

## ICU patient dashboard (Epic Critical Care, Philips IntelliVue)

**Elevator.** Real-time dashboard for the sickest patients in the hospital. Vitals trends sparkline alongside normal-range overlays; rounds-list ordering; trends as the dominant visual.

### Workflows it solves
- The attending walks rounds and needs to glance at each patient's vitals trend, not just current values. "What's the trend of his hemoglobin over the last 72 hours?"
- Bedside nurses know who's deteriorating and who's stable by reading trends.
- Catching subtle clinical decline — the patient whose individual values are all "normal" but the trend is *trending toward* abnormal.

### Patterns to steal
- **Vitals trend sparklines with normal-range overlay.** Tiny inline chart with the target / normal-range as a horizontal band; the eye reads "above or below band" instantly.
- **Rounds-list ordering.** Patients listed in *clinical-rounds order* — typically by room, with the most-critical patients flagged. Same idea as the track board's acuity-coded list, but more detail per row.
- **Trends-as-first-class.** A single value (today's BP) is less informative than the trend (BP over the last 48 hrs). The dashboard's hero is the trend, not the value.
- **Last-captured timestamp prominently.** "Last reading: 23 min ago" — a value taken hours ago is a different signal than one taken minutes ago.

### What doesn't transfer
- **ICU is real-time, seconds-matter.** Refresh / push notifications / alarm thresholds are essential there; they're overkill for case management.
- **ICU charts depend on continuous data streams.** Our equivalent is rubric scores captured manually weekly. The trend-strip shape transfers; the data density doesn't.

### Where it lands
- Primitive: [`VitalsTrendStrip`](../../prototypes/iep-case-management/src/components/primitives/VitalsTrendStrip.tsx) — per-goal sparkline + target overlay + cadence indicator.
- The capture-cadence color band ("today" green / "30d ago" red) on goal cards.

---

## Care management (Salesforce Health Cloud, Care Logistics, TopBraid)

**Elevator.** Cross-organization care coordination for high-need / complex populations. Risk-stratified panels, social-determinants context, outreach tracking, multi-team coordination.

### Workflows it solves
- Risk stratification: a panel of 5,000 patients stratified into high / medium / low risk, with the high-risk patients getting proactive outreach.
- Tracking outreach attempts across multiple modalities (phone, text, mail, home visit) with explicit attempt counts and outcomes.
- Coordinating across teams (primary care, behavioral health, social work, community health workers) on a shared care plan.
- Capturing social-determinants context (housing, food access, transportation) that affect clinical decisions.

### Patterns to steal
- **Risk stratification as a first-class affordance.** Not "everyone in red," but "we have 12 high-risk students; here they are." Acuity is a *category*, not just a count.
- **Outreach tracking with explicit thresholds.** "Yellow if no contact in 14 days, red if 30+" — the threshold is named, not invented per-surface. We have something like this for goal-data freshness; extend the pattern to family-communication freshness.
- **Stoplight / acuity column.** The same green/yellow/red column the ED track board uses, but with longer thresholds — days/weeks instead of minutes/hours.

### What doesn't transfer
- **Care management is heavily phone-call and home-visit driven.** Our equivalent (parent contact) is more structured — written notices, formal meetings, scheduled events. Don't import the "log a call" centerpiece; it doesn't match how IEP communication actually happens.
- **Social-determinants framing is sensitive and easy to get wrong.** Behavioral, language, or family-circumstance flags must respect dignity (see [CLAUDE.md](../../.claude/CLAUDE.md) "Ethics and language"). Don't borrow the visualization pattern (red badges on patients) without weighing the harm.

### Where it lands
- The acuity column on [`TrackBoardRow`](../../prototypes/iep-case-management/src/components/primitives/TrackBoardRow.tsx) — green/yellow/red with named thresholds.
- The cadence indicator on [`VitalsTrendStrip`](../../prototypes/iep-case-management/src/components/primitives/VitalsTrendStrip.tsx) — overdue > 21 days, warning 7–21, ok ≤ 7.
- Future: outreach-tracking surface for family communication (not yet built).

---

## Pediatric primary care (OneMedical, Brave Care)

**Elevator.** Outpatient care for kids 0–18. Growth charts at every visit, developmental milestones, school-coordination workflows, parent-as-primary-actor with the child as the subject.

### Workflows it solves
- Growth-chart rendering: height + weight + head circumference vs. CDC percentile curves at every visit. The chart is the centerpiece, not a side detail.
- Developmental-milestone screening at fixed ages (ASQ at 2, 4, 6 months, etc.).
- School-coordination: school forms, immunization records, sports physicals — the pediatrician is a frequent author for school audiences.
- Parent portal use: parents are the primary portal user, not the child.

### Patterns to steal
- **Trend-line as the centerpiece of an entity over time.** Growth charts make the longitudinal view dominant; current-value is a single point on the curve. Same shape we want for goal-data: the *trend* is the story.
- **Age-banded milestone screens.** "At 9 months, has your child…" — structured checklist gated by an objective threshold (age). Same shape as MDS-style structured intake at the IEP triennial cycle.
- **School-form authoring inside the EHR.** The clinician fills in a structured school form (immunization, sports physical) without leaving the chart. Our equivalent: case manager authors PWN inside the IEP detail without leaving the student context.
- **Parent-portal-as-primary-portal pattern.** OneMedical's parent view is the *real* portal for peds users; the patient view is a stub until the kid ages in. We have the same shape: family portal is primary, "self_adult_student" is the aged-in variant.

### What doesn't transfer
- **Growth-chart math** (CDC percentile curves) doesn't have an IEP analog. The shape of "value vs. expected-range over time" transfers; the specific calculation doesn't.
- **Peds care is dyadic** (clinician + parent + child). The IEP team is larger. Don't import the small-team mental model.

### Where it lands
- The trend-line emphasis on [`VitalsTrendStrip`](../../prototypes/iep-case-management/src/components/primitives/VitalsTrendStrip.tsx).
- The "parent-as-primary actor" framing of the entire `(family)` route group.
- Future: structured-intake forms for triennial reevaluation (the milestone-screen equivalent).

---

## How these analogs interact in our app

The five products in this file each contribute a specific facet:

| Facet | Primary analog |
|---|---|
| Multi-disciplinary care plan | Long-term care EHR |
| Periodic comprehensive assessment cycle | Long-term care EHR (MDS) |
| Goal-by-goal review template | Long-term care EHR + Behavioral health |
| Outcome trends per goal | Behavioral health + ICU |
| Persistent identity strip | Inpatient EHR (see throughput file) |
| Mobile-first family portal | OneMedical (see throughput file) |
| Risk stratification by acuity | Care management |
| Parent-as-primary-actor | Pediatric primary care |
| Trends-as-first-class | ICU + Pediatric primary care |

When designing a stewardship surface, identify which facets it touches; the analog file tells you what UI to lift for each facet.
