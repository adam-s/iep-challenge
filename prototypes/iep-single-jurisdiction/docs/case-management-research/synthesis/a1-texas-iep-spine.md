# Synthesis: A.1 Texas IEP Spine (TEA Model Form + TEC + 19 TAC §89)

## Cluster summary

Three sources analyzed:

- [Texas Model IEP Form (Nov 2022) + Guidance](../sources/tea-artifacts/tea-model-iep-form.md) — TEA-curated compliance vehicle, 26 sections
- [Tex. Ed. Code Ch. 29 (+ §28.0211, §30.002)](../sources/texas-statute/tec-ch29.md) — Texas statute; nine sections retrieved with verbatim primary text
- [19 TAC Ch. 89 Subchapter AA](../sources/texas-admin-code/19tac-ch89-subchapter-aa.md) — Texas administrative code; **primary text not retrievable in this pass**; structural note with verification queue

**Net obligation state after A.1:**

| State | Count |
| --- | --- |
| `verified-against-primary` | 9 (OBL-001, 003, 010, 013, 021, 026, 028, 030, 032) |
| `challenged` | 1 (OBL-017 — Model Form is permissive, not the floor) |
| `extracted` (queued for 19 TAC + federal verification) | 29 |
| New tuples added this cluster | 10 (OBL-030–039; OBL-040–042 candidates pending 19 TAC text) |

## The Texas IEP-content floor — corrected

**Reframed finding from this cluster (replaces the earlier "Model Form sets the §29.0051 floor" framing):**

- **Statutory floor:** TEC §29.005(b) + 34 CFR §300.320 (inherited via state-plan submission)
- **Administrative-code floor:** 19 TAC §89.1055 + §89.1075 (operationalizes statute)
- **TEA-curated compliance vehicle:** Model IEP Form (permissive — TEC §29.0051(c) says districts "may use" it)

This three-layer floor is what the data model anchors to. The Model Form is one valid presentation of those fields, not the schema itself.

**Architecture implication (tentative):** schema fields should be tagged with their authority layer. A field's required/optional status depends on the layer:

- `required_by_statute` — TEC §29.005(b) content elements; cannot be omitted under any Texas-compliant form
- `required_by_admin_rule` — 19 TAC §89.1055 / §89.1075 content elements; cannot be omitted under any Texas-compliant form
- `required_by_federal_floor` — 34 CFR §300.320 elements not duplicated by Texas
- `texa_specific_extension` — Texas obligations beyond federal floor (e.g., Spanish-translation, age-14 transition, 10-school-day recess)
- `model_form_present` — present on the TEA Model Form (informative; can be used to align UI with the form when chosen as the presentation)
- `outside_floor` — TEA recommendation not codified

## Timeline mechanics — the operative algebra

This is the load-bearing synthesis of A.1 for the deadline-calendar surface (case-management spec C2).

### The "school day" unit

**Statutory definition (TEC §29.004(a-2), verbatim):**

> "'school day' does not include a day that falls after the last instructional day of the spring school term and before the first instructional day of the subsequent fall school term."

**Operative rules:**

- A "school day" excludes weekends, district holidays, and summer break.
- Each district sets its own instructional calendar. The deadline calculator must operate on **per-district instructional-calendar inputs**, not a fixed weekday count.
- Texas defines "school day" narrower than the federal 34 CFR §300.11 definition — Texas excludes summer entirely, federal does not. The architecture must default to Texas semantics for Texas tenants.

### The timelines

| Window | Triggered by | Length | Unit | Citation |
| --- | --- | --- | --- | --- |
| FIIE timeline (regular) | parent consent received | 45 | school days | TEC §29.004(a)(1) |
| FIIE absence extension | absences beyond 3 days during FIIE window | +1 per absence-day | school days | TEC §29.004(a)(1) |
| FIIE summer rollover trigger | consent received 35–45 school days before final instructional day | — | school days | TEC §29.004(a-1) |
| FIIE summer rollover result | FIE report by June 30; ARD by 15th school day of next fall | — | mixed | TEC §29.004(a-1) |
| Post-FIE ARD | FIE report finalized | 30 | calendar days | 19 TAC §89.1011 (pending primary verification) |
| 5-school-day ARD notice | ARD scheduled | 5 | school days | 19 TAC §89.1045 (pending) |
| 10-school-day ARD recess | ARD cannot reach agreement | 10 | school days | 19 TAC §89.1050 (pending) |
| Annual ARD | prior IEP effective date | 365 | calendar days | 34 CFR §300.324(b)(1) + 19 TAC (pending) |
| Triennial reevaluation | prior FIE date | 3 | years | 34 CFR §300.303(b)(2) + 19 TAC §89.1085 (pending) |

**Mixed units are the trap.** OBL-001 (FIIE) is school days; OBL-002 (post-FIE ARD) is calendar days; OBL-004 (annual ARD) is calendar days; OBL-007 (notice) is school days. A naive single-unit deadline calculator gets compliance wrong. The architecture must store unit-as-type per obligation and resolve via district-calendar input.

### Summer rollover — the precise rule

The summer rollover applies only when consent is received **35–45 school days before the final instructional day** of the school year. Outside that narrow window:

- Consent received >45 school days before last day → regular §29.004(a)(1) rule with §29.004(a-2) summer-day exclusion (the 45-day clock simply pauses over summer)
- Consent received <35 school days before last day → not addressed in retrieved §29.004 text; likely defaults to (a)(1) regular rule pausing over summer

The case-management spec's "Summer rollover for post-FIE ARD" framing was overly broad. The precise rule applies only in a narrow 10-school-day window of the late spring semester.

### The 10-school-day ARD recess — Texas-only

This is the single most Texas-distinctive procedural rule and has no federal analog. When the ARD committee cannot reach consensus:

1. Meeting recesses for at least 10 school days
2. During recess, parties confer (informally; not mediated unless mediation is invoked)
3. ARD reconvenes
4. If still no consensus, parties proceed to mediation, due process, or state complaint per 19 TAC §89.1095

The architecture must model this as a state in the ARD lifecycle xstate machine:

```
scheduled → notice_sent → convened → consensus | no_consensus
no_consensus → recess_10_school_days → reconvene → consensus | dispute_path
```

This interacts with OBL-038 (no majority vote): the system cannot resolve no-consensus by counting votes. It must move to recess.

## Texas exceeds federal — the load-bearing diff list

The architecture must satisfy Texas requirements where they exceed federal floor:

| Surface | Federal floor | Texas requirement | Architectural effect |
| --- | --- | --- | --- |
| FIIE timeline | 60 calendar days (34 CFR §300.301) | 45 school days (TEC §29.004) | Deadline calculator uses school days for Texas tenants |
| Transition planning age | 16 (34 CFR §300.320(b)) | 14 (TEC §29.0111) | Transition section becomes required two years earlier |
| Parent IEP-copy language | native-language good-faith effort (34 CFR §300.503(c)) | Spanish mandatory; other languages good-faith (TEC §29.005(d)) | Parent-language field + Spanish-mandatory routing |
| ARD decision-making | "consensus" without method specification | No majority vote; 10-school-day recess if no consensus (TEC §29.005(b) + 19 TAC §89.1050) | No vote UI; recess state in ARD lifecycle |
| ARD attendance record | implicit | Signature + agree/disagree per attendee required (TEC §29.005(b)) | Per-attendee signature + agree/disagree state |
| VI population | individualized programming | Braille presumption + 9-area ECC (TEC §30.002) | VI supplement required by default; ECC enumerated |
| Surveillance | none | Camera on parent request (TEC §29.022) | Camera-request surface + retention compliance |
| STAAR failure | none | SAI: 15-hour minimum, ≤4-student group, weekly (TEC §28.0211 + HB 1416 2023) | ARD review of accelerated instruction at annual meeting |
| District transition designee | none | Required (TEC §29.011(b)) | Persona/role enumeration includes transition designee |

For multi-state generalization, each of these would become a per-state toggle.

## The §89 verification queue (open)

The 19 TAC §89 primary text was not retrievable in this pass. The following obligation citations are queued for a future verification pass:

OBL-002 (§89.1011), OBL-005 (§89.1085), OBL-006 (§89.1011 + §89.1085), OBL-007 (§89.1045 + §89.1049), OBL-010 partial (§89.1050), OBL-011 (§89.1055), OBL-018 (§89.1092), OBL-019 (§89.1050), OBL-020 (§89.1050(d) approx.), OBL-022 (§89.1055), OBL-023 (§89.1075(e)), OBL-025 (§89.1055(e)), OBL-026 fourth evaluation (§89.1075 or §89.1085), OBL-027 (§89.1055), OBL-029 (§89.1055 + §101.x), candidates OBL-040 (§89.1065 ESY), OBL-041 (§89.1070), OBL-042 (§89.1095).

**Verification path forward:** access the TEA-published *Special Education Rules and Regulations* compilation PDF, or attorney access to Westlaw/Casetext, or successful manual traversal of the new SOS Appian portal. This is logged and **not silently bypassed**.

## Ambiguities — A.1 status

| ID | Subject | Status after A.1 |
| --- | --- | --- |
| AMB-001 | TEC §29.0051 Model Form coverage | **resolved-by-primary-source** — Model Form is permissive |
| AMB-002 | Harmful-effects analysis on Model Form | defer-to-legal-review (Texas inherits federal §300.116(d)) |
| AMB-003 | §89.63 vs §89.1005 | resolved-by-primary-source (open — needs §89 text) |
| AMB-004 | VI ECC 9 vs 10 areas | **resolved-by-primary-source** — 9 areas (TEC §30.002(c)(4)(B)) |
| AMB-005 | Autism vs PDD supplement scope | defer-to-legal-review (open — needs §89.1055(e)) |
| AMB-006 | SAI vs AIP/IPI | **resolved-by-primary-source** — SAI supersedes (HB 1416 2023) |
| AMB-007 | Service line goal-scoping | leave-flexible-in-architecture |
| AMB-008 | Multi-parent custodial rights | defer-to-legal-review |
| AMB-009 | Transition issues: 9 vs 10 | open — needs §89.1056 / §29.011(a) verbatim |
| AMB-010 | TEC §29.005 transfer-student handling | open — needs §89.1050 |
| AMB-011 | VI "four evaluations" framing | open — needs §89.1075 or §89.1085 |

**4 of 11 ambiguities resolved this cluster.** The remaining 7 cluster around the §89 verification gap.

## What changes for the case-management product

1. **The deadline calculator now has authoritative algebra** for FIIE (45 school days + absence extension + summer rollover trigger window). Plus the per-district instructional-calendar dependency is named explicitly.
2. **The ARD lifecycle xstate machine needs the recess state.** This is the most consequential new architectural element from A.1.
3. **Schema anchoring moves from "Model Form fields" to "TEC §29.005(b) + 19 TAC §89.1055 content list".** Model Form is presentation, not data shape.
4. **Per-attendee signature + agree/disagree state** is statutory, not advisory.
5. **No majority vote** is a UI constraint.
6. **Spanish-mandatory translation routing** is Texas-statutory.
7. **VI braille presumption with 9-area ECC** is statutory; the supplement is required by default for VI students.
8. **SAI workflow** is required for SPED students who fail STAAR/EOC (post-HB 1416 2023). ARD reviews at annual meeting.
9. **Video surveillance request right** is a peripheral but statutory artifact.
10. **District transition designee** is a real persona/role.

## What the next cluster (A.2 Federal procedural floor) should produce

- 34 CFR Part 300 Subpart D (Evaluations / Eligibility / IEPs / Placement) — promotes OBL-004, OBL-008, OBL-009, OBL-014
- 34 CFR Part 300 Subpart E (Procedural Safeguards) — verifies OBL-014 (PWN), OBL-015 (FERPA cross-ref), adds consent obligations (300.300), records access obligations (300.611–626), surrogate parent (300.519), adult student (300.520), Medicaid prerequisites (300.154(d))
- Cross-check: which Texas obligations diverge from federal floor (already enumerated above for verification)
- Anticipated promotion count: 6–8 obligations
- Anticipated new obligations: 4–6 (records access, surrogate parent, adult student transfer, Medicaid prerequisites, ECI Part B transition)

eCFR (https://www.ecfr.gov) is publicly traversable and WebFetch-friendly. No access gap is expected for A.2.
