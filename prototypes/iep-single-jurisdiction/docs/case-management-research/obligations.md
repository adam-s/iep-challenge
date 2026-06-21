# Obligation Catalog

The growing list of regulatory obligations extracted from the corpus. Each obligation has an ID and a tuple per the schema in [methodology.md](methodology.md#obligation-tuple-schema).

## Schema reminder

```text
ID: OBL-NNN
Title: short human-readable title
Trigger: the event or state that activates the obligation
Actor: who must perform the action
Action: what they must do
Window: deadline or temporal constraint
Artifact: what document or record results
Citation: source locator(s); verbatim quote where load-bearing
Failure mode: legal/procedural consequence of non-compliance
Status: extracted | verified-against-primary | challenged | superseded
Notes: ambiguities, edge cases, district-calendar effects, etc.
```

**Status discipline:** an obligation starts as `extracted` when it appears in a synthesis source (TEA guidance, the user's spec, a practitioner article). It becomes `verified-against-primary` only after we locate the operative statute or regulation and confirm the quoted language. Do not promote status without the quote.

## Index

| ID | Title | Status |
| --- | --- | --- |
| OBL-001 | Initial FIE within 45 school days of parental consent (extended by full absence count when absences ≥ 3) | **verified-against-primary** (19 TAC §89.1011(d)(1); TEC §29.004) |
| OBL-002 | ARD committee meeting within 30 calendar days of FIE completion | **verified-against-primary** (19 TAC §89.1011(g); 34 CFR §300.323(c)) |
| OBL-003 | Summer rollover for post-FIE ARD meeting | **verified-against-primary** (TEC §29.004(a-1)) |
| OBL-004 | Annual ARD at least every 365 days | **verified-against-primary** (34 CFR §300.324(b)(1) + §300.323(a)) |
| OBL-005 | Triennial reevaluation every 3 years (waivable in writing) | **verified-against-primary** (34 CFR §300.303(b)(2); no Texas-specific anchor — original §89.1085 citation was incorrect) |
| OBL-006 | Review of Existing Evaluation Data (REED) before reevaluation | extracted |
| OBL-007 | Five-school-day ARD written notice to parent | **verified-against-primary** (19 TAC §89.1050(d); §89.1075(h)) |
| OBL-008 | Implementation of agreed changes as soon as possible | **verified-against-primary** (34 CFR §300.323(c)(2)) |
| OBL-009 | Progress reporting at least as often as report cards | **verified-against-primary** (34 CFR §300.320(a)(3)(ii)) |
| OBL-010 | ARD committee composition | **verified-against-primary** (TEC §29.005(a) + 34 CFR §300.321(a)) |
| OBL-011 | IEP content — measurable annual goals with 4 components | **verified-against-primary** (34 CFR §300.320(a)(2)) |
| OBL-012 | Short-term objectives required for alternate-assessment students | **verified-against-primary** (34 CFR §300.320(a)(2)(ii)) |
| OBL-013 | Postsecondary transition goals at age 14+ | **verified-against-primary** (TEC §29.0111) |
| OBL-014 | Prior Written Notice for proposed or refused changes | **verified-against-primary** (34 CFR §300.503(b)) |
| OBL-015 | Audit trail of disclosure events under FERPA §99.32 | **verified-against-primary** (34 CFR §99.32(a)(3)) |
| OBL-016 | LEP parent language access | **verified-against-primary** (34 CFR §300.503(c) + §300.322(e)) |
| OBL-017 | Texas TEC §29.0051 Model IEP Form as statutory IEP-content floor | **challenged** (Model Form is permissive, not the floor) |
| OBL-018 | Transfer-of-rights notice no later than one year before age of majority | **verified-against-primary** (34 CFR §300.320(c) + §300.520) |
| OBL-019 | 10-school-day ARD recess on parent disagreement (carve-out for campus danger / expellable offense) | **verified-against-primary** (19 TAC §89.1055(p)(1) — NOT §89.1050 as originally cited) |
| OBL-020 | IEP amendment without an ARD meeting — scope and exclusions | **verified-against-primary** (34 CFR §300.324(a)(4)) |
| OBL-021 | Parent copy of IEP — Spanish-required translation; other languages good-faith | **verified-against-primary** (TEC §29.005(d)) |
| OBL-022 | Prohibition on basing services on category / availability / convenience / configuration | extracted |
| OBL-023 | Frequency, duration, location, start/end documented per service line | extracted |
| OBL-024 | Interim IEP revision triggers (lack of progress, new info, anticipated needs, reeval) | **verified-against-primary** (34 CFR §300.324(b)(1)) |
| OBL-025 | Autism supplement — 11 strategies must be considered | **verified-against-primary** (19 TAC §89.1055(g) — NOT §89.1055(e) as originally cited) |
| OBL-026 | VI supplement — braille presumption + ECC nine areas | **verified-against-primary** (TEC §30.002(f), §30.002(c)(4)(B)) |
| OBL-027 | Harmful-effects analysis — specific content required, not boilerplate | extracted (federal anchor at 34 CFR §300.116(d); no Texas-specific anchor in Subchapter AA per 2026-05-11 PDF read) |
| OBL-028 | BIP — part of IEP | **verified-against-primary** (TEC §29.005(c)) |
| OBL-029 | Alternate-assessment justification — three required fields | extracted |
| OBL-030 | State transition consideration — issues by age 14 | **verified-against-primary** (TEC §29.011(a)) |
| OBL-031 | Federal postsecondary goals by domain (training, education, employment, [independent living]) at age 16 | **verified-against-primary** (34 CFR §300.320(b)) |
| OBL-032 | Supplemental Accelerated Instruction after STAAR/EOC failure | **verified-against-primary** (TEC §28.0211(a-1), (a-4), (f-1), (i)) |
| OBL-033 | Service spec is goal-scoped — service-line ↔ goal-area linkage | extracted |
| OBL-034 | Section IX assessment justification is per-content-area, not per-IEP | extracted |
| OBL-035 | Meeting-participant signature is attendance, not agreement | extracted |
| OBL-036 | Video surveillance of self-contained SPED settings — request right, retention, access | **verified-against-primary** (TEC §29.022) |
| OBL-037 | IEP must record name + position + signature + agree/disagree indication per ARD committee member | **verified-against-primary** (TEC §29.005(b)) |
| OBL-038 | Majority vote prohibited in ARD decision-making | **verified-against-primary** (TEC §29.005(b)) |
| OBL-039 | District designated employee for transition / agency coordination | **verified-against-primary** (TEC §29.011(b)) |
| OBL-043 | Parent receives IEP copy at no cost | **verified-against-primary** (34 CFR §300.322(f)) |
| OBL-044 | IEP accessibility + notice of specific responsibilities to each implementer | **verified-against-primary** (34 CFR §300.323(d)) |
| OBL-045 | Special factors consideration (behavior, LEP, braille, deaf/HH, AT) | **verified-against-primary** (34 CFR §300.324(a)(2)) |
| OBL-046 | Surrogate parent appointment criteria | **verified-against-primary** (34 CFR §300.519) |
| OBL-047 | Parent records access — 45 days + before any meeting | **verified-against-primary** (34 CFR §300.613) |
| OBL-048 | Consent revocation handling | **verified-against-primary** (34 CFR §300.300(b)(4)) |
| OBL-049 | IEP team excusal procedure (written consent + written input) | **verified-against-primary** (34 CFR §300.321(e)) |
| OBL-050 | Record transmittal between agencies on transfer | **verified-against-primary** (34 CFR §300.323(g)) |
| OBL-051 | Comparable services for transferring students | **verified-against-primary** (34 CFR §300.323(e), (f)) |
| OBL-052 | Part C → Part B transition (third-birthday IEP) | extracted (pending §300.124 + §300.323(b) fetch) |
| OBL-053 | Medicaid billing — annual consent prerequisite | extracted (pending §300.154(d) fetch) |
| OBL-054 | Product accessibility — WCAG 2.1 Level AA | **verified-against-primary** (28 CFR Part 35 + 2024 DOJ final rule) |
| OBL-055 | FERPA parent inspection right — subsumed by IDEA §300.613 for IDEA students | extracted (paraphrase; primary §99.10 not retrieved) |
| OBL-056 | "Legitimate educational interest" carve-out — disclosure-recordation exception | extracted (paraphrase; primary §99.31(a)(1) + §99.32(d) not retrieved) |
| OBL-057 | 10-school-day removal threshold + services from day 11 | **verified-against-primary** (34 CFR §300.530(b), (c)) |
| OBL-058 | Manifestation determination within 10 school days of placement change | **verified-against-primary** (34 CFR §300.530(e), (f)) |
| OBL-059 | 45-school-day IAES for special circumstances | **verified-against-primary** (34 CFR §300.530(g)) |
| OBL-060 | Stay-put during discipline appeals | **verified-against-primary** (34 CFR §300.533 + Honig v. Doe) |
| OBL-061 | Restraint event documentation + parent notice (verbal same-day, written within one school day) | **verified-against-primary** (19 TAC §89.1053(e)) |
| OBL-062 | Pre-eligibility protections for students with known disability characteristics | **verified-against-primary** (34 CFR §300.534) |
| OBL-063 | Section 504 child find + preplacement evaluation | **verified-against-primary** (34 CFR §104.35(a), (b)) |
| OBL-064 | Section 504 placement decision by group | **verified-against-primary** (34 CFR §104.35(c)) |
| OBL-065 | Section 504 periodic reevaluation | **verified-against-primary** (34 CFR §104.35(d)) |
| OBL-066 | Section 504 procedural safeguards (notice, records, impartial hearing) | **verified-against-primary** (34 CFR §104.36) |
| OBL-067 | Section 504 annual plan review (district practice) | extracted (district policy; not federally mandated annual interval) |
| OBL-068 | IEP goals reasonably calculated to enable progress appropriate in light of the child's circumstances | **verified-against-primary** (Endrew F. v. Douglas County, 580 U.S. 386 (2017)) |
| OBL-069 | Measurement methods from TEA Show Me library | extracted (TEA TA; not statutory) |
| OBL-070 | Indicator 13 — 8-component transition IEP | **verified-against-primary** (OSEP SPP/APR Indicator 13) |

---

## Tuples

### OBL-001: Initial FIE within 45 school days of parental consent

- **Trigger:** parent signs written consent for an initial Full Individual and Initial Evaluation
- **Actor:** LEA (school district)
- **Action:** complete the FIE and produce the written evaluation report
- **Window:** 45 school days from consent received, **extended by the full number of school days the student is absent during the evaluation period when absences ≥ 3** (NOT `absences − 3`; the trigger is 3+ absences but the extension is the full count)
- **Artifact:** FIE report
- **Citation:** 19 TAC §89.1011(d)(1): "not later than the 45th school day following the date on which the school district receives written consent for the evaluation from the student's parent, **except that if a student has been absent from school during that period on three or more school days, that period must be extended by a number of school days equal to the number of school days during that period on which the student has been absent**." Statutory authority at TEC §29.004(a). §29.004(a-2) and 19 TAC §89.1011(i) align on "school day" definition (excludes summer break). Federal floor at 34 CFR §300.301 (60 calendar days); Texas substitutes 45 school days per 34 CFR §300.301(c)(1).
- **Failure mode:** procedural violation; potential due-process complaint; potential compensatory education
- **Status:** **verified-against-primary** — 19 TAC §89.1011 primary text retrieved 2026-05-11 from TEA PDF (ch089aa.pdf). Cross-referenced TEC §29.004 already verified separately.
- **Notes:** Earlier obligation document claimed extension = `absences - 3`; the primary text says extension = full absence count. The prototype calculator was rewritten 2026-05-11 to match. Absence-extension requires attendance-data integration. Summer rollover for late-school-year consent handled in OBL-003. Latest amendment: SB 816, 83rd Leg., 2013.

### OBL-002: ARD committee meeting within 30 calendar days of FIE completion

- **Trigger:** FIE report is finalized
- **Actor:** LEA / ARD committee
- **Action:** convene the ARD committee meeting to determine eligibility and develop the IEP
- **Window:** 30 calendar days from FIE completion; two summer carve-outs
- **Artifact:** signed ARD meeting record + initial IEP
- **Citation:** 19 TAC §89.1011(g): "The admission, review, and dismissal (ARD) committee must make its decisions regarding a student's initial eligibility determination and, if appropriate, individualized education program (IEP) and placement within 30 calendar days from the date of the completion of the written FIIE report. If the 30th day falls during the summer and school is not in session, the ARD committee must meet not later than the 15th school day of the following school year..."; 34 CFR §300.323(c) (federal 30-day post-eligibility IEP rule, which Texas equivalences to FIE-completion anchor).
- **Failure mode:** procedural violation
- **Status:** **verified-against-primary** — 19 TAC §89.1011(g) primary text retrieved 2026-05-11 from TEA PDF (ch089aa.pdf).
- **Notes:** Calendar days, not school days — different unit than OBL-001. Two summer carve-outs in §89.1011(g): (1) 30th day falls in summer + not in session → meet by 15th school day of next year; (2) 30th day in summer + FIE indicates ESY needed → meet "as expeditiously as possible." A separate FIE-copy-to-parent rule lives at §89.1011(h): FIE report to parent no later than 5 school days prior to initial ARD.

### OBL-003: Summer rollover for post-FIE ARD meeting

- **Trigger:** the 30-calendar-day post-FIE ARD deadline lands during summer break
- **Actor:** LEA / ARD committee
- **Action:** complete evaluation by June 30 and convene the ARD committee meeting by the 15th school day of the next school year
- **Window:** evaluation report by June 30 of consent year; ARD by 15th school day of subsequent school year
- **Trigger refinement:** OBL-003 specifically triggers when **consent is received 35–45 school days before the final instructional day of the school year** (not just any summer-overlapping consent)
- **Artifact:** FIE report + ARD record
- **Citation:** Tex. Educ. Code §29.004(a-1): if consent received 35–45 school days before the final instructional day, "the evaluation report...must be completed not later than June 30 of that year" and the ARD meeting "must be held not later than the 15th school day of the following school year."
- **Failure mode:** procedural violation
- **Status:** **verified-against-primary** — TEC §29.004(a-1) primary text retrieved 2026-05-11
- **Notes:** the trigger window is precise (35–45 school days before last instructional day), not "any consent that runs into summer." Outside this window, the regular §29.004(a)(1) 45-school-day rule applies with §29.004(a-2)'s summer-day exclusion.

### OBL-004: Annual ARD at least every 365 days

- **Trigger:** prior IEP effective date + 365 days approaches
- **Actor:** LEA / ARD committee
- **Action:** convene the ARD committee to review and, as appropriate, revise the IEP
- **Window:** at minimum once every 365 days from the prior IEP
- **Artifact:** signed ARD meeting record + revised or continued IEP
- **Citation:** 34 CFR §300.324(b)(1); Texas counterpart in 19 TAC §89.1050 (verify)
- **Failure mode:** procedural violation; lapse in current IEP
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md)
- **Notes:** cannot be skipped; federal floor is "at least once a year"; Texas operationalizes as 365 days.

### OBL-005: Triennial reevaluation every 3 years (waivable in writing)

- **Trigger:** prior FIE date + 3 years approaches
- **Actor:** LEA
- **Action:** reevaluate the student, unless the parent and LEA agree in writing it is unnecessary
- **Window:** every 3 years from prior evaluation date
- **Artifact:** reevaluation report, or written waiver agreement
- **Citation:** 34 CFR §300.303(b)(2). **Reconciliation note:** the original obligation document cited 19 TAC §89.1085 as a Texas-specific anchor; 19 TAC §89.1085 actually governs **TSBVI/TSD placement**, not reevaluation. There is no Texas-specific reeval timeline in Subchapter AA — the rule is purely federal.
- **Failure mode:** procedural violation
- **Status:** **verified-against-primary** — 34 CFR §300.303 (federal text already verified separately). Texas-specific anchor confirmed not to exist in Subchapter AA per 2026-05-11 PDF read.
- **Notes:** the written waiver pathway is itself a regulated artifact; needs its own obligation entry for the waiver document requirements.

### OBL-006: Review of Existing Evaluation Data (REED) before reevaluation

- **Trigger:** approach of triennial reeval window
- **Actor:** ARD committee (including parent)
- **Action:** review existing data to determine whether additional assessments are needed
- **Window:** before reevaluation
- **Artifact:** REED documentation
- **Citation:** 34 CFR §300.305; Texas guidance in TEA REED FAQ
- **Failure mode:** procedural violation
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md)
- **Notes:** if REED concludes no additional data needed, the team must still review and the parent must be informed of their right to request additional assessments.

### OBL-007: Five-school-day ARD written notice to parent

- **Trigger:** ARD meeting is scheduled
- **Actor:** LEA
- **Action:** provide written notice of the ARD meeting to the parent
- **Window:** at least 5 school days before the meeting, unless parent agrees to less
- **Artifact:** dated written notice
- **Citation:** 19 TAC §89.1050(d): "The school district must provide the parents with written notice of the ARD committee meeting that meets the requirements in 34 CFR, §300.322, at least five school days before the meeting unless the parents agree to a shorter timeframe." Also 19 TAC §89.1075(h) (proposes-or-refuses 5-school-day PWN lead time). Federal: 34 CFR §300.322(a). **Reconciliation note:** Original document cited §89.1045; that section number does not exist in the current Subchapter AA compilation.
- **Failure mode:** procedural violation; meeting may need to be rescheduled
- **Status:** **verified-against-primary** — 19 TAC §89.1050(d) primary text retrieved 2026-05-11 from TEA PDF. Resolves AMB-012 (PWN "reasonable time" operationalized as 5 school days).
- **Notes:** Parent can consent to shorter notice in writing; consent itself is a tracked artifact. For parent-initiated ARD: §89.1050(e) gives the LEA 5 school days to schedule OR refuse-in-writing.

### OBL-008: Implementation of agreed changes as soon as possible

- **Trigger:** ARD committee agrees to a change in services or accommodations
- **Actor:** LEA / responsible service providers
- **Action:** implement the agreed change
- **Window:** "as soon as possible after the meeting" — federal language; Texas may have a tighter rule
- **Artifact:** updated service log + accommodation-delivery record
- **Citation:** 34 CFR §300.323(c)(2)
- **Failure mode:** procedural violation; potential compensatory services
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md)
- **Notes:** "as soon as possible" is ambiguous — pilot districts often use 5 or 10 school days. Architecture should make this configurable per district policy.

### OBL-009: Progress reporting at least as often as report cards

- **Trigger:** end of grading period for non-disabled peers
- **Actor:** LEA / goal owners
- **Action:** report progress on each annual IEP goal to the parent
- **Window:** at least as often as parents of non-disabled students receive report cards
- **Artifact:** written progress report per goal
- **Citation:** 34 CFR §300.320(a)(3)(ii); Texas counterpart in 19 TAC §89.1055
- **Failure mode:** procedural violation
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md)
- **Notes:** the IEP itself specifies the cadence; the architecture must store cadence per goal and drive the deadline calendar from it.

### OBL-010: ARD committee composition

- **Trigger:** ARD meeting is convened
- **Actor:** LEA (composition obligation)
- **Action:** ensure required attendees are present (or formally excused in writing)
- **Window:** at the meeting
- **Artifact:** attendance record + any excusal agreement
- **Citation:** 34 CFR §300.321; 19 TAC §89.1050
- **Required attendees (per federal floor):**
  - the parent of the student
  - at least one general-education teacher of the student (if participating or may participate in gen-ed)
  - at least one special-education teacher (or, where appropriate, a provider)
  - a representative of the LEA who is qualified, knowledgeable about general curriculum, and knowledgeable about LEA resources
  - an individual who can interpret the instructional implications of evaluation results
  - at the discretion of the parent or LEA, others with knowledge or expertise
  - the student where appropriate (always invited if transition is on the agenda — age 14+)
- **Failure mode:** procedural violation; potential invalidation of IEP
- **Status:** extracted — paraphrased from [case-management.md](../../temp/texas-funcational-product/case-management.md) and 34 CFR §300.321 (text not yet quoted verbatim here)
- **Notes:** the excusal pathway (300.321(e)) is itself a regulated artifact — parent's prior written consent required, and the excused member must submit input in writing.

### OBL-011: IEP content — measurable annual goals with 4 components

- **Trigger:** drafting or revising an IEP
- **Actor:** ARD committee
- **Action:** write annual goals containing timeframe, conditions, behavior, and criterion
- **Window:** at IEP development
- **Artifact:** IEP goal statements
- **Citation:** 19 TAC §89.1055(b); 34 CFR §300.320(a)(2); TEA IEP Quality and Rigor Rubric
- **Failure mode:** procedural violation; unmeasurable goals invite hearing-officer adverse findings
- **Status:** extracted — from [goal-building.md](../../temp/texas-funcational-product/goal-building.md)
- **Notes:** the 4-component structure is TEA's articulation; the federal regulation requires "measurable annual goals" without specifying the structure. The Texas guidance is operative for Texas tenants.

### OBL-012: Short-term objectives required for alternate-assessment students

- **Trigger:** student is participating in STAAR Alternate 2 (alternate assessment based on alternate achievement standards)
- **Actor:** ARD committee
- **Action:** include short-term objectives or benchmarks for each annual goal
- **Window:** at IEP development
- **Artifact:** IEP goal statements with associated benchmarks
- **Citation:** 34 CFR §300.320(a)(2)(ii) (federal requirement for alternate-assessment students); IDEA 2004 amendment removed this requirement for non-alternate-assessment students
- **Failure mode:** procedural violation
- **Status:** extracted — from [goal-building.md](../../temp/texas-funcational-product/goal-building.md)
- **Notes:** for non-alternate-assessment students, ARD committee may still elect to include benchmarks. The architecture defaults benchmarks on for Alt-2 and off otherwise.

### OBL-013: Postsecondary transition goals at age 14+

- **Trigger:** student turns 14 (Texas) — IDEA federal floor is 16, Texas exceeds federal
- **Actor:** ARD committee
- **Action:** include measurable postsecondary goals in (a) education/training, (b) employment, (c) where appropriate, independent living
- **Window:** by age 14 IEP; updated annually thereafter
- **Artifact:** measurable postsecondary goals section of the IEP
- **Citation:** 34 CFR §300.320(b) (federal age 16 floor); Tex. Ed. Code §29.0111 (Texas age 14); 19 TAC §89.1056
- **Failure mode:** procedural violation; Indicator 13 monitoring finding
- **Status:** extracted — from [goal-building.md](../../temp/texas-funcational-product/goal-building.md)
- **Notes:** SPP/APR Indicator 13 measures districts on this. Architecture must distinguish "annual IEP goals" (which expire) from "measurable postsecondary goals" (which persist until the student's anticipated graduation/exit).

### OBL-014: Prior Written Notice for proposed or refused changes

- **Trigger:** LEA proposes to (or refuses to) initiate or change identification, evaluation, educational placement, or FAPE provision
- **Actor:** LEA
- **Action:** provide written notice to the parent
- **Window:** before implementing the proposed change; "a reasonable time before" — Texas convention is to deliver at or after the ARD meeting documenting the decision
- **Artifact:** Prior Written Notice document with: action proposed/refused, explanation of basis, options considered and reasons rejected, evaluation procedures used, other relevant factors, sources of help understanding rights
- **Citation:** 34 CFR §300.503; aligned with 19 TAC §89.1075 (verify)
- **Failure mode:** procedural violation; often surfaces in due-process complaints
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md); content fields paraphrased from 34 CFR §300.503(b) (not yet quoted verbatim here)
- **Notes:** PWN content is highly structured. Architecture should generate the draft from the proposed change record so the required fields cannot be missed.

### OBL-015: Audit trail of disclosure events under FERPA §99.32

- **Trigger:** an education record is disclosed to a party other than school officials with legitimate educational interest, or the parent/student requests access
- **Actor:** LEA
- **Action:** record the disclosure with party, date, purpose
- **Window:** at time of disclosure; retained for as long as the record is retained
- **Artifact:** disclosure log entry
- **Citation:** 34 CFR §99.32
- **Failure mode:** procedural violation; FERPA complaint
- **Status:** extracted — from existing app architecture ([prototypes/iep-rights-graph/README.md](../../prototypes/iep-rights-graph/README.md))
- **Notes:** the existing `audit_logs` table is the architectural shape that satisfies this; every consequential disclosure event commits an audit row in the same transaction. Validate the field set against §99.32(b) — what minimum data must the record contain?

### OBL-016: LEP parent language access

- **Trigger:** parent is identified as having limited English proficiency (LEP) for the language used at the meeting
- **Actor:** LEA
- **Action:** provide notices and meeting communication in the parent's native language or other mode of communication, unless clearly not feasible
- **Window:** at every required notice / communication
- **Artifact:** translated notice, interpretation services log
- **Citation:** 34 CFR §300.503(c); 34 CFR §300.322(e); Title VI of the Civil Rights Act
- **Failure mode:** procedural violation; OCR complaint
- **Status:** extracted — from [case-management.md](../../temp/texas-funcational-product/case-management.md)
- **Notes:** Texas has guidance on what counts as "feasible." This obligation interacts with PWN (OBL-014) and ARD notice (OBL-007). Refined for Texas-specific IEP-copy delivery by OBL-021.

---

### OBL-017: Texas Model IEP Form as the statutory IEP-content floor

- **Trigger:** an IEP is being developed or revised for a Texas-enrolled student
- **Actor:** ARD committee / LEA
- **Action:** ensure that the IEP contains, at minimum, the elements present in the TEA Model IEP Form (which itself includes federal-required elements plus state-imposed elements not required under federal law)
- **Window:** at any IEP development or revision
- **Artifact:** IEP that conforms to the Model IEP Form content set
- **Citation:** Tex. Ed. Code §29.0051; TEA, *Technical Assistance: IEP Development* (July 2020), p. 4 — verbatim: "STATE LAW provides that the written statement of a student's IEP is only required to include information in the model form. Therefore, content offered in this guidance that goes beyond the Model IEP Form represents best practice and not required IEP elements." Now additionally anchored by the TEA Model IEP Form itself (front-matter, p. 1) — verbatim: "This model individualized education program (IEP) form is posted by the Texas Education Agency (TEA) in compliance with Texas Education Code (TEC) §29.0051, which requires TEA to develop an optional model IEP form that includes only information found in the federal model IEP form (i.e., the list of essential components in 34 Code of Federal Regulations (CFR) §300.320) and in any state-imposed requirements relevant to an IEP that are not required under federal law." And: "Because the model IEP form cannot include any information not required by federal law or a state-imposed requirement, the form does not include some of the information typically found in IEP forms used across the state."
- **Failure mode:** procedural violation; potential due-process exposure for missing required IEP content
- **Status:** extracted — from TEA IEP Development TA (July 2020) and the TEA Model IEP Form (Nov-2022-aligned). Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC §29.0051). Status of "Model Form sets the content floor" relative to additional 19 TAC §89.x requirements (notably special-factors consideration and harmful-effects analysis, both ABSENT from the Model Form) needs primary-source verification — see AMB-001 and AMB-002 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md).
- **Notes:** the Model IEP Form is *optional in form* but *binding in content*. Use of any form is permissible if the content is present. Architectural implication: model our data schema on the Model IEP Form fields. **Key nuance:** the Model Form omits some requirements (special-factors consideration per §300.324(a)(2); harmful-effects analysis per §300.116(d)) that TEA monitoring expects. These need Model-Form-extension fields, tagged as `outside_model_form_floor` with the operative federal citation. See [sources/tea-artifacts/tea-model-iep-form.md](sources/tea-artifacts/tea-model-iep-form.md) for the full analytical pass.

### OBL-018: Transfer-of-rights notice no later than one year before age of majority

- **Trigger:** student approaches age 17 (one year before Texas age of majority, 18)
- **Actor:** LEA / ARD committee
- **Action:** inform student and parents of the rights that will transfer under IDEA at age of majority; include in the IEP a statement that the student has been informed; include a statement that the student has been provided information and resources regarding guardianship, alternatives to guardianship (including supported decision-making agreements under Texas Estates Code Chapter 1357), and other supports/services for independent living
- **Window:** no later than one year before the student's 18th birthday
- **Artifact:** IEP statement of informed-of-transfer; IEP statement of guardianship-and-alternatives information provided; (optional but TEA-provided) TEA Notice of Transfer of Rights Model Form (April 2019)
- **Citation:** 19 TAC §89.1049(a): "beginning at least one year before a student reaches 18 years of age, the student's individualized education program (IEP) must include a statement that the student has been informed... that all rights granted to the parent under the Individuals with Disabilities Education Act (IDEA), Part B, other than the right to receive any notice required under IDEA, Part B, will transfer to the student upon reaching age 18. The IEP must also state that the student has been provided information and resources regarding guardianship, alternatives to guardianship, **including a supported decision-making agreement under Texas Estates Code, Chapter 1357**..."; §89.1049(c) — separate transfer-of-rights written notice at time of 18th birthday; 34 CFR §300.320(c); Tex. Estates Code Ch. 1357.
- **Failure mode:** procedural violation; Indicator-13-adjacent finding; due-process exposure on transition
- **Status:** **verified-against-primary** — 19 TAC §89.1049 primary text retrieved 2026-05-11 from TEA PDF. Closes AMB-015 (Texas Estates Code Ch. 1357 supported-decision-making explicitly named as an IEP-content requirement).
- **Notes:** When the student turns 18 and rights transfer, the LEA must notify both the adult student and the parent of the transfer. Edge case (Ambiguity #11 in source note): students with summer birthdays — measurement of "one year before."

### OBL-019: 10-school-day ARD recess on parent disagreement

- **Trigger:** parent (or another required ARD member) disagrees at the ARD meeting and a recess is requested or appropriate
- **Actor:** LEA / ARD committee
- **Action:** offer parent an opportunity to recess and reconvene the ARD meeting within 10 school days unless mutually agreed otherwise. During the recess the ARD committee must: consider alternatives; gather additional data; prepare further documentation; and/or obtain additional resource persons who may assist in reaching mutual agreement
- **Window:** reconvene within 10 school days of the initial recess (parent and LEA may mutually agree to longer)
- **Artifact:** recess-and-reconvene record; reconvened ARD meeting record; if no agreement on reconvene, LEA implements the IEP it has determined to be appropriate and produces the implementing IEP and Prior Written Notice
- **Citation:** 19 TAC §89.1055(p)(1): "When mutual agreement about all required elements of the IEP is not achieved, the parent who disagrees must be offered a single opportunity to recess and reconvene the ARD committee meeting. **The period of time for reconvening the ARD committee meeting must not exceed ten school days, unless the parties mutually agree otherwise.** ... The opportunity to recess and reconvene is **not required when the student's presence on the campus presents a danger of physical harm to the student or others or when the student has committed an expellable offense** or an offense that may lead to a placement in a disciplinary alternative education program." §89.1055(p)(3): "If a recess is implemented... and the ARD committee still cannot reach mutual agreement, the school district must implement the IEP that it has determined to be appropriate for the student." **Reconciliation note:** Original document cited §89.1050; the actual rule lives in §89.1055(p).
- **Failure mode:** procedural violation; due-process complaint risk
- **Status:** **verified-against-primary** — 19 TAC §89.1055(p) primary text retrieved 2026-05-11 from TEA PDF.
- **Notes:** Texas-specific operationalization of disagreement procedure — exceeds the federal floor (no analogous federal 10-school-day rule). Architecture: `ard_meeting_state` enum with `recessed` value; deadline calculation; reconvene-by-or-implement workflow; PWN-on-implementation interlock with OBL-014. The danger/expellable-offense carve-out is encoded in the prototype's ARD machine `recessAllowed` guard as of 2026-05-11.

### OBL-020: IEP amendment without an ARD meeting — scope and exclusions

- **Trigger:** parent and LEA agree to make changes to the IEP after the annual ARD meeting without convening an ARD meeting
- **Actor:** parent + LEA (mutual agreement)
- **Action:** develop a written document to amend or modify the current IEP. Inform all ARD committee members (including parent) of the changes. Only the following are amendable without an ARD meeting: PLAAFP, Goals/Objectives/Benchmarks, State Assessments, Progress Measurement, Accommodations, Transportation. The following are NOT amendable without an ARD meeting: Eligibility Determinations, Changes of Placement, Manifestation Determination Reviews, Annual ARD Meeting
- **Window:** any time during the IEP year, after the annual ARD meeting
- **Artifact:** written IEP amendment document; notification to all ARD committee members
- **Citation:** 34 CFR §300.324(a)(4); TEA, *Technical Assistance: IEP Development* (July 2020), p. 37 — verbatim list of amendable and non-amendable fields
- **Failure mode:** procedural violation (e.g., amending placement via this pathway); PWN-aligned dispute risk
- **Status:** extracted — from TEA IEP Development TA (July 2020); scope list reflects TEA's articulation; not yet verified against federal regulation primary text for the "informed of changes" obligation
- **Notes:** the amendment-without-meeting workflow is distinct from the full ARD workflow in our system. The two workflows must have distinct validators. PWN may or may not be required for amendments — needs primary-source check (the answer hinges on whether the amended field falls within §300.503(a)).

### OBL-021: Parent copy of IEP — translation rules (Spanish required; other languages good-faith)

- **Trigger:** ARD meeting concludes; IEP is finalized
- **Actor:** LEA
- **Action:** provide parents a copy of the IEP at no cost. If parent's native language is Spanish, provide a written copy OR audio recording of the IEP translated into Spanish. If parent's native language is other than English/Spanish, make a good-faith effort to provide a written copy or audio recording translated into the parent's native language. An audio recording of an ARD committee meeting where an interpreter provided translation is acceptable as long as all IEP content is orally translated and recorded
- **Window:** at finalization of the IEP (timing language: "must provide")
- **Artifact:** IEP copy (English) + translated written copy or audio recording per parent language; record of delivery
- **Citation:** 19 TAC §89.1055(r): "If the student's parent is unable to speak English and the parent's native language is Spanish, the school district must provide a written copy or audio recording of the student's IEP translated into Spanish. If the student's parent is unable to speak English and the parent's native language is a language other than Spanish, the school district must make a good faith effort to provide a written copy or audio recording of the student's IEP translated into the parent's native language." §89.1055(r)(1): written translation must be all-text accurate; (r)(2): audio = all content orally translated; (r)(4): §300.322(f) at-no-cost. **Reconciliation note:** Original document cited §89.1050; actual rule lives at §89.1055(r).
- **Failure mode:** procedural violation; potential Title VI / OCR complaint for the Spanish-vs-other-language distinction (see Ambiguity #7 in source note)
- **Status:** **verified-against-primary** — 19 TAC §89.1055(r) primary text retrieved 2026-05-11 from TEA PDF.
- **Notes:** refines OBL-016. The Texas Spanish-tier rule is more specific than the federal native-language rule at 34 CFR §300.503(c). Architecture: per-parent language record + per-language delivery method selector; audio-with-interpreter alternative path; delivery-receipt record.

### OBL-022: Prohibition on basing services on category / availability / convenience / configuration

- **Trigger:** ARD committee makes service or program decisions
- **Actor:** ARD committee
- **Action:** base service and program decisions on the individual student's abilities and needs; NOT on category of the student's disability, availability of special education programs or related services or personnel, current availability of space, administrative convenience, or how the LEA has configured its special education service delivery system
- **Window:** at every IEP service decision
- **Artifact:** IEP services section reflecting individualized determination
- **Citation:** TEA, *Technical Assistance: IEP Development* (July 2020), p. 17 — verbatim 5-item prohibited-basis list; aligns with 34 CFR §300.116 (placement) and §300.324 (development), and is consistent with OSEP letters on individualization
- **Failure mode:** procedural violation; substantive denial of FAPE; due-process exposure
- **Status:** extracted — from TEA IEP Development TA (July 2020); list of prohibited bases is TEA's articulation, parallels OSEP guidance, primary-source verification still needed (which federal regulation expressly enumerates this 5-factor prohibition)
- **Notes:** load-bearing for "blanket caseload caps cannot drive service hours" and similar product anti-patterns. The architecture should not expose UI affordances that nudge case managers toward category-driven defaults.

### OBL-023: Frequency, amount of time, beginning/ending date, and location documented per service line

- **Trigger:** any special education service or related service is included in the IEP
- **Actor:** ARD committee
- **Action:** for each service, document: (a) frequency (how often), (b) amount of time (minutes per session), (c) beginning date, (d) ending date, (e) location of service (e.g., general education vs. special education setting)
- **Window:** at IEP development; for the IEP-effective term
- **Artifact:** service-spec line per service in the IEP
- **Citation:** TEA, *Technical Assistance: IEP Development* (July 2020), pp. 19–20 — verbatim: "Each IEP must include the frequency, duration, and location of the services to be provided. … For each special education and related service to be provided to the student, the following is to be included in the IEP: Frequency … Amount of time … Beginning/ending date … Location of service"; underlying federal authority is the OSEP guidance the document paraphrases: "the amount of services to be provided must be stated in the IEP so that the level of the agency's commitment of resources will be clear to parents and other IEP team members." Aligns with 34 CFR §300.320(a)(7).
- **Failure mode:** procedural violation; vague service descriptions invite due-process findings
- **Status:** extracted — from TEA IEP Development TA (July 2020) and the TEA Model IEP Form Section VII (and Section XXI for ESY). The five-column shape (Type / Frequency / Amount of Time / Beginning-Ending Date / Location) is **explicit on the face of the Model Form**, anchoring this obligation to a published TEA artifact. Model Form provides operative field structure; primary-source verification of 34 CFR §300.320(a)(7) and 19 TAC §89.1075(e) text pending Phase A.1.1 / A.1.3.
- **Notes:** five fields per service, not three. Architecture: service-spec table with explicit columns. Collapsing frequency × duration to a single "minutes per week" is non-compliant. The Model Form additionally establishes that services are goal-scoped (per OBL-033): the Section VII service table appears inside the Sections II–VII repeating block, one instance per annual-goal area.

### OBL-024: Interim IEP revision triggers

- **Trigger:** any of: (a) lack of expected progress toward annual goals; (b) results of reevaluation; (c) information provided to or by parents that is needed to determine eligibility or continued eligibility or the student's educational needs; (d) the student's anticipated needs; (e) other matters
- **Actor:** ARD committee
- **Action:** review and, as appropriate, revise the IEP
- **Window:** "as appropriate" — interim, not annual; for failure-to-progress, on identification of the shortfall
- **Artifact:** revised IEP and ARD meeting record (or, where amendment-without-meeting applies per OBL-020, an amendment document)
- **Citation:** 34 CFR §300.324(b)(1)(ii); TEA, *Technical Assistance: IEP Development* (July 2020), pp. 5 and 17 — verbatim: "The IDEA requires the ARD committee REVISE THE IEP as appropriate to address: a lack of expected progress toward the annual goals; reevaluation results; information provided to or by the parents that is needed to determine eligibility or continued eligibility, as well as the educational needs of the student; the student's anticipated needs; or other matters."
- **Failure mode:** procedural violation; substantive FAPE denial if progress is ignored
- **Status:** extracted — from TEA IEP Development TA (July 2020); federal citation is 34 CFR §300.324(b)(1)(ii), text not yet quoted verbatim from primary
- **Notes:** for failure-to-progress, the system should signal the case manager and ARD chair, not silently log. The signal should escalate to an ARD-meeting-suggested workflow.

### OBL-025: Autism supplement — 11 strategies must be considered

- **Trigger:** student's qualifying eligibility includes Autism
- **Actor:** ARD committee
- **Action:** consider all 11 strategies for inclusion in the IEP: (1) extended educational programming; (2) daily schedules and minimal unstructured time; (3) in-home and community-based training; (4) positive behavior support strategies; (5) futures planning; (6) parent/family training; (7) staff-to-student ratio; (8) communication interventions; (9) social skills support and strategies; (10) professional educator and staff support; (11) teaching strategies. Inclusion of any particular strategy is discretionary; consideration is mandatory. Document consideration; revise the autism supplement if any of the 11 areas changes
- **Window:** at every IEP for an autism-eligible student
- **Artifact:** autism supplement to the IEP (revised whenever any of the 11 strategy areas changes)
- **Citation:** 19 TAC §89.1055(g): "For students with autism eligible under §89.1040(c)(1)... the strategies described in this subsection must be considered, at least annually based on peer-reviewed, research-based educational programming practices to the extent practicable and, when needed, addressed in the IEP: (1) extended educational programming...; (2) daily schedules reflecting minimal unstructured time...; (3) in-home and community-based training...; (4) positive behavior support strategies...; (5) ...futures planning for integrated learning, training, living, work, community, and educational environments...; (6) parent/family training and support...; (7) suitable staff-to-student ratio...; (8) communication interventions...; (9) social skills supports and strategies...; (10) professional educator/staff support...; (11) teaching strategies based on peer reviewed, research-based practices for students with autism..." §89.1055(h): "If the ARD committee determines that services are not needed in one or more of the areas specified in subsection (g), the IEP must include a statement to that effect and the basis upon which the determination was made." **Reconciliation note:** Original document cited §89.1055(e); the actual rule is at §89.1055(g) (subsection (e) governs ESY-services identification). The 11 strategies are numbered (1)-(11) within §89.1055(g).
- **Failure mode:** procedural violation; common monitoring finding when documentation of consideration is absent
- **Status:** **verified-against-primary** — 19 TAC §89.1055(g)–(h) primary text retrieved 2026-05-11 from TEA PDF. Closes AMB-005 (autism supplement scope: the rule applies to "students with autism eligible under §89.1040(c)(1)", which is the explicit autism eligibility criterion — no PDD scope question remains).
- **Notes:** consideration-record-required, inclusion-discretionary. Architecture: per-strategy `considered` + `included` columns; absence of a consideration record on an autism-eligible student is a finding. AMB-005 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) tracks the "Autism OR Other Pervasive Developmental Disorder" form-title scope question.

### OBL-026: Visual Impairment supplement — four required evaluations + braille presumption

- **Trigger:** student is blind or visually impaired (or suspected; or qualifying eligibility includes VI)
- **Actor:** ARD committee + qualified VI professionals (TVI, COMS, eye-care professional)
- **Action:** include in the IEP a detailed description of arrangements for: (a) evaluation of the impact of the impairment (the four required evaluations: licensed ophthalmologist/optometrist report; functional vision evaluation by TVI or COMS; learning media assessment by TVI; orientation and mobility evaluation by COMS in varied environments); (b) instruction in the Expanded Core Curriculum (10 ECC areas); (c) instruction in BRAILLE and the use of braille — unless the ARD committee determines and documents that braille is not an appropriate literacy medium for the student, based on an evaluation of literacy media and skills and current/future instructional needs; (d) plans and arrangements for contacts and continuing services beyond regular school hours (if needed); (e) collaboration between school and home settings, including parental training and counseling; (f) information to all IEP-development participants describing the benefits of braille instruction
- **Window:** at every IEP for a VI student
- **Artifact:** VI supplement to the IEP; documented braille determination (or documented exception with literacy-media-evaluation basis); evaluation reports per (a)
- **Citation:** Tex. Ed. Code §30.002(c)(4); ESC18 Legal Framework Citation ID=5444 (braille); TEA, *Technical Assistance: IEP Development* (July 2020), pp. 31–32 — verbatim: "The student's IEP MUST INCLUDE INSTRUCTION IN BRAILLE and the use of braille unless the student's ARD committee determines and documents that braille is not an appropriate literacy medium for the student."
- **Failure mode:** procedural violation; substantive denial of FAPE for VI student
- **Status:** extracted — from TEA IEP Development TA (July 2020) and the TEA Model IEP Form Section XIX. The braille presumption clause is verbatim on the Model Form citing TEC §30.002(f); the ECC structure appears as 9 narrative subfields on the form (with citation 19 TAC §89.1055(d), TEC §30.002(e)). Model Form provides operative field structure; statutory text verification of TEC §30.002(c)(4), (e), (f) and 19 TAC §89.1055(d) pending Phase A.1.2 / A.1.3.
- **Notes:** braille is presumed; the exception requires evaluation-grounded documentation. The "additional assessments may include" clinical-low-vision-eval and ECC-performance-tools are optional but commonly used. Architecture: required-fields validation on VI eligibility; braille-status field that defaults to `required` and accepts `exempted_by_ard` only with a referenced literacy-media-evaluation record. AMB-004 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) tracks the ECC 9-vs-10-area discrepancy between the Model Form and the IEP Development TA.

### OBL-027: Harmful-effects analysis — specific content required, not boilerplate

- **Trigger:** ARD committee considers placement more restrictive than general education
- **Actor:** ARD committee
- **Action:** consider and document the potentially harmful effects, both: (a) on the student with disabilities if removed from general education classes; AND (b) on the quality of services provided to the student if removed from general education classes. Documentation may be a checklist, narrative, or other evidence that describes the specific potential harmful effects discussed
- **Window:** at every placement consideration involving removal from general education
- **Artifact:** harmful-effects analysis recorded as part of the IEP / ARD record (specific content, not a single attestation)
- **Citation:** 34 CFR §300.116(d); TEA, *Technical Assistance: IEP Development* (July 2020), p. 24 — verbatim: "A statement that 'the ARD committee reviewed potential harmful effects' is NOT sufficient documentation unless the ARD committee has described the specific potential harmful effects that were discussed."
- **Failure mode:** procedural violation; common monitoring/SOAH finding
- **Status:** extracted — from TEA IEP Development TA (July 2020). The TEA Model IEP Form **does NOT include a harmful-effects field** — confirmed across Sections I–XXVI. The form's Section XI ("Justification for Nonparticipation," 34 CFR §300.320(a)(5)) is related but distinct. AMB-002 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) tracks the open question on whether harmful-effects analysis is part of the §29.0051 floor (TEA simply omitted) or lives outside the §29.0051 floor as a §300.116(d) obligation that must be captured as a Model-Form-extension field. Federal citation 34 CFR §300.116(d) primary text not yet quoted verbatim here.
- **Notes:** TEA explicitly flags that boilerplate fails the documentation standard. Architecture: the harmful-effects field is a required narrative or itemized checklist with at least one entry per (a) and (b); single-boolean attestation is non-compliant. Because the Model Form omits this field, the case-management system must add it as a Model-Form-extension tagged `outside_model_form_floor: federal-§300.116(d)`.

### OBL-028: BIP — part of IEP and distributed to each responsible teacher

- **Trigger:** ARD committee determines a behavioral intervention plan (BIP) is required (including after a manifestation determination finding that behavior was a manifestation of disability and there was no prior FBA)
- **Actor:** ARD committee + LEA distribution staff
- **Action:** include the BIP as part of the student's IEP; provide the BIP to each teacher who has responsibility for educating the student; consider positive behavioral interventions and supports and other strategies; if no prior FBA, conduct an FBA and implement a BIP; if a BIP was already in place, review and modify it as necessary
- **Window:** as soon as the BIP is required; on every teacher-of-record assignment thereafter
- **Artifact:** BIP document attached to the IEP; per-teacher distribution record (and ideally acknowledgment record); FBA report when conducted
- **Citation:** 19 TAC §89.1075(d): "Each school district must ensure that each teacher who provides instruction to a student with disabilities: (1) has access to relevant sections of the student's current IEP; (2) **is informed of the teacher's specific responsibilities related to implementation of the IEP, such as goals and objectives, and of needed accommodations, modifications, and supports for the student**; and (3) has an opportunity to request assistance regarding implementation of the student's IEP." 19 TAC §89.1055(j): BIP review at least annually if the BIP is part of the IEP. Tex. Ed. Code §29.005 (BIP "included" anchor). 34 CFR §300.324(a)(2)(i) (special factor — behavior); 34 CFR §300.530(f) (post-manifestation FBA/BIP).
- **Failure mode:** procedural violation; substantive denial of FAPE; due-process exposure for behavior incidents post-BIP
- **Status:** **verified-against-primary** — 19 TAC §89.1075(d) primary text retrieved 2026-05-11 from TEA PDF; BIP-in-IEP federal-level anchor at §300.324(a)(2)(i) already verified separately.
- **Notes:** distribution is the obligation, not just creation. Architecture: BIP distribution roster derived from student class assignments; per-teacher acknowledgment artifact; re-distribution on teacher-of-record change; cross-references to OBL-014 (PWN) if BIP triggers a placement consideration.

### OBL-035: Meeting-participant signature is attendance, not agreement

- **Trigger:** ARD meeting is convened and participants sign Section XIII
- **Actor:** LEA / case manager (data-model semantics)
- **Action:** record the signature in Section XIII as attendance-only; separately capture per-required-participant agreement/disagreement in Section XIV; never derive agreement from signature
- **Window:** at the meeting (signature) and at meeting close (agreement grid)
- **Artifact:** Model Form Section XIII signature row + Model Form Section XIV agreement grid as independent records
- **Citation:** TEA Model IEP Form Section XIII heading: "The IEP must include the name, position, and signature of each member participating in the meeting" (TEC §29.005(b-1)(2)); Guidance for the IEP Model Form (Nov 2022) p. 19 — verbatim: "The ARD committee member's signature merely denotes attendance and does not signify that the person agrees with the individualized education program (IEP). Section XIV addresses agreement or disagreement with an ARD committee's decisions, and Section XV provides the opportunity for a written statement of the basis of the disagreement."
- **Failure mode:** if the system auto-derives agreement from signature, the agreement record is misrepresented; in due-process this misrepresents the parent's actual position, invalidating the IEP's procedural integrity. Architecturally, this is the load-bearing distinction for the OBL-019 recess-or-implement state machine.
- **Status:** extracted — from the TEA Model IEP Form Section XIII (TEC §29.005(b-1)(2)) and the November 2022 Guidance. Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC §29.005).
- **Notes:** also operationalized by the Guidance for Indication of Agreement or Disagreement, p. 20: "Majority vote may not determine the individualized education program (IEP)." The system must not derive an "agreed" IEP outcome from a quorum count. Architecturally: `meeting_participant` row has a `signed_at: timestamp` and `attendance_method: enum` field; `ard_agreement` is a separate entity with four boolean-or-NA fields (parent / other-parent / adult-student / district-rep). These never merge.

### OBL-034: Section IX assessment-justification is per-content-area, not per-IEP

- **Trigger:** ARD committee determines alternate assessment participation for one or more content areas (or determines an EL student will not participate in an English language proficiency assessment)
- **Actor:** ARD committee (in conjunction with LPAC for EL students)
- **Action:** record per content area: (a) the assessment / content area; (b) the justification for alternate assessment or alternate ELP non-participation; (c) the detail of accommodations
- **Window:** at IEP development / revision when assessment participation is decided
- **Artifact:** Model Form Section IX table — multi-row, one row per content area
- **Citation:** TEA Model IEP Form Section IX, citations on form: 34 CFR §300.320(a)(6); 34 CFR §300.320(a)(6)(i), (ii)(A), (ii)(B); 19 TAC §89.1055(b), (b)(2); 19 TAC §101.5; 19 TAC §101.1003(b)–(c); 19 TAC §101.1005(a), (e); Guidance for the IEP Model Form (Nov 2022) p. 13
- **Failure mode:** procedural violation; ESSA 1%-cap monitoring exposure; per-content-area justifications inadequate or missing.
- **Status:** extracted — from the TEA Model IEP Form Section IX. Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC §29.005) and A.1.3 (19 TAC §89.1055, §101.1003, §101.1005).
- **Notes:** refines OBL-029. The per-content-area shape is the key data-model constraint: a single STAAR-Alt-2 selection in math does not justify alternate participation in reading; each content area is its own decision. Selecting STAAR Alt-2 for any content area triggers benchmark-required (OBL-012) for goals in that content area.

### OBL-033: Service spec is goal-scoped — service-line ↔ goal-area linkage required

- **Trigger:** IEP includes any special education, related service, supplementary aid, program modification, or support for personnel
- **Actor:** ARD committee / case manager (data-model semantics)
- **Action:** anchor each service line to the annual-goal area(s) it supports; the IEP's service spec table (Section VII) appears inside the per-goal-area repeating block (Sections II–VII duplicated as needed)
- **Window:** at IEP development / revision
- **Artifact:** Model Form Sections II–VII repeating block; each instance contains a Section VII service table scoped to the preceding goal area
- **Citation:** TEA Model IEP Form, form cover-page instruction "Duplicate sections II – VII, as needed"; Section VII header: "SPECIAL EDUCATION AND RELATED SERVICES DESIGNED TO MEET THE STUDENT'S NEEDS RELATED TO THE ABOVE OUTLINED GOAL(S)" (34 CFR §300.320(a)(4)(i),(ii); 34 CFR §300.320(a)(7); 19 TAC §89.1075(e))
- **Failure mode:** if the system stores services as student-scoped (one global list) rather than goal-scoped, the IEP rendered out cannot truthfully populate Section VII per goal. TEA monitoring may flag services not tied to a goal as unjustified.
- **Status:** extracted — from the TEA Model IEP Form structural instruction. Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC) and A.1.3 (19 TAC §89.1075(e)).
- **Notes:** the "duplicate Sections II–VII as needed" instruction is the architectural constraint. AMB-007 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) tracks the open question on whether a single service line may be referenced under multiple goal areas (many-to-many cross-references) or must be physically duplicated under each goal. Default architecture: goal-scoped primary anchor with optional multi-goal reference table.

### OBL-032: Supplemental Accelerated Instruction (HB 4545) after STAAR/EOC failure

- **Trigger:** student in grades 3–8 fails STAAR (math or reading), or student fails a STAAR end-of-course (EOC) assessment
- **Actor:** ARD committee (serving in dual role as the Accelerated Learning Committee for SPED students)
- **Action:** develop and document a Supplemental Accelerated Instruction plan that: (a) delivers targeted TEKS-aligned instruction for the applicable grade level and subject areas; (b) is in addition to instruction normally provided; (c) is designed to help the student achieve satisfactory performance; (d) is scheduled so the student is NOT removed from foundation-curriculum instruction, enrichment-curriculum instruction, or recess/physical activity available to peers; (e) is provided for no less than 30 hours total per failed subject during summer or subsequent school year (if subsequent school year, at least once per week); (f) utilizes effective instructional materials designed for supplemental instruction; (g) is delivered 1-on-1 or in small groups of no more than 3 students; (h) is provided by an individual with training in aligned instructional materials and under LEA oversight (ideally the same person continuously); (i) is documented either in the ARD deliberations or as a supplemental attachment to the IEP; (j) is provided to the parent or guardian
- **Window:** as soon as practicable after STAAR/EOC results are received; SAI plan delivery itself spans summer and/or subsequent school year
- **Artifact:** Supplemental Accelerated Instruction plan (in ARD deliberations or as IEP attachment); copy provided to parent/guardian
- **Citation:** TEA Model IEP Form Section XXVI: "The ARD committee, serving as the accelerated learning committee, must document decisions regarding supplemental accelerated instruction in writing included in the ARD deliberations or as a supplemental attachment to the student's individualized education program, and a copy must be provided to the student's parent or guardian in accordance with TEC, §28.0211(f-1)." Citation on form: **19 TAC §104.1001(f)(5); TEC §28.0211(f-1)**. Guidance for the IEP Model Form (Nov 2022) p. 43 enumerates the nine requirements.
- **Failure mode:** procedural violation under HB 4545 / TEC §28.0211; failure to provide SAI is independently actionable by parent under TEC §28.0211(f-1).
- **Status:** extracted — from the TEA Model IEP Form Section XXVI. Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC §28.0211(f-1)) and A.1.3 (19 TAC §104.1001(f)(5)).
- **Notes:** HB 4545 (87th Legislature, 2021) created SAI to replace / supersede the older AIP/IPI regime described in the July 2020 TEA IEP Development TA at p. 27. AMB-006 in [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) tracks the open question on whether AIP/IPI remains operative alongside SAI. The "ARD committee, serving as the accelerated learning committee" dual-role mechanic means there is no separate committee for SPED students — the ARD takes on the ALC function. Architectural implication: SAI is triggered automatically by a state-assessment-failure event; the system creates an SAI workflow task assigned to the case manager with a 30-hour-per-failed-subject planning constraint and a parent-copy delivery step.

### OBL-031: Federal postsecondary goals by domain at age 16

- **Trigger:** student turns 16 (or younger if ARD committee determines appropriate)
- **Actor:** ARD committee
- **Action:** include in the IEP, beginning no later than the first IEP to be in effect when the student turns 16, and updated annually: (a) appropriate measurable postsecondary goals based upon age-appropriate transition assessments related to **Training**, **Education**, **Employment**, and (where appropriate) **Independent Living Skills**; (b) the transition services (including courses of study) needed to assist the student in reaching the postsecondary goals
- **Window:** at the first IEP in effect when student turns 16; updated annually thereafter
- **Artifact:** Model Form Section XVII federal-transition sub-block — narrative fields per domain (Training, Education, Employment, Independent Living Skills) plus a courses-of-study description
- **Citation:** TEA Model IEP Form Section XVII federal block: "Beginning not later than the first IEP to be in effect when the student turns 16, or younger if determined appropriate by the ARD committee, and updated annually thereafter, the IEP must include: Appropriate measurable postsecondary goals based upon age-appropriate transition assessments related to: Training, Education, Employment, Independent Living Skills (where appropriate). The transition services (including courses of study) needed to assist the student in reaching the postsecondary goals." Citations on form: **34 CFR §300.320(b)(1), (b)(2)**.
- **Failure mode:** procedural violation; SPP/APR Indicator 13 monitoring finding.
- **Status:** extracted — from the TEA Model IEP Form Section XVII. Model Form provides operative field structure; statutory text verification pending Phase A.1.1 (34 CFR §300.320(b)).
- **Notes:** complements OBL-013 (which captures the Texas-vs-federal age distinction: Texas age 14 / federal age 16). OBL-031 captures the specific four-domain structure (Training / Education / Employment / [Independent Living]) — the case-management system needs the transition entity with these typed subfields, not a single transition-goal narrative. "Independent Living Skills (where appropriate)" carries a `not_applicable: bool` marker per the form's qualifier. Courses of study persist as a multi-year (4–6 year) plan separate from the annual IEP (per Guidance p. 26: "may be a four- to six-year plan, which may need to be updated as the student progresses").

### OBL-030: State transition consideration — 10 issues by age 14

- **Trigger:** student turns 14 (Texas-specific trigger — exceeds federal floor of 16)
- **Actor:** ARD committee
- **Action:** consider, and if appropriate address in the IEP, the 10 state transition issues; annually review these issues; record the consideration even when an issue is not addressed in the IEP
- **Window:** at the IEP-in-effect when the student reaches 14, and annually thereafter
- **Artifact:** Model Form Section XVII state-transition block — narrative fields for each of the 10 issues:
  1. Appropriate student involvement in the transition to life outside the public school system
  2. If <18, appropriate parental involvement
  3. If ≥18, involvement via invitation or supported-decision-making agreement (Texas Estates Code Ch. 1357)
  4. Appropriate postsecondary education options, including preparation for postsecondary-level coursework
  5. An appropriate functional vocational evaluation
  6. Appropriate employment goals and objectives
  7. If ≥18, availability of age-appropriate instructional environments (community settings, etc.)
  8. Appropriate independent living goals and objectives
  9. Appropriate circumstances for facilitating a referral to a governmental agency for services or public benefits (including Social Security Act §1915(c) waiver-program waitlist referral)
  10. Use and availability of appropriate supplementary aids, services, curricula, and other opportunities for decision-making skills and self-determination (including supported-decision-making agreement under Texas Estates Code Ch. 1357)
- **Citation:** TEA Model IEP Form Section XVII state block: "Appropriate state transition planning under the procedure adopted under TEC §29.011 and 19 TAC §89.1055(h) must begin for a student not later than when the student reaches 14 years of age. The ARD committee must consider, and if appropriate, address the following issues in the student's IEP and must annually review these issues." Citation on form: **TEC §29.011; 19 TAC §89.1055(h)-(i)**. Guidance for the IEP Model Form (Nov 2022) pp. 24–25 walks each of the 10 issues with operational definitions.
- **Failure mode:** procedural violation; SPP/APR Indicator 13 monitoring finding; Texas-specific exposure since the 14+ trigger exceeds the federal floor.
- **Status:** extracted — from the TEA Model IEP Form Section XVII. Model Form provides operative field structure; statutory text verification pending Phase A.1.2 (TEC §29.011) and A.1.3 (19 TAC §89.1055(h)–(i)).
- **Notes:** distinct from OBL-031: OBL-030 captures the Texas age-14 consideration block (10 issues, consider-and-document); OBL-031 captures the federal age-16 postsecondary-goals block. Both blocks live in Section XVII; the data model needs both as independently triggered entities. "Consider, and if appropriate, address" means the consideration record is mandatory for all 10 issues; inclusion in the IEP is conditional on appropriateness — same shape as the autism supplement's 11-strategy consideration (OBL-025).

### OBL-029: Alternate-assessment justification — three required fields

- **Trigger:** ARD committee determines the student will take an alternate assessment (e.g., STAAR Alternate 2) instead of the general statewide assessment, or that an English-learner SPED student will not participate in an English-language-proficiency assessment
- **Actor:** ARD committee (in conjunction with LPAC for EL students)
- **Action:** include in the IEP: (a) why the student will not participate in the general assessment; (b) why the alternate assessment is appropriate; (c) for EL students, ARD-and-LPAC-joint documentation of decisions and justifications
- **Window:** at IEP development / revision when alternate-assessment participation is decided
- **Artifact:** alternate-assessment justification section of the IEP; ARD/LPAC joint documentation when EL
- **Citation:** 34 CFR §300.320(a)(6)(ii) (federal alternate-assessment justification); 34 CFR §300.160 (assessment participation); TEA, *Technical Assistance: IEP Development* (July 2020), p. 26 — verbatim three-field list
- **Failure mode:** procedural violation; ESSA 1%-cap monitoring exposure for excessive or under-documented alternate-assessment participation
- **Status:** extracted — from TEA IEP Development TA (July 2020); 34 CFR §300.320(a)(6) primary text not yet quoted verbatim
- **Notes:** for STAAR Alt 2 students, this obligation interacts with OBL-012 (short-term objectives/benchmarks required), the standards-based-goal-per-content-area rule (TEA p. 26), and STAAR Alt 2 participation-eligibility validation.

---

## Known gaps in this catalog

The 29 obligations above (OBL-001 through OBL-029) represent the seed set plus first-deep-pass extraction from the TEA *Technical Assistance: IEP Development* (July 2020). The full surface includes (at minimum):

- All eligibility-determination obligations (34 CFR §300.306, §300.308–311, 19 TAC §89.1040)
- All FIE content and procedure obligations (34 CFR §300.304–305)
- All IEP content fields beyond goals (PLAAFP, services, supplementary aids, LRE statement, assessment participation) — 34 CFR §300.320(a)
- LRE placement procedure (34 CFR §300.114–117)
- ESY (Extended School Year) decision-making (19 TAC §89.1065)
- Discipline procedures: manifestation determination, FBA, BIP, IAES (34 CFR §300.530–536; 19 TAC Subchapter BB)
- Independent Educational Evaluation (IEE) rights and procedures (34 CFR §300.502)
- Records access by parents (34 CFR §300.613–625, 34 CFR §99.10)
- Surrogate parent appointment (34 CFR §300.519)
- Transfer-student record-receiving obligations (34 CFR §300.323(e)–(g))
- Discontinuation of services / exit procedures (34 CFR §300.305(e))
- Mediation, due process, state complaint procedures (34 CFR §300.506–518; 19 TAC §89.1095)
- Procedural safeguards notice (34 CFR §300.504)
- Restraint and time-out (19 TAC §89.1053)
- Personnel qualifications (34 CFR §300.156; 19 TAC §89.1131)
- Medicaid-billing prerequisites (parental consent; 34 CFR §300.154(d))
- Confidentiality of education records beyond FERPA (34 CFR §300.610–626)
- Cessation-of-services and graduation procedures (Tex. Ed. Code §29.022; 19 TAC §89.1070)

Each of these contributes one to several tuples. They get added as the relevant primary source is analyzed.

---

## Verification appendix — 2026-05-11 — Phase A.1.2 (Texas Education Code Ch. 29 + §28.0211 + §30.002)

Operative verbatim quotes for obligations promoted from `extracted` to `verified-against-primary` in this cluster. Citations in the Index table reflect this verification. Tuple bodies above retain their original framing where the new Citation field adds context; this appendix is the primary-source anchor.

Source: [sources/texas-statute/tec-ch29.md](sources/texas-statute/tec-ch29.md).

### OBL-001 — verified

§29.004(a)(1):

> "not later than the 45th school day following the date on which the school district...receives written consent for the evaluation"

§29.004(a-2):

> "'school day' does not include a day that falls after the last instructional day of the spring school term and before the first instructional day of the subsequent fall school term."

Extension: one school day added for each absence beyond three days during the evaluation period (§29.004(a)(1)).

### OBL-003 — verified

> if consent is received 35–45 school days before the final instructional day, "the evaluation report...must be completed not later than June 30 of that year" and the ARD meeting "must be held not later than the 15th school day of the following school year." (TEC §29.004(a-1))

### OBL-010 — verified (in part)

> "Before a child is enrolled in a special education program of a school district, the district shall establish a committee" per 20 U.S.C. §1414(d). (TEC §29.005(a))

Texas-specific add: regular-education teacher member must, "to the extent practicable, be a teacher who is responsible for implementing a portion of the child's individualized education program."

Federal floor (member roster) still resides at 34 CFR §300.321; verify in Phase A.2.

### OBL-013 — verified

> "Appropriate state transition planning...must begin for a student not later than when the student reaches 14 years of age." (TEC §29.0111)

Texas exceeds the federal age-16 floor at 34 CFR §300.320(b). Architecture must enforce age 14 trigger for Texas tenants.

### OBL-017 — CHALLENGED

Original framing: "TEA Model IEP Form is the statutory IEP-content floor under TEC §29.0051."

§29.0051 verbatim shows:

> A school district "may use" the form developed by the agency. (TEC §29.0051(c))

The Model Form is **permissive**, not the IEP-content floor. The actual floor is **TEC §29.005(b) + 19 TAC §89.1055**. The Model Form is a TEA-curated compliance vehicle that, when used in full, satisfies those requirements; districts may use any compliant form.

**Architecture implication shift:** the data schema should anchor to §29.005(b) + §89.1055 content list, with the Model Form as one valid presentation of those fields. Schema modeling on Model Form sections directly remains a reasonable starting point but should not be treated as statutory.

### OBL-021 — verified

> "If the child's parent is unable to speak English, the district shall: (1) provide the parent with a written or audiotaped copy...translated into Spanish" or "(2) make a good faith effort" for other native languages. (TEC §29.005(d))

Spanish-mandatory; other-language good-faith. Architecture must store parent language and route the IEP-copy generation accordingly.

### OBL-026 — verified

> "The individualized education program for a student with a visual impairment must include instruction in braille and the use of braille unless the student's admission, review, and dismissal committee determines and documents that braille is not an appropriate literacy medium for the student." (TEC §30.002(f))

ECC — nine areas (TEC §30.002(c)(4)(B)):

1. compensatory skills, such as braille and concept development
2. orientation and mobility
3. social interaction skills
4. career planning
5. assistive technology, including optical devices
6. independent living skills
7. recreation and leisure enjoyment
8. self-determination
9. sensory efficiency

The "four evaluations" framing in earlier TEA TA guidance is not statutory; it appears to be a 19 TAC operational rule (verify in Phase A.1.3). Update OBL-026 framing: braille presumption + 9 ECC areas are statutory; the evaluation set is operational.

### OBL-028 — verified

> "The committee may determine that a behavior improvement plan or a behavioral intervention plan is appropriate" and such plans "shall be included as part of the student's individualized education program." Annual review is required. (TEC §29.005(c))

BIP nests inside the IEP; not a sibling artifact. Annual review tied to IEP cadence.

### OBL-030 — verified

§29.011(a) directs the commissioner to adopt procedures specifying issues an ARD committee must consider and address in a student's IEP. The texas.public.law abstract enumerates 9 issues; the TEA Model Form and earlier TEA TA guide enumerate 10. AMB-009 logs this discrepancy. Trigger from §29.0111 (age 14). Annual review per §29.011(a-1).

### OBL-032 — verified

§28.0211(f-1):

> "The accelerated education plan under Subsection (f) must be documented in writing, and a copy must be provided to the student's parent or guardian."

§28.0211(i), paraphrase:

> "The ARD committee must review the student's participation and progress in accelerated/supplemental instruction at the annual review meeting."

Parameters from §28.0211(a-4): minimum 15 hours (30 if significantly below satisfactory), weekly during school year, individual or ≤4-student group, effective materials, trained personnel under district oversight. Latest amendment HB 1416, 88th Leg., 2023 — supersedes earlier AIP/IPI framing.

### OBL-036 — new

- **Trigger:** authorized written request under §29.022(a-1) (parent of SPED student, board of trustees, governing body, principal, assistant principal, eligible staff member)
- **Actor:** LEA / open-enrollment charter
- **Action:** install and operate video camera with audio in qualifying self-contained SPED classrooms / settings; recordings cover all classroom areas including time-out rooms; bathrooms/changing areas excluded; retain at least 3 months from recording date (extended if incident documented); confidential and access-controlled
- **Window:** continuous once installed; retention floor 3 months
- **Artifact:** video recording; request log; access log
- **Citation:** TEC §29.022 (Video Surveillance of Special Education Settings)
- **Failure mode:** statutory violation; potential complaint to Office of Civil Rights or Disability Rights Texas
- **Status:** **verified-against-primary** — TEC §29.022 retrieved 2026-05-11
- **Notes:** scope-decision needed for v1 case-management — the request right surface and retention compliance may be in scope; the actual camera operation is outside. Not strictly an IEP-content obligation but is a SPED-population-specific statutory artifact.

### OBL-037 — new

- **Trigger:** ARD committee meeting convenes
- **Actor:** LEA / ARD committee
- **Action:** record on the written IEP statement the meeting date, and per committee member: name, position, signature, and an explicit "agreed or disagreed" indication
- **Window:** at the meeting
- **Artifact:** ARD record / IEP cover page
- **Citation:** 19 TAC §89.1055(q): "The written statement of the IEP must document the decisions of the ARD committee with respect to issues discussed at each ARD committee meeting. The written statement must also include: (1) the date of the meeting; (2) the name, position, and signature of each member participating in the meeting; and (3) **an indication of whether the child's parents, the adult student, if applicable, and the administrator agreed or disagreed with the decisions of the ARD committee.**" TEC §29.005(b) is the statutory authority.
- **Failure mode:** procedural violation
- **Status:** **verified-against-primary** — 19 TAC §89.1055(q) primary text retrieved 2026-05-11 from TEA PDF.
- **Notes:** explicit signature ≠ agreement (OBL-035 covers signature-as-attendance for some attendees). The agreed/disagreed indication is a separate required field, distinct from signature. Architecture: each attendee row needs both signature and agree/disagree state.

### OBL-038 — new

- **Trigger:** ARD committee decision-making
- **Actor:** ARD committee
- **Action:** reach decision by agreement; if no agreement, use alternate method provided by TEA; **majority vote may not be used**
- **Window:** at the meeting
- **Artifact:** ARD record / IEP
- **Citation:** TEC §29.005(b) ("Majority vote may not be used")
- **Failure mode:** procedural violation; potential challenge to validity of IEP
- **Status:** **verified-against-primary** — TEC §29.005(b)
- **Notes:** UI constraint. No voting affordance. Consensus-or-alternate-method only. The "alternate method" is set by TEA (currently a 10-school-day recess procedure — see OBL-019).

### OBL-039 — new

- **Trigger:** ongoing; per district
- **Actor:** LEA
- **Action:** designate at least one employee responsible for transition and employment services; facilitate coordination with HHSC, TWC, DSHS, DFPS
- **Window:** continuous
- **Artifact:** district personnel designation record
- **Citation:** TEC §29.011(b)
- **Failure mode:** statutory violation; potential gap in transition services
- **Status:** **verified-against-primary** — TEC §29.011(b)
- **Notes:** the district designee is a real role with statutory function. Architecture: the persona/role enumeration should include "district transition designee" (distinct from case manager). May overlap with case manager in small districts.
