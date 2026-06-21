# Synthesis: A.2 Federal Procedural Floor (34 CFR Part 300 Subparts D + E)

## Cluster summary

One large analytical note: [sources/federal-regulations/34-cfr-part-300-subparts-d-e.md](../sources/federal-regulations/34-cfr-part-300-subparts-d-e.md). Sections retrieved with verbatim text via sites.ed.gov/idea/regs/b/ mirror: §§300.300, 300.320, 300.321, 300.322, 300.323, 300.324, 300.503, 300.519, 300.520, 300.613.

**Net obligation state after A.2:**

| State | Count |
| --- | --- |
| `verified-against-primary` total | 22 of 50 (44%) |
| New tuples this cluster | 11 (OBL-043 to OBL-053) |
| `extracted` queued for 19 TAC + remaining federal sections | 28 |

## The federal IEP-content floor — confirmed

**§300.320(a)(1)–(7) is the federal IEP content list.** Seven required blocks:

1. PLAAFP (a)(1) — present levels
2. Measurable annual goals + benchmarks if alt-assessment (a)(2)
3. Progress measurement methods + reporting cadence (a)(3)
4. Special education / related services / supplementary aids / program modifications (a)(4)
5. LRE statement — extent of non-participation with non-disabled peers (a)(5)
6. Assessment accommodations / alternate-assessment justification (a)(6)
7. Service projected start date + frequency + location + duration (a)(7)

Plus (b) transition services at age 16, (c) transfer-of-rights notice one year before majority, (d) construction (no duplication required).

**Texas operationalizes via 19 TAC §89.1055**, adding the 4-component goal structure (timeframe, conditions, behavior, criterion). The federal floor requires "measurable" goals; Texas operationalizes "measurable." The architecture must satisfy both: schema captures the four components; the rendered goal statement is the federal "measurable annual goal."

## The parent-role architecture — three states

The federal regulations establish three distinct "legal parent" states:

1. **Parent** (§300.30) — biological/adoptive parent, foster parent, guardian, person acting in place of parent
2. **Surrogate parent** (§300.519) — assigned by LEA under four trigger conditions (no parent identifiable, parent not locatable, ward of state, unaccompanied homeless youth); subject to selection criteria (not LEA employee, no conflict, knowledge/skills)
3. **Adult student** (§300.520) — at age of majority under state law, rights transfer to the student; agency continues to notify both child and parent

**Architectural consequence:** the system's "parent" entity cannot be modeled as a 1:1 relationship with student. It must be:

```text
student ─(has_legal_parent)→ legal_party
legal_party ::= biological_parent | adoptive_parent | foster_parent | guardian
              | surrogate_parent | self (when adult_student)
```

The existing iep-rights-graph app uses `GUARDIAN_OF` edges; this needs extension to support the role-type qualifier (biological / surrogate / self) for proper enforcement of selection criteria (surrogate cannot be LEA employee, etc.).

## The records-access dual-constraint

**§300.613:** parent records access has two constraints that operate in parallel:

- **45 calendar days maximum** from request
- **Before any meeting** regarding IEP, hearing, etc.

Whichever is sooner controls. The architecture must implement records-access as a workflow with pre-meeting trigger detection — when an ARD is scheduled, the system checks for pending records requests and the response must precede the meeting.

This is distinct from FERPA §99.10 (parent inspection). FERPA gives 45 days; IDEA gives the lesser of 45 days or pre-meeting. **The architecture's records-request workflow defaults to the IDEA rule for IDEA-eligible students.**

## PWN — seven required content fields

**§300.503(b)** lists seven required fields for Prior Written Notice:

1. Description of action proposed/refused
2. Explanation of why
3. Description of evaluation procedures/assessments/records/reports used as basis
4. Statement of parents' procedural safeguards
5. Sources for parents to obtain assistance
6. Description of other options considered + reasons rejected
7. Description of other relevant factors

The PWN generator must enforce all seven. Missing any field is a procedural violation. Trigger events are discrete:

```text
PWN_TRIGGER ::= propose_initiate(identification | evaluation | placement | FAPE)
              | propose_change(identification | evaluation | placement | FAPE)
              | refuse_initiate(identification | evaluation | placement | FAPE)
              | refuse_change(identification | evaluation | placement | FAPE)
```

Each trigger event creates a PWN draft seeded with the proposed change description. The system enforces the 7-field validator before delivery.

## The amendment-without-meeting pathway

**§300.324(a)(4)** permits amendment without convening the full IEP team if both parent and agency agree. The amendment is a written document; the full team must be informed.

Texas operationalizes scope at 19 TAC §89.1050(d) (per Model Form analysis): amendments cannot change eligibility, placement, manifestation determination outcome, or substitute for an annual ARD.

**Architecture:** amendment-without-meeting is a separate workflow from a full ARD. The validator must enforce the scope restrictions. Once the amendment is finalized, the system must distribute the amended IEP to all implementers (§300.323(d)) and inform the full IEP team.

## Special factors consideration — five-item checklist

**§300.324(a)(2)** requires the IEP team to consider five factors at each development/revision:

1. Behavior — for students whose conduct impedes learning (triggers FBA/BIP consideration)
2. LEP language needs — for English Learners
3. Braille instruction — for visually impaired students
4. Communication needs — for deaf or hard-of-hearing students
5. Assistive technology — for all students

**Architecture:** the ARD agenda must include the 5 factors. The ARD record must capture consideration per factor (yes/no/N/A + brief rationale). This is statutory, not advisory.

## Texas-vs-federal — refined diff list

After A.2, the Texas-exceeds-federal list from A.1 is refined:

| Surface | Federal | Texas | Verified? |
| --- | --- | --- | --- |
| FIIE timeline | 60 calendar days (§300.301) | 45 school days (TEC §29.004) | Both ✓ |
| Post-FIE ARD timing | 30 calendar days (§300.323(c)(1)) | 30 calendar days (per TEA TA; verify 19 TAC) | Federal ✓; Texas pending |
| Transition age | 16 (§300.320(b)) | 14 (TEC §29.0111) | Both ✓ |
| Annual ARD | "not less than annually" (§300.324(b)(1)) | every 365 days (per practice; verify 19 TAC) | Federal ✓; Texas pending |
| Parent IEP copy | At no cost (§300.322(f)) | Spanish-mandatory translation (TEC §29.005(d)) | Both ✓ |
| ARD decision-making | implicit consensus | No majority vote + 10-school-day recess (TEC §29.005(b) + 19 TAC §89.1050) | Federal ✓; Texas pending |
| PWN delivery | "reasonable time before" (§300.503(a)) | 5 school days before ARD (per 19 TAC §89.1045) | Federal ✓; Texas pending |
| Records access | 45 days + before meeting (§300.613) | aligned via §89.x (pending) | Federal ✓ |
| Amendment scope | (§300.324(a)(4) — permits but doesn't constrain) | Excludes eligibility/placement/MDR/annual (19 TAC §89.1050(d) approx.) | Federal ✓; Texas pending |
| Consent revocation | written revocation stops services (§300.300(b)(4)) | aligned | Federal ✓ |
| Excusal procedure | (§300.321(e)) | aligned | Federal ✓ |
| Surrogate parent | 4 trigger conditions + criteria (§300.519) | aligned | Federal ✓ |
| Transfer of rights | at age of majority under state law (§300.520) | age 18 (Texas Family Code) | Federal ✓; Texas pending |
| Transfer student | comparable services + record transmittal (§300.323(e)–(g)) | aligned | Federal ✓ |
| Part C → Part B | third-birthday IEP (§300.124 + §300.323(b)) | aligned | Federal pending fetch |
| Medicaid | annual consent (§300.154(d)) | aligned | Federal pending fetch |

## Workflows the federal floor adds beyond A.1

- **Consent workflow** — initial-eval / initial-services / reevaluation / revocation, each a discrete event
- **Excusal workflow** — two cases (curriculum-area-discussed vs not); written-consent + written-input pattern
- **Records access workflow** — request → response within 45 days or before-meeting (whichever sooner) → audit log
- **Surrogate parent workflow** — trigger detection → selection per criteria → role assignment → audit
- **Transfer-student workflow** — same-state vs another-state branches; comparable services pending evaluation/adoption
- **Part C → Part B workflow** — third-birthday IEP-must-be-in-effect deadline (pending §300.124 verification)
- **Special factors consideration workflow** — 5-item checklist at every ARD
- **PWN generation workflow** — trigger event → 7-field draft → delivered before action → record retention

## New ambiguities (A.2)

- **AMB-012:** "reasonable time" for PWN delivery (§300.503(a)) — federal silent; Texas may operationalize at 19 TAC §89.1045 as 5-school-day-equivalent. Pending verification.
- **AMB-013:** records-access timing — "before any meeting" + 45-day rule both apply; the architecture treats these as parallel constraints.
- **AMB-014:** consent revocation effective timing — the regulation says "may not continue to provide"; operationalization (effective date, notice to providers, IEP status) is implementation-specific.
- **AMB-015:** age of majority interaction with Texas — Texas Family Code controls; for adults with intellectual disability, supported-decision-making agreements under Texas Estates Code Ch. 1357 may apply. Cross-references AMB-008.

## Cumulative obligation status (after A.1 + A.2)

`verified-against-primary` count: **22 of 50** (44%). Promoted by source:

- Texas statute (TEC) — 9 promotions, 1 challenge
- Federal regs (34 CFR Part 300) — 13 promotions

`extracted` count: 28. Most queued for 19 TAC §89 verification.

`challenged` count: 1 (OBL-017 reframed).

New tuples added across A.1 + A.2: 21 (OBL-030 through OBL-053).

## What changes for the case-management product

1. **Parent-role architecture must be generalized.** Three states (regular parent, surrogate, adult student) with state-specific criteria. The iep-rights-graph app's `GUARDIAN_OF` edge needs a role-type qualifier.
2. **Records-access workflow is a real surface.** Pre-meeting trigger detection + 45-day timer + audit log. Not an afterthought.
3. **PWN generator must enforce 7 fields.** Trigger-event-driven; not freeform.
4. **Amendment-without-meeting is a distinct workflow.** Scope validator + post-amendment distribution to all implementers + full-team notification.
5. **Special factors consideration is a per-ARD checklist.** ARD agenda + per-factor record.
6. **Consent is three discrete events.** Plus revocation. Each a separate audit trail entry.
7. **Excusal pathway is two-case.** Architecture must distinguish curriculum-discussed vs not.
8. **Transfer workflow is two-path.** Same-state vs another-state with different reconciliation rules.

## What the next clusters should produce

**A.3 (FERPA + ADA II)** — FERPA §99.10 (parent access), §99.32 (disclosure log); ADA Title II 2024 rule (WCAG 2.1 AA, compliance dates).

- Promotes OBL-015 (FERPA audit) with verbatim §99.32 text
- Adds accessibility-floor obligations for the product itself (not the IEP)

**A.4 (Discipline)** — §§300.530–537 (manifestation determination, FBA, BIP, IAES, stay-put), 19 TAC Subchapter BB (Texas discipline), §89.1053 (restraint), Honig v. Doe (1988), Texas SOAH samples.

- Adds the discipline state machine (load-bearing for any product that supports IDEA-eligible students who are disciplined)
- Multiple new tuples expected

**A.5 (Section 504)** — 34 CFR Part 104 + Texas-specific 504 guidance.

- Distinguishes 504-only obligations from IDEA obligations
- Adds 504-specific tuples (annual review, periodic reevaluation, separate accommodations)
