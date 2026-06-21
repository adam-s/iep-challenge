# Phase B Survey: Court Precedent + TEA Interpretation + SPP/APR

This is a consolidated Phase B note covering court precedent (B.4 — the load-bearing part), with briefer surveys of TEA Child Find TA (B.1), Texas SPED Support cluster (B.2), ESC18 spot-check (B.3 — deferred), and SPP/APR indicators (B.5).

## Metadata

- **Sources covered:** U.S. Supreme Court IDEA precedent + 5th Circuit Texas-jurisdiction precedent + TEA published TA + TEA SPED Support resources + ED SPP/APR indicator framework
- **Authority level mix:** 5 (OSEP guidance), 6 (TEA TA), 7 (court precedent)
- **Access date:** 2026-05-11

## B.4 — Court precedent (the load-bearing cluster)

### Rowley — Board of Education v. Rowley, 458 U.S. 176 (1982)

**Holding:** FAPE requires "some educational benefit" — a deferential, low-floor standard. The school must provide procedural compliance with IDEA + an IEP "reasonably calculated to enable the child to receive educational benefits."

**Impact on architecture:** historically, Rowley's low floor meant IEPs could be minimally ambitious. Superseded by Endrew F. (2017). **No current architectural implication beyond the historical anchor.**

### Endrew F. — Endrew F. v. Douglas County School District RE-1, 580 U.S. 386 (2017) — **OPERATIVE FAPE STANDARD**

**Holding:** the FAPE standard is "an IEP reasonably calculated to enable a child to make progress appropriate in light of the child's circumstances." The Court explicitly rejected the lower courts' formulation of "merely more than de minimis."

**Operative language:**

> "When all is said and done, a student offered an educational program providing 'merely more than de minimis' progress from year to year can hardly be said to have been offered an education at all. For children with disabilities, receiving instruction that aims so low would be tantamount to 'sitting idly...awaiting the time when they were old enough to drop out.'"

> "A focus on the particular child is at the core of the IDEA. The instruction offered must be 'specially designed' to meet a child's 'unique needs' through an '[i]ndividualized education program.'"

**Architectural implications (high):**

1. **The IEP Quality and Rigor Rubric** (TEA SPED Support — see B.2 below) is the operational version of Endrew F. for Texas. Goals must be "challenging," not minimal.
2. **The vague-language linter** (case-management spec R7) is an Endrew F. defense — language like "will demonstrate progress" or "will make growth" is exactly the "merely more than de minimis" phrasing Endrew F. rejected.
3. **The architecture must support evidence that the IEP is ambitious in light of the child's circumstances.** Per-goal narrative justification connecting the goal to the student's PLAAFP + the disability's effect on access. The "appropriately ambitious" standard is a defense against future Endrew F. challenges.
4. **Progress monitoring isn't optional.** If a goal is "appropriate" only in light of the child's circumstances, the system must surface when progress is NOT being made so the ARD can adjust. The aimline + trendline pattern (spec C6) is an Endrew F. defense.

**Creates new obligation OBL-068:** IEP goals must be reasonably calculated to enable progress appropriate in light of the child's circumstances. Citation: Endrew F. v. Douglas County, 580 U.S. 386 (2017).

### Honig v. Doe, 484 U.S. 305 (1988) — STAY-PUT

**Holding:** A school cannot unilaterally exclude a student with a disability for misconduct related to the disability, even for dangerous conduct, without complying with IDEA procedural protections. The "stay-put" rule: pending dispute resolution, the student remains in the last-agreed placement.

**Discipline carve-out:** the Court recognized that for genuinely dangerous students, schools may seek injunctive relief from a court — they cannot just unilaterally remove. This carve-out was later codified in IDEA's special-circumstances IAES rule (§300.530(g)) and stay-put-in-IAES (§300.533).

**Architectural implications:** already captured in OBL-060 (stay-put during discipline appeals). Cross-reference confirmed.

### Cedar Rapids v. Garret F., 526 U.S. 66 (1999) — RELATED SERVICES SCOPE

**Holding:** continuous one-on-one nursing during the school day is a "related service" required under IDEA if the student needs it to access education and a physician is not required to provide it. The "physician services" exclusion is narrow.

**Architectural implications (low for case management):** the related-services catalog must support broad service types including continuous skilled nursing. Most case-management systems treat related services as a flat list; the architecture should not artificially limit.

### Forest Grove v. T.A., 557 U.S. 230 (2009) — PRIVATE PLACEMENT REIMBURSEMENT

**Holding:** IDEA permits reimbursement for private school tuition even when the student has not previously received special education and related services from the public school district — if the public school's IEP was inappropriate and the private placement was appropriate.

**Architectural implications (low for case management):** the system should support recording "unilateral private placement by parent" as a state that triggers a reimbursement analysis workflow. Not central to v1.

### Schaffer v. Weast, 546 U.S. 49 (2005) — BURDEN OF PROOF

**Holding:** in a due-process hearing, the burden of proof falls on the party seeking relief.

**Architectural implications (medium):** since either party may seek relief, the system must support comprehensive evidence retention so that the LEA can meet burden when challenging a parent's IEP request, AND the parent can access records to meet burden when challenging the LEA's IEP. The records-access workflow + audit trail are the architectural defense.

### Fry v. Napoleon, 580 U.S. 154 (2017); Perez v. Sturgis, 598 U.S. 142 (2023) — EXHAUSTION

**Holdings:**

- Fry: IDEA exhaustion is not required for ADA/§504 claims that don't seek FAPE relief.
- Perez: IDEA exhaustion is not required for ADA money-damages claims at all.

**Architectural implications (low):** the architecture should support both IDEA due-process records AND ADA/§504 complaint records. The two regimes can run in parallel and the system should not assume IDEA exhaustion is a prerequisite for the other.

### Cypress-Fairbanks ISD v. Michael F., 118 F.3d 245 (5th Cir. 1997) — TEXAS FAPE TEST (partially superseded)

**Holding:** the 5th Circuit's 4-factor test for FAPE in Texas:

1. Is the program individualized on the basis of student assessment and performance?
2. Is the program administered in the LRE?
3. Are services provided in a coordinated, collaborative manner by key stakeholders?
4. Are positive academic and non-academic benefits demonstrated?

**Post-Endrew F. status:** The 5th Circuit confirmed in *E.R. v. Spring Branch ISD* (5th Cir. 2018) that Cypress-Fairbanks's 4-factor test remains useful, but the **standard is now governed by Endrew F.** ("progress appropriate in light of the child's circumstances"). The 4 factors operate as evidence-gathering criteria; Endrew F. is the FAPE standard.

**Architectural implications (medium for Texas tenants):**

The 4-factor test is monitoring-shaped — each factor maps to a system capability:

1. Individualization → IEP must show student-specific PLAAFP + goals
2. LRE → §300.114 + §300.116 placement decision evidence
3. Coordinated stakeholders → §300.323(d) implementer distribution + acknowledgment
4. Positive benefits → progress measurement + trendlines

The existing iep-rights-graph app architecture already supports factors 3 and 4. Factors 1 and 2 are spec-level work.

## B.1 — TEA Child Find and Evaluation TA (brief survey)

**Not retrieved in detail this pass.** The TEA Child Find and Evaluation TA (2020) is a sibling document to the IEP Development TA already analyzed (A.0 cluster). It covers:

- Child find obligations (§300.111 + TEC §29.001)
- FIIE procedural specifics
- REED procedure
- Reevaluation procedure
- Independent Educational Evaluation (IEE) rights
- Eligibility-determination procedure

**Most content is operationalizes federal §300.301–305 + 19 TAC §89.1011 + §89.1085.** Verification of this document is queued for future passes; it adds limited new obligations beyond what A.1 and A.2 already captured.

## B.2 — Texas SPED Support cluster (brief survey)

### Show Me — Data Collection library

Defines the canonical measurement methods used in TX IEPs:

- Trial-by-trial recording
- Frequency recording
- Duration recording
- Interval (whole/partial/momentary) recording
- A-B-C recording
- Task analysis
- Rubric/rating scale
- Curriculum-based measurement (CBM)

**Architectural implication:** this is the source for the case-management spec C3 capture surface. The Show Me library defines the structured form per method — the architecture should implement each method as a typed capture form.

**New obligation OBL-069 (TEA TA-recommended, not legal-required):** measurement methods documented in the IEP should be from the Show Me library to ensure auditability. Status: extracted (TEA recommendation; not statutory).

### IEP Quality and Rigor Rubric

TEA's monitoring tool for ARD-committee-written IEPs. Maps to Endrew F. The rubric scores per-goal on:

- Four-component structure (timeframe, conditions, behavior, criterion)
- TEKS alignment
- Measurability
- Connection to PLAAFP
- Reporting cadence
- "Appropriately ambitious" criterion match

**Architectural implication:** the rubric is the operational TEA expression of OBL-068 (Endrew F.). The vague-language linter (spec R7) should align with the rubric's failure modes.

### Standards-Based IEP Process Training

TEA training module on writing IEPs that link to state academic standards (TEKS). For STAAR Alt-2 students, links to essence statements.

**Architectural implication:** the TEKS-picker + essence-statement linkage (spec R2, R3) implements this. Not new architecturally.

## B.3 — ESC18 Legal Framework spot-check (deferred per access gap)

The ESC18 Legal Framework (fw.escapps.net) provides a regulation-by-regulation index with citation pages mapping each TEA recommendation to its underlying TAC/CFR/TEC source. Per the 19 TAC §89 access gap (Phase A.1.3), the framework's Citation pages were not retrievable via WebFetch in Phase A.

**Phase B.3 was scoped as a 10-Citation-ID spot-check.** Given the access gap, this is deferred. Once primary access is established (via TEA Special Ed Rules compilation PDF, attorney access, or successful Appian portal traversal), a sampling pass should verify TEA-guidance claims against ESC18's primary-text quotes.

## B.5 — SPP/APR Indicators (brief survey)

The State Performance Plan / Annual Performance Report framework drives state monitoring under IDEA §616. Each state files an SPP/APR with the Office of Special Education Programs (OSEP) covering 17 indicators:

1. Graduation rates for SWD
2. Drop-out rates for SWD
3. Statewide assessment participation/proficiency
4. Suspension/expulsion (rate + disproportionality)
5. LRE — preschool
6. LRE — school age
7. Preschool outcomes (3 outcomes)
8. Parent involvement (survey-based)
9. Disproportionate representation in SPED by race/ethnicity
10. Disproportionate representation by disability category
11. Child Find — initial evaluation timeline (the 60-day-or-state-set rule)
12. Early childhood transition (Part C to Part B)
13. Postsecondary transition (secondary transition IEP components)
14. Postsecondary outcomes
15. State complaint resolution timelines
16. Mediation resolution timelines
17. State Systemic Improvement Plan

**Most architecturally relevant indicators:**

- **Indicator 11** — Child Find FIIE timeline compliance. Each district reports compliance rate. The architecture's deadline calculator directly enables Indicator 11 compliance.
- **Indicator 13** — Secondary transition IEP components. Each annual ARD for age-14+ students must include 8 specific components. The architecture must surface these as required fields.
- **Indicator 4** — Suspension/expulsion. The discipline state machine (A.4) supports tracking; the architecture should surface district-level dashboards.

**Indicator 13 specifically requires (per OSEP guidance):**

1. Measurable postsecondary goals
2. Postsecondary goals updated annually
3. Postsecondary goals based on age-appropriate transition assessment
4. Transition services in IEP
5. Courses of study in IEP
6. Annual IEP goals related to transition needs
7. Student invited to ARD when transition discussed
8. If outside agency to provide service, parent consent + agency representation invited

**New obligation OBL-070:** Indicator 13 compliance — IEP for transition-age student must include all 8 specific components.

## Updated obligations from Phase B

| OBL-ID | Title | Source |
| --- | --- | --- |
| OBL-068 | IEP goals reasonably calculated to enable progress appropriate in light of the child's circumstances | **verified-against-primary** (Endrew F. v. Douglas County, 580 U.S. 386 (2017)) |
| OBL-069 | Measurement methods from Show Me library (TEA-recommended) | extracted (TEA TA; not statutory) |
| OBL-070 | Indicator 13 — 8-component transition IEP | **verified-against-primary** (OSEP SPP/APR Indicator 13 measurement instructions) |

## Synthesis impact on architecture

**Endrew F. is the bottom line.** The case-management product is not just enforcing procedural compliance — it must support substantive defensibility of every IEP under the "appropriately ambitious in light of circumstances" standard. This means:

1. **PLAAFP narrative quality matters.** The architecture should support PLAAFP authoring that captures student-specific circumstances.
2. **Goal-circumstance linkage is a first-class field.** A goal must connect to the PLAAFP's identified needs.
3. **Progress monitoring with aimlines is an Endrew F. defense.** Per-goal trendline-vs-aimline visualization is not just useful UX — it's evidence of appropriately ambitious goal-setting.
4. **Vague-language linter is a defense.** Catching "will demonstrate progress" or "will make growth" prevents writing goals that fail the Endrew F. standard.
5. **Records of progress over time are required for due-process defense.** Schaffer v. Weast places burden on the party seeking relief — the LEA must have evidence the IEP was implemented and progress was measured.
6. **Indicator 13 compliance is mechanical.** The architecture can make Indicator 13 violations impossible by structurally requiring the 8 components for transition-age IEPs.
