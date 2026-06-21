# A Minimal, Universal Data Model for Logging IEP Assessment Interactions in K–5

Synthesis of free, federally-grounded sources for a 2–5 tap mobile capture app

## TL;DR

- **The minimum legally-defensible record across all teacher types (gen ed, SpEd, SLP, OT, PT) is a 7-field "service log" derived from CMS/ED's Medicaid SBS crosswalk plus IDEA §300.320(a)(3): student, date, provider, location, service/goal linkage, nature/units of service, and an objective performance value.** Anything less risks Medicaid clawback and weakens due-process defensibility; anything more should be optional/expandable.
- **The single universal "interaction" schema that fits every assessment type the user listed (CBM, FBA/ABC, CICO, COS/AEPS, NTACT/TAGG, ASHA, QIAT/SETT, NCII DBI, IRIS) reduces to six taps: pick student → pick goal → pick prompt level → pick result type → enter score → save.** All other fields (setting, group size, ABC notes, attachments) should be optional drawers, not required taps.
- **Use a 5-level prompt taxonomy (Independent / Verbal / Gestural / Model / Physical) and a polymorphic "result" field that accepts +/−, trials-correct/total, percentage, frequency count, duration, or 0–2/0–3 rubric.** This combination is the lowest common denominator that appears in NCII, Texas SPED Support, IRIS Center, PBIS Missouri, ASHA, and APTA guidance.

---

## Key Findings

### 1. The three levels of documentation rigor are real and tiered by *consequence*, not by federal regulation

IDEA itself is not prescriptive about the format or volume of progress data — §300.320(a)(3) only requires (i) a description of *how* progress will be measured and (ii) *when* periodic reports will be sent to parents. OSEP and the U.S. Department of Education have repeatedly reiterated that "State educational agencies and their local educational agencies have discretion to determine the specific content of the periodic progress reports." Rigor levels therefore emerge from the *downstream use* of the data, not from a single statute.

- **Lightweight (formative day-to-day):** Sufficient for parent communication and instructional decision-making *if* it is objective and measurable. The IRIS Center IEP01 module is explicit that subjective teacher observation alone is **not** legitimate (citing the Rhinebeck Central School District 2003 hearing). Required minimum: date, goal, an objective numeric value (percentage, frequency, rate, duration, or trials), and the person collecting. Texas SPED Support's trial-by-trial, frequency, duration, and interval recording sheets all converge on these same four elements.
- **Moderate (progress-monitoring / DBI / Tier 2–3):** Triggered when (a) a student is on a Tier 2/3 plan, (b) the team is in a DBI cycle, or (c) lack of progress is suspected. Adds: setting/context, prompt level, baseline comparison, and graphed trend. NCII's Student Intervention Implementation Log and Student Level Plan Fidelity Checklist add intervention dosage (frequency × duration × group size) and adherence. PBIS CICO Daily Progress Reports add a 0–2 or 0–3 rating per period × per expectation.
- **High (due-process / re-evaluation / Medicaid-billable):** Triggered by Medicaid claiming, FBA/BIP, manifestation determination, re-evaluation, or potential litigation. CMS's *Medicaid SBS Federal Documentation Requirements for LEAs* (the IEP-to-claim crosswalk, p. 88 of the 2023 Comprehensive Guide) requires, *for every claim*: date of service, name of recipient, Medicaid ID, provider agency and named provider, nature/extent/units of service, and place of service — plus, in audit trails, signed/dated clinical notes, prescriptions/referrals, and provider qualifications. ASHA's Documentation in Schools portal and APTA's Defensible Documentation guidelines add: skilled-service rationale, response to intervention, and signature/credentials. Hearing officers (e.g., Escambia County 2004) have specifically faulted IEPs that lacked "dates of mastery of benchmarks."

The practical implication: **a single capture event should always satisfy Lightweight by default, and let the user "promote" the same record to Moderate or High by opening optional drawers.**

### 2. Common data patterns across the listed assessment families

Reading through each free source, the same nine semantic slots appear in 80–100% of forms, regardless of discipline:

| Slot | Appears in |
|---|---|
| Student identifier | All (universal) |
| Date/time of interaction | All |
| Provider/observer | All; required for Medicaid + APTA/ASHA |
| Goal or skill being measured | All (TX SPED, NCII, IRIS, ASHA, QIAT, NTACT) |
| Setting / activity / routine | TX SPED data sheets, ABC, CICO (period-based), QIAT-SETT "Environment", ECTA COS (everyday routines), NCII fidelity log |
| Level of support / prompt level | TX SPED "level of independence," PBIS prompt-response record, OT/PT min/mod/max, ASHA cueing, AAC prompt hierarchy, AEPS-3 scoring |
| Performance value | All (varies in unit — see §5) |
| Trial count / opportunity count | Trial-by-trial, CBM probes, ABC frequency, CICO points possible vs. earned |
| Notes / context | All — but always *secondary* to numeric data |

ABC behavior data adds two slots (antecedent + consequence) but only when behavior is the target. SETT/QIAT adds Student/Environment/Tasks/Tools framing for AT decisions but reduces back to "skill + setting + tool used + result" at the interaction level. ECTA/AEPS-3 child outcomes use a 7-point COS rating that is essentially a special case of "rubric level."

### 3. The minimum viable field set

Cross-referencing IDEA §300.320, the CMS SBS crosswalk, and OSEP's 2017 letter to Pugh, the *minimum* that simultaneously satisfies federal IDEA, typical state IEP progress reporting, *and* Medicaid defensibility is:

1. **Student** (name + ID) — pre-populated from caseload.
2. **Date of service** — auto-captured (timestamp).
3. **Provider** — auto-captured (logged-in user; their credential pulled from profile).
4. **Goal/objective linkage** — pre-populated from the IEP; the user picks one or more.
5. **Place of service** — pre-populated from schedule (classroom, therapy room, gen-ed math, playground); user can override.
6. **Nature/extent/units of service** — duration in minutes (auto-captured from session timer or user-entered) + service type (auto from goal).
7. **Objective performance value** — see §5.

**Pre-populated vs. captured-at-interaction:** Slots 1, 3, 4, 5, and 6 (service type) should be pre-populated from caseload/IEP/schedule integration. Slots 2 (date) and 6 (duration) should be auto-captured. Only **goal selection, prompt level, and the performance value** should be required taps. This is what enables a 2–5 tap workflow without sacrificing legal defensibility.

### 4. Prompt-level taxonomy: a 5-level standard is the lowest common denominator

The most pervasive free-resource taxonomy across special education, ABA, AAC, OT, and PT is the **least-to-most hierarchy**:

1. **Independent** (no prompt, within latency)
2. **Verbal** (indirect or direct verbal cue)
3. **Gestural** (point, look, indicate)
4. **Model** (visual demonstration; some sources list "Visual" separately)
5. **Physical** — split into **Partial Physical** and **Full Physical** (hand-over-hand)

This 5-level structure (sometimes 4 when verbal is collapsed, sometimes 7 when visual and indirect/direct verbal split) is documented in: VCU Autism Center, University of Nevada Reno NDSIP (the most detailed free public-university breakdown), Center on Transition Innovations at VCU, and is consistent with what NCII and Texas SPED Support's "level of independence" forms expect. **For a universal app, a 5-button prompt-level picker (I / V / G / M / P) is the right choice; offer Partial vs. Full as a secondary tap only when P is selected.** OT/PT's "min / mod / max assist" maps cleanly onto Verbal / Model / Partial-Full Physical, so a single taxonomy can serve all disciplines.

### 5. Response accuracy: the universal answer is a polymorphic "result" with six built-in modes

No single accuracy unit is universal; trying to force one is a primary reason existing data tools fail. From the sources reviewed, the six recurring modes are:

| Mode | Where it dominates |
|---|---|
| **+ / −** (correct/incorrect, single trial) | Trial-by-trial sheets (TX SPED), discrete-trial ABA, IRIS DBI |
| **x of y trials → percentage** | TX SPED trial-by-trial, IEP goal mastery criteria (the Brookes example), SLP/OT |
| **Frequency count** (events in interval) | TX SPED frequency recording, ABC, behavior goals |
| **Duration** (seconds/minutes engaged) | TX SPED duration recording, on-task goals, OT endurance |
| **Rate** (count per minute) | CBM (NCII tools chart), oral reading fluency, math facts |
| **Rubric / Likert level** | CICO 0–2 or 0–3, AEPS-3, COS 7-point, SRSS-IE 0–3, QIAT matrix, OT min/mod/max |

The closest thing to "most universal" is **percentage from trials** because it can be derived from +/− tallies and is the way most IEP goals are written ("80% accuracy across 3 of 5 trials"). However, a defensible app must accept all six because forcing rubric-driven CICO into trials, or forcing CBM rate into a percentage, breaks the goal-to-data linkage that IDEA actually requires. **Make "result type" a property of the goal (set once at IEP entry) so the user never picks it at the moment of capture — they just enter the value the goal dictates.**

### 6. Recommended universal interaction-log schema

This is the synthesized minimum schema. Bold = always captured; italic = pre-populated/auto; plain = optional drawer.

```text
Interaction {
  id                  (auto)
  studentId           (auto from caseload pick — TAP 1)
  providerId          (auto from auth)
  providerCredential  (auto from profile; needed for Medicaid)
  timestamp           (auto)
  durationMinutes     (auto from session timer; user can edit — covers "units of service")
  goalId              (TAP 2; pre-populated list from IEP)
  goalDomain          (auto from goal: academic | behavior | comm | motor | SEL | adaptive | transition)
  measurementType     (auto from goal: trial | percent | freq | duration | rate | rubric)
  setting             (auto from schedule; editable)
  groupSize           (auto from schedule; editable — required for Medicaid group vs. individual)
  promptLevel         (TAP 3: I | V | G | M | P; default = last-used or "I")
  result.value        (TAP 4: numeric or rubric value matching measurementType)
  result.trialsTotal  (auto — only when measurementType = trial/percent)
  status              (auto-derived: progressing | mastered | regressing — from trend vs. criterion)
  // optional drawers (HIGH-rigor expansion)
  abc { antecedent, consequence }     (only when goalDomain = behavior)
  toolUsed                            (AAC/AT device, for QIAT/SETT cases)
  skilledServiceNote                  (free text; needed for Medicaid + ASHA/APTA)
  attachments                         (photo/audio/work sample)
  signature                           (auto-applied at save; required for Medicaid claim)
}
```

**Tap budget:** Student → Goal → Prompt → Result → Save = **4 required taps**, with a fifth tap if the user opens the optional notes drawer. This satisfies the 2–5 tap goal. The Medicaid-required fields (date, recipient, provider, place, units, service) are all present but auto-populated — they never cost the user a tap.

---

## Details

### How each listed source maps to the schema

- **NCII (intensiveintervention.org)** — academic progress monitoring tools chart and Student Progress Monitoring Tool for Data Collection and Graphing expect: date, score, goal line, trend line. Maps to `timestamp + result.value + goalId`. The DBI Implementation Rubric and Student Level Plan Fidelity Checklist add fidelity and adaptation tracking — these belong in a separate "intervention session" record, not the per-interaction log; expose as a weekly check-in screen.
- **PBIS / PBIS Missouri / Vermont PBIS** — the Tier 3 FBA/SSP toolkit standardizes on ABC recording, FACTS interview, scatterplot, and a Daily Progress Report rated 0–2. ABC slots in as the optional behavior drawer; CICO uses `groupSize=1`, `measurementType=rubric`, `setting=period`.
- **Panorama / TN DOE CICO** — daily progress report fields (student, date, expectations × periods, points earned vs. possible, daily goal met Y/N) all reduce to multiple Interaction records with `measurementType=rubric` plus a daily roll-up.
- **ECTA Center / AEPS-3 crosswalk** — the COS process uses a 7-point age-anchored rating across three child outcomes (social-emotional; knowledge & skills; appropriate behaviors). This is `measurementType=rubric` with seven steps, applied at entry/exit only — not per session.
- **NTACT:C / Zarrow TAGG** — transition assessments are typically administered 1–4× per year and produce a profile, not a per-session datum. Treat as a separate "assessment instrument" entity that can attach as a baseline source to a goal; the Interaction schema is for ongoing monitoring of the goals it generates.
- **ASHA Documentation in Schools** — explicitly aligned with IDEA's progress reporting and Medicaid documentation. The portal cites the example "Student was able to complete cloze sentences with 70% accuracy with minimal cues" — which decomposes into `result.value=70 (percent)`, `promptLevel=V (minimal verbal)`, `goalId=cloze`. This is the exact intent of the schema.
- **QIAT / SETT** — QIAT Indicator 5 (Evaluation of Effectiveness of AT) requires data on student achievement related to IEP goals while using AT, plus environment/task context. Captured by the optional `toolUsed` field and `setting`.
- **APTA pediatric / school-based PT** — APTA's *Defensible Documentation* requires per-session: interventions provided with duration/intensity, patient response, communication with other providers, plan for next visit, signature. The schema covers these; "plan for next visit" is a session-end note (optional drawer) rather than a required tap.
- **IRIS Center IEP01 Page 9** — the canonical guidance: progress monitoring data must be (a) objective and numeric, (b) collected on a consistent schedule, (c) at a known setting, (d) by a trained data collector, and (e) compared to the goal's performance criterion. The schema's auto-populated fields directly mirror these five Do's.
- **Texas SPED Support data collection library** — provides templates for trial-by-trial, frequency, duration, interval, ABC, and task analysis. Each is a configuration of `measurementType` + (for behavior) the ABC drawer. The same app screen can serve all six.
- **CASEL** — the assessment work CASEL publishes is largely *adult/program* implementation rubrics, not per-student session data. For SEL student-level capture, CASEL points to the Compendium of Preschool Through Elementary School SEL Measures and to embedded rubric-based observations — again a `rubric` measurement type.

### Federal/Medicaid compliance specifics worth wiring in

From the CMS *Medicaid SBS Federal Documentation Requirements for LEAs* (2023):

- Date of service, name of recipient, Medicaid ID, provider agency + named provider, nature/extent/units of service, place of service — these are the **six minimum required fields** for every direct medical service claim.
- IEP-required content per IDEA §300.320(a)(7): anticipated frequency, location, and duration. The IEP supplies frequency/location/duration as a *plan*; the Interaction record supplies *actual* date, location, and duration — so the app should compute "delivered vs. planned" automatically.
- 42 C.F.R. § 433.32 / 45 C.F.R. § 75.302 require records be retained for at least three years from the final expenditure report. The app must export auditable, signed PDFs/CSVs.
- IDEA 34 C.F.R. § 300.154(d)(2)(iv) and § 300.622(a) require parental consent for PII disclosure to the State Medicaid Agency before billing; the app should track and surface a per-student consent flag.

### What does NOT belong in the per-interaction log

- **PLAAFP / baseline narrative.** This is part of IEP development, not session capture; pull *from* the IEP, do not author at the session level.
- **Annual goal text.** Should be authored once and referenced; the user picks an existing goal.
- **Fidelity rubrics (NCII).** These are weekly/monthly self-assessments by the interventionist — separate workflow.
- **Norm-referenced standardized tests** (Woodcock-Johnson, WIAT, etc.). Georgia DOE explicitly notes these are *not* appropriate for progress monitoring and should be treated as eligibility/triennial-level evidence, attached to the IEP record, not the daily log.

---

## Recommendations

### Stage 1 — Ship the 4-tap "Lightweight" capture (MVP)

Build the schema above with only these required fields visible: Student, Goal, Prompt Level, Result Value. Pre-populate everything else from the user's caseload, schedule, and IEP. Default `promptLevel` to "Independent" (most common). Default `measurementType` to whatever the chosen goal specifies — never ask the user to pick a unit at the moment of capture.

**Threshold to advance to Stage 2:** When >70% of pilot users report completing logs in <30 seconds AND >90% of logs pass an internal "IDEA §300.320 sufficiency check" (objective value + dated + provider + goal-linked).

### Stage 2 — Add optional "Moderate" drawers

Behind a single "+ details" tap, expose: ABC fields (auto-shown when goal domain = behavior), tool/AAC used, group size override, setting override, and a 1-line skilled-service note. Add an automatic trend-line and four-point method indicator (per IRIS DBI guidance) on the goal detail screen.

**Threshold to advance to Stage 3:** When district admins request Medicaid export OR when the product is sold into a Medicaid-billing district.

### Stage 3 — Add "High-rigor" Medicaid/due-process layer

Add: provider credential at sign-in, parental-consent flag per student, signed-PDF export with date/time/credential stamps, automatic flagging of group vs. individual mismatches against IEP service grid, and 3-year audit-log retention with immutable records. Surface a "Medicaid claim ready" indicator on each log when all six CMS fields are present and the parental consent flag is true.

### Cross-stage UX rules grounded in the sources

- **Never let the user enter a free-text prompt level** — forces inconsistent data and makes graphing impossible. Use the 5-button I/V/G/M/P picker with a "?" modal that shows examples (NDSIP-style: "spoon and food in front of child, no cue" = Independent).
- **Tie result-unit to goal, not to user choice.** This is the single biggest defect of teacher data apps: they ask the user to pick "%" vs. "frequency" at every entry. If the goal text is "80% accuracy on 4 of 5 trials," the app should only show a "trials correct" stepper and compute the percentage automatically.
- **Always show the IEP goal's performance criterion next to the input** — IRIS explicitly cites this as a defensibility requirement.
- **Surface the provider credential and date stamp in the log preview** — ASHA and APTA both call this out as the difference between a "note" and a defensible record.
- **Make the parent-progress-report export a one-button action** that aggregates all logs for a goal in the reporting period and produces narrative + graph; this is the second federal requirement of §300.320(a)(3) and is the place where most district systems fail.

### Benchmarks that would change these recommendations

- If your customer base skews toward **non-Medicaid-billing districts**, you can defer Stage 3 entirely.
- If your users are **predominantly preschool/EI (Part C/619)**, replace the percentage-default with the COS 7-point rubric and add IFSP routine-based logging — ECTA's COS Note Taker is the model to clone.
- If you target **secondary/transition (post-K–5)**, attach NTACT:C/TAGG output as baseline to goals; the per-interaction schema does not change.
- If a **state-specific Medicaid manual** (e.g., MassHealth's SBMP) requires additional fields like CPT/HCPCS codes, add them as state-conditional in the schema; CMS does not require procedure codes federally, but most states do.

---

## Texas SPED Support — implementation coverage and adjacent artifacts

State-specific addendum tying the universal schema above to Texas's published library, and inventorying what the `prototypes/iep-assessment` capture surface ships today vs. what TEA actually publishes. Captured 2026-05 from <https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection> and the broader resource library.

### What the app currently surfaces

Five form tiles in the Texas-form picker, mapped to seven internal `MeasurementType` values:

| Picker tile | Covers `measurementType` |
|---|---|
| Trial-by-Trial Recording | `trial`, `percent` |
| Frequency Recording | `frequency`, `rate` |
| Duration Recording | `duration` |
| Interval Recording (MTS / WI / PI) | `interval` |
| Sample Grading Rubric / Task Analysis | `rubric` |

A-B-C is implemented as a behavior-domain drawer attached to the in-progress interaction, *not* as a peer form on the picker.

### TEA's actual "Show Me — Data Collection" inventory (formal forms)

1. **Trial by Trial Recording** ✓ shipped
2. **Frequency Recording** ✓ shipped
3. **Duration Recording** ✓ shipped
4. **Interval Recording** ✓ shipped
5. **A-B-C Recording** — published in the same Show Me collection as the four above; *not* surfaced as a picker peer in the current app
6. **Task Analysis Form** — distinct TEA artifact ("breaks down steps of an activity and indicates support required for each step"); currently *conflated* with #7
7. **Sample Grading Rubric for Students with Complex Access Needs** — distinct TEA artifact; currently conflated with #6

Net coverage: **5 / 7 forms** (the conflated tile counts as one), and the in-source comment claiming "Texas publishes FIVE forms" (`info-panel.tsx`) is incorrect once #5–#7 are counted.

### Other TEA-published assessment / tracking artifacts worth considering

Triaged by how directly they fit the per-interaction capture model.

#### Tier 1 — direct Capture-column adjacencies

- **Daily Intervention Dosage Log** (MTSS & Progress Monitoring) — minutes/frequency of an intervention session. Cousin to Frequency Recording but with distinct columns (planned vs. delivered minutes, doses). Plausible new measurement type.
- **Sample Fidelity Checklist** (e.g., for Comprehension; MTSS) — "was the intervention delivered as designed?" Per-session tick-list. Fits as a measurement type *or* as a metadata flag attachable to any interaction.

#### Tier 2 — adjacent surfaces (Reference panel or sibling page, not Capture)

- **TEKS Behavior Alignment Tool** — goal-writing aid; bridges into how the goal itself is constructed.
- **Specially Designed Instruction (SDI) Field User Guides** (K-5 ELAR, K-5 Math, Secondary Math) — implementation playbooks with embedded measurement guidance.

#### Tier 3 — IEP lifecycle / ARD-team facing (different scope)

- **REED Process** — Review of Existing Evaluation Data (periodic re-evaluation cycle).
- **ARD Committee Guide** — meeting facilitation.
- **Reevaluation: From REED to Evaluation** — re-eval transition protocols.

#### State-mandated artifacts typically published outside SPED Support proper

Core to IEP workflow but usually housed elsewhere (state forms, district-published instruments).

- **PLAAFP statement** — Present Levels of Academic Achievement and Functional Performance; mandatory in every IEP. The interaction log is exactly what feeds the next PLAAFP.
- **FBA** — Functional Behavior Assessment; multi-session data-collection workflow for which A-B-C Recording is one input.
- **BIP** — Behavior Intervention Plan; implementation + monitoring tracking.
- **Transition Assessment** — required at age 14+ in Texas; instruments are typically district-published.

#### Out of scope for a tracking app

- ARD 101, "From REED to Evaluation" narrative video, Educator Guide, Campus Administrator Guide — narrative resources, not capture surfaces.
- Recasting; Sticky Notes / Pocket Transfer / Masking Tape / Labels — informal modalities, not formal forms.
- TIER Progress Monitoring Tool, Mathematics Progress Monitoring Measures — different genre (whole-class progress monitoring instruments).
- Approved Core/Intervention Materials lists — catalog references.
- Sample Data Collection Tool for Students with Complex Access Needs — distinct artifact, niche.

### Implementation triage

Ordered by ROI for the current capture surface:

1. **Split Task Analysis from Sample Grading Rubric** — small change (definitions + picker tile + alias map). Texas's Task Analysis form already underpins the prompt-level Support Code, so it deserves to be a peer, not a roommate.
2. **Promote A-B-C Recording to a peer measurement type** — larger; touches the reducer, the result schema, and the inspector preview, and reframes ABC from a behavior-only drawer into a first-class capture mode. Worth doing because TEA publishes ABC alongside the other four "Show Me" forms.
3. **Fix the "Texas publishes FIVE forms" comment** wherever it appears (`info-panel.tsx` lead text and adjacent code comments) — cheapest, ride along with #1.
4. **Fidelity Checklist** — defer until a real teacher use case lands; semantically clean but adds a second axis (was-it-delivered vs. how-did-the-student-do).
5. **Daily Intervention Dosage Log** — defer; "row" semantics are session-level, not opportunity-level, and would force a second Capture mode rather than a new tile.

Tier 2 / Tier 3 / state-mandated artifacts are out of scope for the per-interaction capture surface but belong in any future expansion toward goal-writing, FBA/BIP workflow, or ARD support.

---

## Caveats

- IDEA §300.320 itself is sparse on documentation specifics; most "rigor" is built from OSEP guidance, due-process hearing decisions (e.g., Rhinebeck, Escambia County), and Endrew F. v. Douglas County's "appropriately ambitious" standard — these are *interpretive* sources, and state requirements vary materially. The schema above is sufficient for IDEA compliance; **state Medicaid manuals and state IEP forms remain the binding floor** and must be consulted per jurisdiction (ASHA, APTA, and CMS all explicitly defer to state).
- The 5-level prompt hierarchy (I/V/G/M/P) is the modal pattern across free public sources, but it is not codified in IDEA or any single federal regulation. Some teams use 4 levels, some 7. The choice here is an opinionated standardization for app consistency, not a legal requirement.
- "Trial-by-trial → percentage" being treated as the most universal accuracy mode is a design opinion based on its prevalence in IEP goal language, *not* a legal mandate. CBM (rate) and behavior (frequency/duration) goals will and must use other modes; the schema accommodates this via the polymorphic `measurementType`.
- Several sources reviewed (Panorama CICO, PBIS Rewards, TPT templates) are commercial products that influence what teachers expect from a UI, but their documentation patterns track the underlying free PBIS/PBIS Missouri and CICO research literature; the recommendations above are grounded in the free sources, not the commercial ones.
- No federal regulation prescribes an exact "minimum tap count" — the 2–5 tap target is a UX goal, not a compliance threshold. The compliance threshold is "objective, dated, provider-attributed, goal-linked, with units of service" — and that is fully achievable in 4 taps with appropriate pre-population.
- The CMS comprehensive school-based services guide gives states until **July 1, 2026** to come into compliance with current federal SBS standards; some state manuals are mid-revision. Build flexibility for state-conditional fields rather than hard-coding a single state's requirements.
- For students under 3 (Part C IFSPs) and for transition-age students, the schema still holds but the surrounding plan (IFSP vs. IEP) and outcome framework (COS for EI, postsecondary goals for transition) differ — treat these as configurable modules over the same Interaction core, not as separate apps.
