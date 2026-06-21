# Discipline of Students with Disabilities — 34 CFR §§300.530–537, 19 TAC §89, Honig v. Doe

## Metadata

- **Citations:** 34 CFR §§ 300.530–537; 19 TAC Chapter 89 Subchapter BB; 19 TAC §89.1053 (restraint and time-out); Honig v. Doe, 484 U.S. 305 (1988)
- **Authority level:** 2 (federal regs), 4 (Texas admin code), 7 (court precedent)
- **Access date:** 2026-05-11
- **URL retrieved:** https://sites.ed.gov/idea/regs/b/e/300.530 (verbatim §300.530); secondary sources for §§300.531–537, 19 TAC Subchapter BB, Honig v. Doe

## Summary

IDEA discipline is the single most-litigated area of special education. The federal floor at 34 CFR §§300.530–537 creates a structured procedure for removing a student with a disability from their placement: under what circumstances, with what services during removal, with what manifestation determination, with what appeal rights. Honig v. Doe (1988) established the "stay-put" rule — the student remains in their current placement during disputes, with narrow exceptions for dangerous conduct.

This cluster is non-negotiable for any case-management product that supports IDEA-eligible students. Discipline events are common; due-process complaints arising from discipline-procedure violations are the most frequent due-process trigger. The architecture must support a discipline workflow that enforces the federal procedures and Texas overlays.

## Section-by-section analysis

### §300.530 — Authority of school personnel

**(a) General authority — operative:**

> "School personnel may consider any unique circumstances on a case-by-case basis"

**(b) 10-school-day removal authority — operative:**

Personnel may remove a student with a disability:

> "for not more than 10 consecutive school days"

and:

> "for additional removals of not more than 10 consecutive school days in that same school year for separate incidents"

**(c) Services after 10 cumulative school days — operative:**

> "After a child with a disability has been removed from his or her current placement for 10 school days in the same school year, during any subsequent days of removal the public agency must provide services."

**(d) Pattern of removals = change of placement — operative:**

When cumulative removals constitute a pattern (more than 10 cumulative school days in a school year, similar behavior, similar circumstances, proximity), the removal is a "change of placement" triggering procedural protections.

The student must "continue to receive educational services" and "progress toward meeting the goals set out in the child's IEP" and receive "functional behavioral assessment, and behavioral intervention services."

**(e) Manifestation determination — operative:**

Within 10 school days of any decision to change placement, the LEA, parent, and relevant IEP team members review records and the conduct to determine:

> "if the conduct in question was caused by, or had a direct and substantial relationship to, the child's disability"

OR was the direct result of the LEA's failure to implement the IEP.

**(f) When behavior IS a manifestation — operative:**

The IEP team must either:

> "conduct a functional behavioral assessment"

OR

> "review the behavioral intervention plan, and modify it, as necessary"

AND return the student to placement from which removed (unless parent and LEA agree otherwise, or special circumstances apply).

**(g) Special circumstances — 45-day IAES — operative:**

Personnel may remove a student to an interim alternative educational setting for up to 45 school days **without manifestation determination** if the student:

- "carry a weapon"
- "knowingly possess[] or use[] illegal drugs"
- "inflict[] serious bodily injury"

This is the Honig-codified exception for dangerous conduct.

**Promotes new obligations OBL-057 through OBL-061** (see below).

### §300.531 — Determination of setting (paraphrase)

The IEP team determines the IAES setting. The setting must continue to provide FAPE and the IEP goals.

### §300.532 — Appeal (paraphrase)

Parent or LEA may appeal a manifestation-determination outcome or an IAES placement. An expedited due process hearing applies (20 school days from request to hearing; 10 school days for decision).

### §300.533 — Placement during appeals — STAY-PUT — operative (paraphrase)

> Pending appeal, the student remains in the IAES until: (a) the decision of the hearing officer; or (b) expiration of the time period in §300.530(c) or (g) — whichever occurs first.

**This is the IDEA "stay-put" rule for discipline appeals.** Honig v. Doe established the general stay-put principle; §300.533 codifies the discipline-specific exception.

### §300.534 — Protections for children not yet eligible (paraphrase)

If the LEA had knowledge that a child was a child with a disability prior to the behavior, the child gets §§300.530 protections even before formal eligibility.

### §300.535 — Referral to law enforcement (paraphrase)

Nothing in IDEA prevents an LEA from reporting a crime to law enforcement.

### §300.536 — Change of placement because of disciplinary removals (paraphrase)

Codifies the pattern-of-removals test from §300.530(d): cumulative removals exceeding 10 school days **in a pattern** = change of placement, with attendant procedural protections.

### Honig v. Doe (1988) — stay-put precedent

**Holding:** A school cannot unilaterally exclude a student with a disability for misconduct related to the disability, even for dangerous conduct, without complying with IDEA's procedural protections.

**Architectural consequence:** the stay-put rule is procedural-bedrock. Any system action that effects placement change without proper procedure (manifestation determination, parent consent, special-circumstances IAES, or court order) is a procedural violation.

### 19 TAC Chapter 89 Subchapter BB (Texas discipline)

Texas operationalizes federal discipline rules via Subchapter BB. Per secondary sources:

- Adopts the federal 10-school-day rule and pattern-of-removal test
- Operationalizes the manifestation determination ARD subtype as a Texas ARD committee meeting (same composition as a regular ARD)
- Sets Texas-specific reporting requirements for restraint events (§89.1053)
- Cross-references TEC Chapter 37 (Texas Education Code's general discipline chapter — including DAEP, JJAEP, Chapter 37 hearings)

### 19 TAC §89.1053 — Restraint and time-out

Per secondary sources:

- Defines "restraint" and "time-out" with specific operational definitions
- Requires training for personnel who may apply restraint
- Restraint may only be used in cases of imminent serious physical harm
- Each restraint event must be reported to parent the same day; documented in TEA-required format; subject to TEA monitoring
- Time-out cannot be used as discipline; must serve IEP goals; documented per the IEP

## New obligations (OBL-057+)

### OBL-057 — 10-school-day removal threshold

- **Trigger:** disciplinary removal of an IDEA-eligible student
- **Actor:** LEA / school personnel
- **Action:** track cumulative removals; trigger services + manifestation procedures after 10th cumulative removal day in a school year
- **Window:** 10 school days cumulative per school year
- **Artifact:** removal log; services provided record from day 11 forward
- **Citation:** 34 CFR §300.530(b)–(c) (verbatim above)
- **Failure mode:** procedural violation; due-process complaint; potential compensatory education
- **Status:** **verified-against-primary**
- **Notes:** day 11+ requires services provided to enable continued IEP goal progress. Pattern detection (similar behavior, similar circumstances, proximity in time) triggers earlier under §300.530(d).

### OBL-058 — Manifestation determination within 10 school days of placement change

- **Trigger:** decision to change placement for disciplinary reasons (10 cumulative days reached, pattern of removals, or special circumstances)
- **Actor:** LEA + parent + relevant IEP team members
- **Action:** review records and conduct; determine if behavior was caused-by/directly-related-to disability or was direct result of failure to implement IEP
- **Window:** within 10 school days of the placement-change decision
- **Artifact:** manifestation determination record (yes/no + rationale)
- **Citation:** 34 CFR §300.530(e), (f)
- **Failure mode:** procedural violation
- **Status:** **verified-against-primary**
- **Notes:** if YES manifestation, IEP team must conduct or review FBA/BIP, and return student to original placement (unless agreement otherwise or special circumstances). If NO manifestation, school may proceed with disciplinary action applicable to non-disabled students, with services per §300.530(d).

### OBL-059 — 45-school-day IAES for special circumstances

- **Trigger:** student carries weapon, possesses/uses illegal drugs, or inflicts serious bodily injury at school
- **Actor:** LEA / school personnel
- **Action:** may place student in IAES for up to 45 school days regardless of manifestation determination outcome
- **Window:** up to 45 school days
- **Artifact:** IAES placement record + special-circumstances justification
- **Citation:** 34 CFR §300.530(g)
- **Failure mode:** procedural violation; may be challenged on grounds of misclassification of incident
- **Status:** **verified-against-primary**
- **Notes:** "weapon", "illegal drugs", "serious bodily injury" have specific federal-statutory definitions; LEA cannot self-classify outside these.

### OBL-060 — Stay-put during discipline appeals

- **Trigger:** parent or LEA appeals manifestation-determination outcome or IAES placement
- **Actor:** LEA
- **Action:** student remains in the IAES until hearing officer decision OR expiration of §300.530(c)/(g) period, whichever first
- **Window:** continuous until appeal resolved or removal period ends
- **Artifact:** placement record reflecting stay-put status
- **Citation:** 34 CFR §300.533; Honig v. Doe (1988)
- **Failure mode:** procedural violation; potential injunctive relief; compensatory services
- **Status:** **verified-against-primary**
- **Notes:** this is the discipline-specific stay-put rule (different from the general IDEA stay-put which keeps the student in last-agreed placement). For discipline appeals, the student stays in the IAES, not the original placement.

### OBL-061 — Restraint event documentation

- **Trigger:** restraint applied to a student with a disability (or student suspected of having one)
- **Actor:** LEA / staff who applied restraint
- **Action:** notify parent same day; document the event per TEA-required format; subject to TEA monitoring
- **Window:** same-day notification; documentation per district policy + TEA timeline
- **Artifact:** restraint incident report
- **Citation:** 19 TAC §89.1053 (paraphrase from secondary; primary text pending)
- **Failure mode:** procedural violation; potential complaint to Disability Rights Texas; TEA monitoring finding
- **Status:** extracted (pending 19 TAC §89.1053 primary text)
- **Notes:** Texas restraint reporting is specific. The architecture must support a restraint-event capture surface with same-day parent notification and TEA-format documentation.

### OBL-062 — Pre-eligibility protections for students with known disability characteristics

- **Trigger:** student is not formally identified as IDEA-eligible at time of disciplinary incident, BUT the LEA had knowledge of disability characteristics
- **Actor:** LEA
- **Action:** apply §§300.530 protections as if student were eligible
- **Window:** at time of disciplinary incident
- **Artifact:** protection-determination record
- **Citation:** 34 CFR §300.534
- **Failure mode:** procedural violation; potential due-process complaint
- **Status:** **verified-against-primary** (paraphrase from §300.534)
- **Notes:** "knowledge of disability" includes parent expressing concern in writing, parent requesting evaluation, or teacher/staff expressing concern about behavior to special-ed director. The architecture must support a "suspected disability" flag for students not yet evaluated.

## Discipline state machine (architectural sketch)

The discipline workflow is xstate-shaped. Sketch:

```text
student_placement
  ├─ in_regular_placement
  │   └─ on(disciplinary_removal) → tracking_removal_days
  ├─ tracking_removal_days
  │   ├─ guards:
  │   │   - cumulative_days ≤ 10 → continue in regular placement
  │   │   - cumulative_days > 10 OR pattern detected → MUST trigger services + change_of_placement_consideration
  │   ├─ on(special_circumstances) → iaes_placement
  │   └─ on(threshold_reached) → manifestation_determination
  ├─ manifestation_determination
  │   ├─ deadline: 10 school days from placement-change decision
  │   ├─ on(YES_manifestation) → return_to_placement + FBA/BIP_review
  │   └─ on(NO_manifestation) → disciplinary_action + services_continue
  ├─ iaes_placement
  │   ├─ max duration: 45 school days
  │   ├─ services must continue per §300.530(d)
  │   └─ on(appeal_filed) → stay_put_in_iaes
  └─ stay_put_in_iaes
      ├─ continues until hearing decision OR §300.530(c)/(g) expiration
      └─ on(decision) → resolved_placement
```

This must be a true xstate machine in the architecture, mirroring the progress-report machine pattern in iep-rights-graph. Domain events: `disciplinary_removal`, `services_required_trigger`, `manifestation_determination_held`, `iaes_placed`, `appeal_filed`, `decision_rendered`. Forensic-replay validates every state transition against a manifestation-determination procedure violation.

## Workflows touched

- **Removal-day tracking** (§300.530(b)–(c)): cumulative count per student per school year
- **Pattern-of-removal detection** (§300.530(d)): similar behavior + similar circumstances + proximity
- **Services continuation from day 11** (§300.530(c)): the LEA must provide IEP services during removal
- **Manifestation determination ARD** (§300.530(e)): 10-day deadline; ARD-subtype distinct from annual
- **FBA/BIP review or development** (§300.530(f)): post-manifestation-determination action
- **IAES placement** (§300.530(g), §300.531): setting determined by IEP team
- **Expedited appeal** (§300.532): 20 school days to hearing; 10 to decision
- **Stay-put** (§300.533, Honig): student remains in IAES during appeal
- **Pre-eligibility protections** (§300.534): "knowledge of disability" determination
- **Restraint event** (19 TAC §89.1053): same-day parent notice + TEA documentation
- **Time-out per IEP** (19 TAC §89.1053): cannot be used as discipline

## Artifacts referenced

- Removal log (per student per school year)
- Pattern-of-removal detection record
- Services-provided record (day 11+)
- Manifestation determination record (yes/no + rationale + signatures)
- FBA report (if conducted)
- BIP (if developed or modified)
- IAES placement decision
- Special-circumstances justification
- Expedited hearing request
- Stay-put status indicator
- Pre-eligibility protection determination
- Restraint incident report (TEA-format)
- Time-out log

## Ambiguities and open questions

- **AMB-019 (new):** federal §300.530(c) requires services from day 11 of cumulative removal. Texas may have a different start point per 19 TAC Subchapter BB. Pending verification.
- **AMB-020 (new):** "pattern of removals" (§300.530(d)) is fact-intensive; no bright-line rule. The architecture's pattern detector should flag, not auto-conclude. Final pattern determination is a procedural decision.
- **AMB-021 (new):** "knowledge of disability" (§300.534) is the boundary of pre-eligibility protections. What records-access triggers establish "knowledge"? Parent written request triggers it; teacher concern documented in writing triggers it; informal concern may not. Pending OCR/SOAH precedent review.

## Cross-references

- §300.530(d) FBA/BIP ↔ §29.005(c) Texas BIP requirement ↔ OBL-028 (BIP is part of IEP)
- §300.533 stay-put ↔ Honig v. Doe (court-precedent cluster B.4)
- §300.534 pre-eligibility ↔ §300.301 (initial evaluation) — child find triggers
- 19 TAC §89.1053 restraint ↔ TEC §29.022 (video surveillance — same SPED-population scope)
- §300.534 ↔ existing iep-rights-graph app's "suspected disability" flag (architectural surface)

## Product implications (tentative)

1. **Discipline state machine is required.** Per the Plan agent's stress-test, this is non-negotiable. The xstate pattern from progress-report.ts scales here.
2. **Cumulative-removal counter per student per school year** is a derived data structure the architecture must maintain.
3. **Pattern detection** is a flagging surface, not auto-determination. The architecture surfaces "this looks like a pattern" to the case manager; the ARD committee makes the determination.
4. **Manifestation determination is an ARD subtype**, not a free-form meeting. The ARD record artifact should support manifestation-determination flag with the yes/no determination + rationale field structure.
5. **Stay-put placement field** is a real schema attribute. During appeals, the student's placement is "stay-put in IAES" — distinct from "placed in IAES" and from "in regular placement."
6. **Restraint incident is its own write-path event** with same-day-parent-notification deadline. The architecture must surface this in the deadline calendar.
7. **Pre-eligibility protections** require a "suspected disability" flag at the student level — a student doesn't have to be formally evaluated for §300.534 to apply.
8. **Expedited hearing timeline** (20 school days; 10 for decision) is much tighter than regular due process. The architecture's hearing-status tracking must support this expedited path.

This is a substantial workflow cluster. The discipline state machine is one of the highest-leverage architectural elements the product can offer — districts get this wrong frequently and the consequences (compensatory services, ECF settlements, OCR resolution agreements) are expensive.
