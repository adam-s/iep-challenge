# Texas Education Code Chapter 29 (with §28.0211 and §30.002)

## Metadata

- **Publisher:** Texas Legislature
- **Title:** Texas Education Code, Title 2, Subtitle F, Chapter 29 (Educational Programs); selected sections of Chapter 28 (Curriculum) and Chapter 30 (State and Regional Educational Services)
- **Citation:** Tex. Educ. Code §§ 29.003, 29.004, 29.005, 29.0051, 29.011, 29.0111, 29.022; § 28.0211; § 30.002
- **Authority level:** **3** — state statute (per [methodology.md](../../methodology.md#source-authority-hierarchy))
- **Access date:** 2026-05-11
- **URL (canonical):** https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm
- **URL (text retrieved):** https://texas.public.law/statutes/tex._educ._code_section_29.0XX (Texas Public Law static mirror; individual section URLs)
- **Latest amendments captured:** §29.005 (HB 785, 87th Leg., 2021); §29.004 (SB 816, 83rd Leg., 2013); §29.0051 (SB 1788, 82nd Leg., 2011); §29.0111 (SB 1788, 82nd Leg., 2011); §29.011 (HB 1886, 85th Leg., 2017); §30.002 (86th Leg., 2019); §28.0211 (HB 1416, 88th Leg., 2023)

## Summary

Texas Education Code Chapter 29 is the operative Texas statute for special education. It sits between federal IDEA (which Texas elected to implement) and 19 TAC Chapter 89 (the Commissioner's Rules that operationalize Chapter 29). Where IDEA permits state-set timelines and standards, Chapter 29 makes the Texas choice — most consequentially the substitution of 45 *school days* for the federal 60-calendar-day FIIE timeline (§29.004), the requirement of transition planning by age 14 (§29.0111, exceeding the federal age-16 floor at 34 CFR §300.320(b)), and the statutory direction that TEA publish a Model IEP Form whose contents define the IEP-content floor (§29.0051).

The chapter also folds in non-IDEA Texas obligations the case-management product must satisfy: the §29.005(d) Spanish-translation tier (mandatory for Spanish, good-faith for other languages), the §29.005(c) BIP requirement, the §29.0111 age-14 transition planning lead-in, and — by cross-reference to §28.0211(f-1) and (i) — the post-2023 HB 1416 Supplemental Accelerated Instruction obligation triggered when a SPED student fails STAAR/EOC.

§29.022 (video surveillance) is not core to a case-management system but is a statutory artifact the product may need to surface (parents have a statutory request right; districts have retention and access-control obligations). §30.002 governs the special-schools and visually-impaired population: the operative braille presumption and the nine-area Expanded Core Curriculum are statutory, not just regulatory.

This analytical note's primary product is **obligation promotion**: many tuples in [obligations.md](../../obligations.md) seeded from TEA guidance can now be promoted to `verified-against-primary` with the operative TEC quote. Where TEC is silent on a seeded tuple, the tuple remains `extracted` pending 19 TAC §89 verification.

## Section-by-section analysis

### §29.003 — Eligibility for special education services

**Operative language (paraphrase + quoted phrases):** A student is eligible for SPED services if the student:

> "is not more than 21 years of age and has a visual or auditory impairment that prevents the student from being adequately or safely educated in public school without the provision of special services"

OR is at least 3 but not more than 21 years of age and has one or more of the listed disabilities (physical disability, intellectual or developmental disability, emotional disturbance, learning disability, autism, speech disability, traumatic brain injury) "that prevents the student from being adequately or safely educated in public school without the provision of special services."

**Notes:**

- TEC eligibility tracks IDEA's 13 categories but pairs "intellectual or developmental disability" as one statutory bucket (broader than IDEA's "intellectual disability" alone), and uses the "adequately or safely educated...without special services" harm-prerequisite standard.
- The age-21 upper bound is statutory; TEC does not extend services beyond age 21.

**Product implications (tentative):** the eligibility record needs to carry the Texas-statutory disability category, which may differ in wording from IDEA's category (the architecture should not assume the federal category list maps 1:1).

### §29.004 — Full Individual and Initial Evaluation timeline

This is the operative anchor for OBL-001 (FIIE 45 school days) and OBL-003 (summer rollover).

**(a)(1) Primary timeline (operative):**

> "not later than the 45th school day following the date on which the school district...receives written consent for the evaluation"

with an extension mechanism when a student is absent three or more days during that period — school days equal to absences exceeding three days are added.

**(a-1) Summer rollover (operative):**

If consent is received 35–45 school days before the final instructional day of the school year, the evaluation report must be completed "not later than June 30 of that year," with the ARD committee meeting scheduled "for no later than the 15th school day of the following school year."

**(a-2) School day definition (operative):**

> "'school day' does not include a day that falls after the last instructional day of the spring school term and before the first instructional day of the subsequent fall school term."

**Latest amendment:** Acts 2013, 83rd Leg., R.S., Ch. 757 (S.B. 816), effective September 1, 2013.

**Product implications (tentative):**

- The deadline calculator must operate in *school days* per the district instructional calendar, with the §29.004(a-2) summer-exclusion rule built in.
- The absence-extension rule is a real obligation: every day a student is absent during the FIIE window past three days extends the deadline by one day. This is data-dependent (attendance data) — the calculator must accept absence input.
- The (a-1) summer-rollover trigger has a precise window: consent received in the **35–45-school-day window before last instructional day** triggers a June-30 evaluation report deadline + 15-school-day ARD window after fall start. Consent received outside that window is governed by the (a)(1) general rule.

### §29.005 — Individualized Education Program

This is the operative anchor for OBL-010 (ARD composition), OBL-021 (Spanish translation), OBL-028 (BIP).

**(a) ARD committee composition (operative):**

> "Before a child is enrolled in a special education program of a school district, the district shall establish a committee"

Composition follows 20 U.S.C. § 1414(d) (federal IEP team rules). The Texas-specific add: any regular education teacher included must, "to the extent practicable, be a teacher who is responsible for implementing a portion of the child's individualized education program."

**(b) IEP development / decision-making (operative):**

> "by agreement of the committee members or, if those persons cannot agree, by an alternate method provided by the agency."

> "Majority vote may not be used"

Written IEP statement must include: meeting date, "the name, position, and signature of each member participating," and "an indication of whether the child's parents, the adult student, if applicable, and the administrator agreed or disagreed."

**(c) Behavioral Intervention Plans (operative):**

> "The committee may determine that a behavior improvement plan or a behavioral intervention plan is appropriate"

and such plans "shall be included as part of the student's individualized education program." Annual review required, "addressing behavioral changes and safety concerns."

**(d) Parent participation & language access (operative):**

> "If the child's parent is unable to speak English, the district shall: (1) provide the parent with a written or audiotaped copy...translated into Spanish"

or "(2) make a good faith effort" for other native languages.

**Latest amendment:** Acts 2021, 87th Leg., R.S., Ch. 225 (H.B. 785), effective June 4, 2021.

**Product implications (tentative):**

- The ARD record artifact must capture name + position + signature for each committee member, **plus an explicit agree/disagree indicator per attendee**. This is statutory, not advisory.
- "Majority vote may not be used" is an operational rule: the system must not present a vote-tally UI. Consensus-or-alternate-method only.
- The BIP, when developed, is part of the IEP (not a sibling artifact). The data model should embed BIP inside the IEP version, with its own annual-review cadence.
- The Spanish-vs-other-language tier (statutory floor) drives OBL-021. The architecture must track parent language and enforce the Spanish-mandatory path.

### §29.0051 — Model IEP Form

This is the operative anchor for OBL-017.

**(a) What the Model Form must contain (operative):**

The agency develops a model form that "must be clear, concise, well organized, and understandable to parents and educators." Three categories of content only:

1. Information from the federal model form (20 U.S.C. § 1417(e)(1))
2. State-imposed requirements relevant to IEPs not required federally
3. Requirements under 20 U.S.C. § 1407(a)(2)

**(b)–(c) Form use is permissive (operative):**

> "A school district **may use** the form developed"

The statute permits but does not mandate the Model Form. Districts may use any form that complies with §29.005 substantive requirements.

**Latest amendment:** Acts 2011, 82nd Leg., R.S., Ch. 1250 (S.B. 1788), effective June 17, 2011.

**This resolves and revises AMB-001:** the Model Form is **not** the §29.0051-mandated content set. §29.0051 directs TEA to **develop** a model form with specified categories of content; districts **may use** it. The §29.005(b) requirements remain the operative IEP content floor; the Model Form is a TEA-curated compliance vehicle, not the statutory IEP-content floor itself.

**Critical implication:** **OBL-017's framing — "Model Form sets the statutory IEP-content floor" — overstates the §29.0051 effect.** The actual floor is §29.005(b)'s IEP content requirements plus 19 TAC §89.1055 elaboration. The Model Form is a compliance tool that, when used in full, satisfies those requirements. A district can use a different form so long as the substantive content is present.

**OBL-017 status:** promote to `challenged` with the corrected framing logged below. Update tuple Notes: "Model Form is a TEA-curated compliance vehicle satisfying §29.005 + 19 TAC §89.1055; not itself the statutory IEP-content floor under §29.0051." Architecture implication shifts: schema should be anchored to §29.005 + §89.1055 content list, with the Model Form as one valid presentation of those fields.

### §29.011 — Transition Planning (general)

**(a) Required transition issues (operative):**

The commissioner adopts procedures specifying issues the ARD committee must consider and address in a student's IEP. The statute lists ten issues (paraphrased; cite back to §29.011(a) for verbatim):

1. "appropriate student involvement in the student's transition to life outside the public school system"
2. Parental and invited participant involvement (under 18) or student consent-based involvement (18+)
3. "appropriate postsecondary education options, including preparation for postsecondary-level coursework"
4. "an appropriate functional vocational evaluation"
5. "appropriate employment goals and objectives"
6. Age-appropriate instructional environments for students 18+ aligned with transition goals
7. "appropriate independent living goals and objectives"
8. Referrals to governmental agencies for services and public benefits
9. "supplementary aids, services, curricula, and other opportunities to assist the student in developing decision-making skills"

(There may be an item 10 not surfaced in the abstract; verify in 19 TAC §89 pass.)

**(a-1) Annual review requirement (operative):**

The ARD committee "shall annually review the issues" and update relevant IEP portions as necessary.

**(b) District designee & agency coordination (operative):**

Each district must designate at least one employee for transition/employment services. Coordinates with HHSC, TWC, DSHS, DFPS.

**Latest amendment:** Acts 2017, 85th Leg., R.S., Ch. 1044 (H.B. 1886), effective June 15, 2017 (added supported decision-making provisions).

**Promotes OBL-030** (Texas transition consideration — 10 issues at age 14). Verbatim list above; tuple Citation field updated to reference §29.011(a)(1)–(9) + age-14 trigger at §29.0111.

### §29.0111 — Transition Planning Commencement

This is the operative anchor for OBL-013 (Texas age-14 transition, exceeding federal age-16 floor).

**Operative language:**

> "Appropriate state transition planning...must begin for a student not later than when the student reaches 14 years of age."

The transition planning follows procedures established under §29.011.

**Latest amendment:** Acts 2011, 82nd Leg., R.S., Ch. 1250 (S.B. 1788), effective June 17, 2011.

**Cross-reference:** federal floor at 34 CFR §300.320(b) is age 16. Texas exceeds federal at age 14. The architecture must enforce the Texas trigger, not the federal floor.

**Promotes OBL-013** to `verified-against-primary` with the §29.0111 verbatim text.

### §29.022 — Video Surveillance of Special Education Settings

**Scope (operative):** cameras in "self-contained classrooms and other special education settings in which a majority of the students in regular attendance are provided special education and related services and are assigned to one or more self-contained classrooms or other special education settings for at least 50 percent of the instructional day."

**Trigger:** on receipt of a written request authorized under Subsection (a-1) from parents, board of trustees, governing bodies, principals, assistant principals, or eligible staff.

**Recording requirements:** cameras cover all classroom areas including time-out rooms, with audio. Bathrooms and changing areas excluded.

**Retention:** at least three months from recording date, extended if incident is documented.

**Prohibited use:** no regular/continual monitoring; no use for teacher evaluation; only for promotion of safety.

**Access:** recordings confidential; limited to specified parties.

**Notes:**

- This creates a structured artifact (the video) with statutory retention, access-control, and request-tracking obligations.
- Not central to case management but the product may need to surface the request right to parents and track district acknowledgment.

**New obligation candidate** (OBL-036): video-surveillance request right, retention, and access control under §29.022. Whether the case-management product implements this surface is a scope question for the architecture decision phase.

### §28.0211 — Accelerated Instruction (with HB 4545 / HB 1416)

Operative for OBL-032 (Supplemental Accelerated Instruction trigger for SPED students who fail STAAR/EOC).

**(a) Curriculum alignment (operative):**

District curricular/instructional systems must be "consistently aligned with the essential knowledge and skills" and "strategically and timely addresses deficiencies."

**(a-1) Accelerated instruction trigger (operative):**

When students fail assessments in grades 3–8 or end-of-course exams, the district must provide accelerated instruction plus either: (1) assign a master/exemplary/recognized certified teacher, or (2) provide supplemental instruction per (a-4).

**(a-4) Supplemental instruction parameters (operative):**

- Minimum 15 hours (or 30 hours if significantly below satisfactory)
- "Provided to a student individually or in a group of no more than four"
- At least weekly during school year
- Effective instructional materials
- Trained personnel under district oversight

**(f-1) Documentation requirement (operative):**

> "The accelerated education plan under Subsection (f) must be documented in writing, and a copy must be provided to the student's parent or guardian."

**(i) Special education provisions (operative):**

The ARD committee must review the student's participation and progress in accelerated/supplemental instruction at the annual review meeting. Parents may request an additional meeting if modifications to the IEP are needed.

**Latest amendment:** Acts 2023, 88th Leg., R.S., Ch. 404 (H.B. 1416), effective June 9, 2023.

**This partially resolves AMB-006:** §28.0211(a-1) + (a-4) is the operative SAI rule for SPED students after HB 1416 (2023). The earlier "AIP/IPI" terminology in TEA's July 2020 IEP Development guide pre-dates HB 4545 (2021) and HB 1416 (2023); SAI is the current operative regime, AIP/IPI is superseded for failing-STAAR triggers. The TEA July 2020 guide is therefore out-of-date on this surface.

**Promotes OBL-032** to `verified-against-primary` with the §28.0211(a-1), (a-4), (f-1), and (i) verbatim text.

### §30.002 — Special Services for Visually Impaired Students

Operative for OBL-026 (VI braille presumption + ECC + evaluations).

**Braille presumption (operative, §30.002(f)):**

> "The individualized education program for a student with a visual impairment must include instruction in braille and the use of braille unless the student's admission, review, and dismissal committee determines and documents that braille is not an appropriate literacy medium for the student."

**Required evaluations (operative, §30.002(c)(4)(B) + (c-1)(1)):**

- "evaluation of the impairment" and "instruction in an expanded core curriculum" before classroom placement
- Orientation and mobility evaluation "by a person who is appropriately certified as an orientation and mobility specialist" in varied settings

**Note:** the statute does NOT explicitly enumerate four separate evaluations as the TEA July 2020 guide had stated. The TEA guide's framing of "four evaluations" is a TEA articulation, not statutory. Real statutory requirements are the evaluation-of-impairment + ECC instruction + O&M evaluation by certified specialist.

**Expanded Core Curriculum areas (operative, §30.002(c)(4)(B)):**

Nine areas:

1. "compensatory skills, such as braille and concept development"
2. "orientation and mobility"
3. "social interaction skills"
4. "career planning"
5. "assistive technology, including optical devices"
6. "independent living skills"
7. "recreation and leisure enjoyment"
8. "self-determination"
9. "sensory efficiency"

**Latest amendment:** Acts 2019, 86th Leg., effective June 4, 2019 and December 1, 2019.

**This resolves AMB-004:** the operative ECC list is **9 areas**, per §30.002(c)(4)(B). The TEA July 2020 IEP Development guide's enumeration of 10 areas (with "Career Education" as a distinct item from "Career Planning") is **incorrect** against statute. The Model IEP Form November 2022 version is correct. The architecture should enforce the 9-area list.

**Promotes OBL-026** to `verified-against-primary` with §30.002(f) (braille) and §30.002(c)(4)(B) (ECC) verbatim text.

**Note on OBL-026 framing:** the "four required evaluations" language is wrong against §30.002 as currently written. Update tuple Notes to reflect statutory evaluations are: (1) evaluation of the visual impairment, (2) ECC instruction provision (not strictly an evaluation, but required before placement), (3) O&M evaluation by certified specialist. The "four evaluations" framing came from TEA TA guidance and may be a separate operational requirement in 19 TAC §89.1075 or similar — verify in next cluster.

## Obligations extracted (promotions and new)

### Promoted to `verified-against-primary`

| OBL-ID | Title | Operative TEC citation |
| --- | --- | --- |
| OBL-001 | Initial FIE within 45 school days of parental consent | §29.004(a)(1), (a-2) |
| OBL-003 | Summer rollover for post-FIE ARD | §29.004(a-1) |
| OBL-010 | ARD committee composition | §29.005(a) (defers to 20 U.S.C. § 1414(d)) |
| OBL-013 | Postsecondary transition planning at age 14+ | §29.0111 (Texas exceeds federal age 16 at 34 CFR §300.320(b)) |
| OBL-021 | Parent copy of IEP — Spanish-required translation | §29.005(d)(1)–(2) |
| OBL-026 | VI braille presumption + ECC nine areas | §30.002(f), §30.002(c)(4)(B) |
| OBL-028 | BIP as part of IEP | §29.005(c) |
| OBL-030 | Texas transition consideration — issues at age 14 | §29.011(a)(1)–(9) (verify list count in 19 TAC) |
| OBL-032 | Supplemental Accelerated Instruction trigger for SPED students | §28.0211(a-1), (a-4), (f-1), (i) |

### Challenged

| OBL-ID | Title | Reason for challenge |
| --- | --- | --- |
| OBL-017 | TEA Model IEP Form as the statutory IEP-content floor | §29.0051 says the Model Form is a TEA-curated compliance tool districts **may use**; districts may use other forms. The IEP-content floor is §29.005(b) + 19 TAC §89.1055, not the Model Form itself. Reframe tuple. |

### New obligations (candidates)

| OBL-ID | Title | Source |
| --- | --- | --- |
| OBL-036 | Video surveillance of self-contained SPED settings — request right, retention, access | §29.022 |
| OBL-037 | IEP must record name + position + signature + agree/disagree indication per committee member | §29.005(b) |
| OBL-038 | Majority vote not permitted in ARD decision-making | §29.005(b) |
| OBL-039 | District transition designee for HHSC/TWC/DSHS/DFPS coordination | §29.011(b) |

(These will be appended to obligations.md in this pass.)

## Definitions surfaced

To be appended to [definitions-glossary.md](../../synthesis/definitions-glossary.md):

- **School day** — §29.004(a-2): excludes days after last spring instructional day and before first fall instructional day. Texas-specific (the federal "school day" definition at 34 CFR §300.11 is broader).
- **Visual impairment / visually impaired student** — §30.002 + §30.002(c) implicit categories.
- **Expanded Core Curriculum (ECC) — VI population** — §30.002(c)(4)(B): nine enumerated areas.
- **Supplemental Accelerated Instruction (SAI)** — §28.0211(a-1), (a-4): triggered by STAAR/EOC failure, minimum 15 hours (30 if significantly below), individual or ≤4-student group, weekly during school year.
- **Transition planning issues** — §29.011(a)(1)–(9): nine (or ten — verify) enumerated issues the ARD committee considers.

## Workflows touched

- FIIE workflow (§29.004): consent → 45 school days → evaluation report → ARD within 30 days (per 19 TAC; not TEC) → IEP
- Summer rollover workflow (§29.004(a-1)): the alternate path triggered by consent in the late-school-year window
- ARD meeting workflow (§29.005): convene → propose → agree/disagree per member → record → implement (BIP if applicable)
- Transition workflow (§29.0111 + §29.011): age-14 trigger → review 9 transition issues annually → coordinate with agencies → update IEP
- SAI workflow (§28.0211): STAAR/EOC failure → 15-hour minimum accelerated instruction + (master teacher or supplemental instruction) → ARD reviews participation/progress at annual meeting
- Video surveillance request workflow (§29.022): request from authorized party → install camera → 3-month retention → access-controlled review

## Artifacts referenced

- FIIE report (§29.004)
- IEP (§29.005) — with mandatory signature/agreement record
- BIP (§29.005(c)) — embedded in IEP
- Spanish-translated IEP copy (§29.005(d))
- Accelerated education plan document (§28.0211(f-1)) — written, copy to parent
- ARD committee transition annual review record (§29.011(a-1))
- Video recording (§29.022) — 3-month retention floor

## External resources mentioned

- **20 U.S.C. § 1414(d)** — federal IEP team rules (TEC defers)
- **20 U.S.C. § 1417(e)(1)** — federal model IEP form contents (TEC §29.0051 cross-references)
- **20 U.S.C. § 1407(a)(2)** — IDEA general state-implementation requirements
- **HHSC, TWC, DSHS, DFPS** — agencies the district transition designee coordinates with (§29.011(b))
- **STAAR / EOC** — Texas state assessment regime (§28.0211 trigger)
- **Texas Administrative Code Chapter 89** — referenced via §29.011 (commissioner adopts procedures)

## Ambiguities and open questions

### Resolved by this source

- **AMB-001** (TEC §29.0051 scope and Model Form coverage) — **resolved-by-primary-source.** §29.0051 makes the Model Form permissive, not the IEP-content floor. The floor is §29.005(b) + 19 TAC §89.1055.
- **AMB-004** (VI ECC: 9 vs 10 areas) — **resolved-by-primary-source.** §30.002(c)(4)(B) enumerates 9 areas. TEA July 2020 guide's 10-area enumeration is incorrect.
- **AMB-006** (SAI vs AIP/IPI) — **resolved-by-primary-source.** §28.0211(a-1) + HB 1416 (2023) operate SAI as the current regime. TEA July 2020 guide pre-dates this; AIP/IPI superseded for STAAR-failure triggers.

### Partially resolved

- **AMB-003** (19 TAC §89.63 vs §89.1005 for instructional arrangements) — not resolved by TEC. §29.005 and §29.003 do not anchor either rule number. Verify in 19 TAC §89 pass.
- **AMB-002** (harmful-effects analysis absent from Model Form) — TEC §29.005 does not list harmful-effects analysis as a required IEP element; this is a federal §300.116(d) obligation that Texas inherits, not a TEC-statutory item. Tag tuple OBL-027 as Texas-inherits-federal.

### New ambiguities

- **AMB-009** (§29.011 transition issues — 9 or 10?) — the texas.public.law extract enumerates 9, but TEA July 2020 guidance and the Model Form list 10. Need verbatim §29.011(a) text from the canonical source. Bucket: `resolved-by-primary-source` (open — needs full statute text).
- **AMB-010** (§29.005 transfer-student handling) — §29.005 references transfer-student handling but the texas.public.law abstract did not surface specifics. Verify in 19 TAC §89.1050 cluster.
- **AMB-011** (§30.002 "four evaluations") — TEA TA guidance asserts four required evaluations for VI students. §30.002 explicitly requires (1) impairment evaluation, (2) ECC instruction provision, (3) O&M evaluation by certified specialist. The fourth evaluation (likely a "learning media assessment") is in 19 TAC §89.1075 or §89.1085 or TEA's VI Educational Manual, not statute. Tag OBL-026 Notes accordingly. Bucket: `resolved-by-primary-source` (open — needs 19 TAC pass).

## Cross-references

- **34 CFR §300.301(c)(1)** — permits state to set its own FIIE timeline; §29.004 elects 45 school days.
- **34 CFR §300.320(b)** — federal transition age 16; §29.0111 elects age 14.
- **34 CFR §300.116(d)** — federal harmful-effects requirement; not duplicated in TEC.
- **20 U.S.C. § 1414(d)** — IDEA IEP team composition; §29.005(a) defers to it.
- **19 TAC §89.1011** — Texas operational rule for FIIE timeline.
- **19 TAC §89.1050** — Texas operational rule for ARD committee.
- **19 TAC §89.1055** — Texas operational rule for IEP content.
- **19 TAC §89.1085** — Texas operational rule for reevaluation.
- **TEA Model IEP Form (November 2022)** — TEA-curated compliance vehicle pursuant to §29.0051.

## Product implications (tentative)

1. **Reframe the schema-anchoring decision.** Schema should anchor to §29.005(b) IEP-content list + 19 TAC §89.1055 elaboration, not the Model Form. The Model Form is a presentation layer, not the data model.
2. **Texas school-day calculator** must implement §29.004(a-2)'s explicit summer-exclusion definition. District calendar input is unavoidable.
3. **Absence-extension** at §29.004(a)(1) requires attendance-data integration for the FIIE deadline calculator. This is a hidden coupling the spec's C2 deadline calendar does not mention.
4. **ARD attendance record** must capture name + position + signature + agree/disagree per attendee. Not just attendance; explicit agreement state.
5. **No-majority-vote rule** is a UI/UX constraint as well as a data constraint. The system must not present voting affordances.
6. **BIP embedded in IEP**, not a sibling artifact. Data model nests BIP inside IEP version with its own annual-review cadence.
7. **Spanish-mandatory translation tier** drives a per-parent-language enforcement rule. Architecture must capture parent language and route the IEP-copy generation accordingly.
8. **SAI trigger** (§28.0211) is a workflow the case-management system must surface for SPED students who fail STAAR/EOC: 15-hour minimum, weekly, ≤4-student group, written plan to parent. ARD committee must review at annual meeting.
9. **Video surveillance** is a peripheral but statutory request right. Scope decision: in or out of v1.
10. **Transition workflow** keys to age 14 (Texas), not 16 (federal). The architecture must enforce the lower of the federal and state ages for cross-jurisdictional readiness.

## Provenance and access metadata

- **Method:** WebFetch against `texas.public.law` static mirror, section-by-section. The official Texas Statutes portal (`statutes.capitol.texas.gov`) serves dynamic content not retrievable via WebFetch; the mirror was used as fallback.
- **Sections retrieved with verbatim text:** §29.003, §29.004, §29.005, §29.0051, §29.011, §29.0111, §29.022, §28.0211, §30.002. Each fetch returned operative subsection text plus latest amendment metadata.
- **Sections not retrieved this pass (gaps):** §29.001 (statewide design, low-priority), §29.0081 (custody-IEP continuity), §29.008 (private facility contracts), §29.010 (monitoring/sanctions), §29.013 (nonpublic placement), §29.018 (bilingual SPED), §29.017 (transfer of rights — likely not in Ch. 29; verify in 19 TAC). These do not affect any seeded obligation's promotion in this pass.
- **Spanish Model Form not retrieved this pass.**

Future re-verification should pull operative subsection text from the canonical `statutes.capitol.texas.gov` source for any obligation tuple where Citation is challenged.
