# TEA Model Individualized Education Program (IEP) Form

## Metadata

- **Title:** Individualized Education Program (IEP) Model Form
- **Publisher:** Texas Education Agency (TEA), Division of Special Education
- **Date / version:** No revision date is printed on the form itself. The TEA IEP Model Form portal page describes the form as posted "by December 1, 2011" pursuant to SB 1788 (82nd Legislature). The companion *Guidance for the IEP Model Form* is dated **November 2022** (PDF cover and "Copyright © 2022. Texas Education Agency All Rights Reserved." footer, p. 1). The Model IEP Form's most recent observed publication file is `model-iep-form-english.pdf` hosted under `tea.texas.gov/academics/special-student-populations/review-and-support/`. The form's internal citations include 19 TAC §104.1001(f)(5) (Supplemental Accelerated Instruction, §XXVI), which is a relatively recent Texas rule (HB 4545 / 87th Legislature, 2021), suggesting the live form has been revised at least through 2022. **No 2025–2026 revision has been located online.** Citation pattern and content match the November 2022 Guidance; treat the current form as the November-2022-aligned version unless TEA posts a newer one.
- **URLs:**
  - Form (English PDF): https://tea.texas.gov/academics/special-student-populations/review-and-support/model-iep-form-english.pdf
  - Form portal page: https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/iep-model-form
  - Form (English Word): served from `/media/333431` on the portal page
  - Form (Spanish PDF): https://tea.texas.gov/sites/default/files/model-iep-form-spanish.pdf (per WebSearch result; not retrieved this pass)
  - Form (Spanish Word): served from `/media/333436` on the portal page
  - Guidance (November 2022 PDF): https://fw.escapps.net/sites/default/files/custom/directory1/Guidance%20for%20the%20IEP%20Model%20Form.pdf
  - ESC18 Legal Framework Model IEP Form document handle: http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1187
  - ESC18 Legal Framework Guidance for Model IEP Form document handle: http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1511
- **Local copies:**
  - `/tmp/tea-model-iep/model-iep-form-english.pdf` — 392 KB, retrieved 2026-05-11 via WebFetch
  - `/tmp/tea-model-iep/model-iep-form-english.txt` — 488 lines, `pdftotext -layout`
  - `/tmp/tea-model-iep/guidance-for-iep-model-form.pdf` — 857 KB, retrieved 2026-05-11 via WebFetch
  - `/tmp/tea-model-iep/guidance-for-iep-model-form.txt` — 1,773 lines, `pdftotext -layout`
- **Length:** Model IEP Form — approximately 19 pages of structured form content (no printed page numbers on the form itself; sections I–XXVI). Guidance document — 44 pages (printed footer "Page N | 44").
- **Type:** State-published model form (Texas Education Agency artifact) operationalizing the statutory IEP-content floor under Tex. Ed. Code §29.0051.
- **Authority level:** **6** (TEA technical assistance/published artifact) on the [methodology.md](../../methodology.md#source-authority-hierarchy) hierarchy. The form is TEA's articulation of what must be in an IEP under federal and Texas law; the *content* the form requires is anchored in federal regulations (34 CFR Part 300), Texas statute (TEC Ch. 29, Ch. 30), and Texas administrative code (19 TAC Ch. 89, Ch. 101, Ch. 104). The form itself is not the operative law — but it is **statutorily prescribed by TEC §29.0051** as the optional model containing only what is required (the "content floor" property). Obligations sourced here are tagged `extracted`; promote to `verified-against-primary` only after locating the underlying statute, regulation, or administrative-code section quoted on the form.
- **Disclaimer (verbatim, from the form, p. 1):**
  > "While the use of the model IEP form provides a record of the program that the local educational agency must implement for an individual student, it does not necessarily document the processes that ARD committees must use to develop an IEP. Local educational agencies are required to maintain records to show compliance with federal program requirements under 34 CFR §76.731 of the Education Department General Administrative Regulations (EDGAR). Therefore, ARD committees must ensure that they document in sufficient detail their compliance with the requirements for developing, reviewing, and revising IEPs."
- **Access date:** 2026-05-11

---

## Summary

The TEA Model IEP Form is the **statutory IEP-content floor** for Texas — the artifact TEA is required by Tex. Ed. Code §29.0051 to develop and publish, containing "only information found in the federal model IEP form (i.e., the list of essential components in 34 Code of Federal Regulations (CFR) §300.320) and in any state-imposed requirements relevant to an IEP that are not required under federal law" (form, p. 1). Use of the form itself is **optional**; the content it specifies is **not** — any IEP developed in Texas, regardless of vendor, district template, or workflow, must include the field-content represented in this form to be compliant. Districts may extend with locally chosen fields (TEA's IEP Development guidance and many vendor templates do), but the floor cannot be reduced.

The form is structured into two strict tiers. **Sections I through XVI** are mandatory in every IEP for every student with a disability (the federal-floor IEP plus Texas-specific procedural elements: meeting participants signature block, indication of agreement/disagreement, statement of disagreement, decisions documentation). **Sections XVII through XXVI** are conditional supplements completed only when the corresponding trigger applies — transition (age 14+ state / 16+ federal), transfer of rights (one year before 18), visual impairment, transportation as a related service, ESY services, autism eligibility, residential placement, TSBVI/TSD placement, BIP, and supplemental accelerated instruction (post-STAAR-failure under HB 4545).

The form is intentionally minimal. It does **not** include fields TEA monitoring may expect to see in a district's IEP — for example, the form omits documentation of ARD-committee consideration of the §300.324 "special factors" (limited English proficiency, communication needs, assistive technology, behavior impeding learning, braille). The form's introduction explicitly says: "the form does not include some of the information typically found in IEP forms used across the state. For instance, the model IEP form does not include information documenting the admission, review, and dismissal (ARD) committee's consideration of the 'special factors' in 34 CFR §300.324" (form, p. 1). This is load-bearing for the case-management product: the **Model Form is the floor, not the ceiling**. A system that captures only the Model Form's fields will satisfy §29.0051 but may still fail TEA monitoring or due-process scrutiny on additional 19 TAC §89.x requirements (the special-factors consideration record is the canonical example).

For this research workspace, the form serves four purposes simultaneously: (a) it is the **schema** for the IEP data model; (b) it is the **enumeration** of conditional supplements that the system must expose based on student attributes (autism eligibility, VI eligibility, age, residential placement, etc.); (c) it is a **citation index** — each section header carries explicit statutory and regulatory citations (TEC, 19 TAC, 34 CFR) that anchor the obligation back to primary law; and (d) it is the **floor against which "Texas-aligned" IEP software must be measured** in any competitive analysis.

This note walks every field on the form in source order, captures the field type and required/conditional status, traces the underlying primary-law citation provided by the form itself, and records data-model implications for the case-management system.

---

## Section-by-section analysis

### Cover / Front Matter

The form's cover content (p. 1) consists of four narrative paragraphs that establish the form's statutory basis, scope, and structure. Verbatim:

> "This model individualized education program (IEP) form is posted by the Texas Education Agency (TEA) in compliance with Texas Education Code (TEC) §29.0051, which requires TEA to develop an optional model IEP form that includes only information found in the federal model IEP form (i.e., the list of essential components in 34 Code of Federal Regulations (CFR) §300.320) and in any state-imposed requirements relevant to an IEP that are not required under federal law." — form, p. 1

> "Because the model IEP form cannot include any information not required by federal law or a state-imposed requirement, the form does not include some of the information typically found in IEP forms used across the state. For instance, the model IEP form does not include information documenting the admission, review, and dismissal (ARD) committee's consideration of the 'special factors' in 34 CFR §300.324 when developing the IEP. School districts and charter schools, however, may use the model IEP form in part or in whole and may adapt its contents to forms and/or programs in use at the local level." — form, p. 1

> "Sections 'I' through 'XVI' of the model IEP form contain the components that must be included in the IEPs of all students with disabilities. Sections 'XVII' through 'XXVI' address supplemental areas that are to be completed as applicable. A companion document to the model IEP form titled Guidance for the Model Individualized Education Program (IEP) Form will soon be available in the 'Documents' section of the The Legal Framework for the Child-Centered Special Education Process, found at http://framework.esc18.net/display/Webforms/LandingPage.aspx." — form, p. 1

> "While the use of the model IEP form provides a record of the program that the local educational agency must implement for an individual student, it does not necessarily document the processes that ARD committees must use to develop an IEP. Local educational agencies are required to maintain records to show compliance with federal program requirements under 34 CFR §76.731 of the Education Department General Administrative Regulations (EDGAR). Therefore, ARD committees must ensure that they document in sufficient detail their compliance with the requirements for developing, reviewing, and revising IEPs." — form, p. 1

**Architectural reading:** the case-management system stores both the form-content (what the IEP says) and process-documentation (how the ARD committee got there). The Model Form anchors the former; the latter is governed by EDGAR §76.731 and is satisfied by the system's broader audit/event trail (meeting recordings, draft history, decision rationale, parent-communication log).

### DATE OF MEETING (header field above Section I)

- **Field name:** "DATE OF MEETING"
- **Field type:** date
- **Required vs. conditional:** required for every IEP
- **Citation on the form:** **TEC §29.005(b-1)(1)**
- **Data-model implication:** the IEP record stores a `meeting_date` field, separate from `iep_effective_start` / `iep_effective_end`. An IEP is anchored to a specific ARD meeting; multiple amendments without a meeting (see OBL-020) are anchored to a parent-LEA-agreement date, not a meeting date.

### Section I — STUDENT IDENTIFYING INFORMATION

- **Section header label on form:** "I. STUDENT IDENTIFYING INFORMATION"
- **Section text (verbatim, form):**
  > "The school district may include in this section student identifying information (such as name, address, date of birth, etc.)."
- **Field type:** free-form narrative; no enumerated subfields on the form.
- **Required vs. conditional:** **NOT mandated by federal or state law** in any specific shape. Guidance, p. 3: "There are no legal requirements mandating the information that must be included in Section I. Therefore, this section may include any information that would assist school personnel in identifying the student."
- **Suggested fields enumerated in the Guidance (p. 3) as district-discretion examples:**
  - Student Name
  - Gender
  - ID Number
  - Address
  - Date of Birth
  - Grade
  - Disability
  - Parent(s) Name
  - Parent Contact Information
  - Campus Name
  - District Name
  - Other Information
- **Underlying citation:** none operative on the form. The Guidance explicitly tags this as discretionary.
- **Data-model implication:** the system models student identifying information **outside the IEP entity** (in the student/enrollment record) and references it into IEP documents. Storing identifying information inside each IEP version invites de-duplication errors and FERPA-exposure surface area. The IEP renderer projects the current identifying fields into Section I at render time.

### Section "Duplicate sections II – VII, as needed." instruction (form)

A page-level instruction on the form (between Section I and Section II) reads: **"Duplicate sections II – VII, as needed."** This is a load-bearing structural statement. Sections II through VII form a **repeating goal-and-services block** — there is one block per annual-goal area, and there can be many.

- **Architectural implication:** the IEP-content data model does not have a single global PLAAFP, single global goal, or single services list. It has a `goal_area[]` array, with each element containing (II) the goal area, (III) PLAAFP narrative scoped to that area, (IV) measurable annual goal(s), (V) progress-measurement method, (VI) benchmarks/objectives (conditional on alternate-assessment participation), and (VII) the service-spec table scoped to that goal. This contradicts a "one-PLAAFP-per-student" or "one-services-table-per-IEP" data shape that some vendor systems use; the Texas Model Form structurally anchors services to the goal they support. This is a stronger structural constraint than the federal floor (which does not require service-to-goal linkage; it only requires the IEP to contain measurable goals AND a service statement).

The Guidance reinforces this on every II–VII subsection page: "Sections II–VII are to be duplicated when there is more than one annual goal area resulting from the student's disability as described in the PLAAFP."

### Section II — ANNUAL GOAL AREA

- **Section header label on form:** "II. ANNUAL GOAL AREA"
- **Section prompt (verbatim, form):**
  > "Content, skill, and/or service:"
- **Field type:** free-text narrative / short label
- **Required vs. conditional:** required for every annual goal area in the IEP
- **Citation on the form:** none directly attached to Section II (federal authority lives in §300.320(a)(1) via Section III).
- **Guidance description (p. 4):**
  > "The annual goal area is a general area of need that results from the student's disability. The goal area is an academic content area, a functional skill area, or a related service area."
- **Enumerated examples (Guidance, p. 4):**
  - Academic need in reading, math, science, social studies, etc.
  - Functional skill need (behavior, communication, social/emotional, self-help, daily living)
  - Related service need (PT, OT, counseling)
- **Underlying citation:** the goal-area construct is derivative of 34 CFR §300.320(a)(1)–(2). Texas administrative code 19 TAC §89.1055(b) operationalizes goal content.
- **Data-model implication:** each goal-area entity has a `category` enum (`academic` / `functional` / `related_service`) and a `label` free-text field. The category drives validation downstream (academic goals require TEKS linkage per Texas standards-based-IEP guidance; functional goals do not).

### Section III — PRESENT LEVEL OF ACADEMIC ACHIEVEMENT AND FUNCTIONAL PERFORMANCE (PLAAFP)

- **Section header label on form:** "III. PRESENT LEVEL OF ACADEMIC ACHIEVEMENT AND FUNCTIONAL PERFORMANCE"
- **Section prompt (verbatim, form):**
  > "Including how student's disability affects involvement and progress in the general education curriculum, or, for a preschool child, how student's disability affects participation in appropriate activities:"
- **Field type:** free-text narrative paragraph (one per goal area; repeated with sections II–VII per goal area)
- **Required vs. conditional:** **required** (federal-floor IEP element)
- **Citation on the form:** **34 CFR §300.320(a)(1)**
- **Underlying primary citation:** 34 CFR §300.320(a)(1) — federal IDEA Part B regulation; corresponding Texas rule at 19 TAC §89.1055(b). The Guidance (p. 5) restates the federal requirement and adds the Texas overlay that the PLAAFP "may describe the current instructional level of the student compared to the grade level Texas Essential Knowledge and Skills (TEKS)" and that the preschool PLAAFP may reference the Texas Prekindergarten Guidelines or district-adopted prekindergarten curriculum.
- **Data-model implication:** PLAAFP is a free-text narrative field scoped to the goal area (not student-global). The system should not enforce sub-structure (academic-data vs. functional-data) — the field is a single narrative — but the **authoring UI** should surface the evidence catalog enumerated in the TEA IEP Development guide (p. 10): work samples, behavioral data, parent/teacher observations, CBA, intervention data, FIIE results, attendance/discipline records, etc., from sibling systems.

### Section IV — MEASURABLE ANNUAL GOAL(S)

- **Section header label on form:** "IV. MEASURABLE ANNUAL GOAL(S)"
- **Field type:** free-text narrative; one or more goal statements per goal area
- **Required vs. conditional:** **required**
- **Citation on the form:** **34 CFR §300.320(a)(2)(i)**
- **Underlying primary citation:** 34 CFR §300.320(a)(2)(i); 19 TAC §89.1055(b). TEA's four-component rubric (timeframe, conditions, behavior, criterion) is in the IEP Development TA at p. 13 but is **not** printed on the Model Form itself — the form simply requires "measurable annual goal(s)" and lets the operative federal/state language define "measurable."
- **Guidance description (p. 6):**
  > "The measurable annual goal is a statement based on the needs identified in the student's present levels of academic achievement and functional performance (PLAAFP). The measurable annual goal describes what a student with a disability can reasonably be expected to accomplish in the special education program within a twelve-month period. It is a skill and/or knowledge that can be measured and mastered based on given criteria. The academic annual goal is related to the Texas Essential Knowledge and Skills (TEKS) at the student's enrolled grade level."
- **Data-model implication:** each goal area can carry one or more goal statements. The four-component structure (per OBL-011) is TEA's articulation in the IEP Development guide and the IEP Quality and Rigor Rubric, but the Model Form does not enforce it field-by-field. Architectural choice: the system stores a single `goal_statement` text field per goal but the **authoring UI scaffolds the four components** as separate inputs that compose to the statement. Storing four separate columns prevents "vague-goal" failures (per TEA Quality Rubric) and supports compliance reporting. The authoring scaffold does not change the persisted shape that maps to Section IV (it is still narrative-on-the-page).

### Section V — HOW PROGRESS TOWARD MEETING ANNUAL GOAL(S) WILL BE MEASURED

- **Section header label on form:** "V. HOW PROGRESS TOWARD MEETING ANNUAL GOAL(S) WILL BE MEASURED"
- **Field type:** free-text or enumerated-with-detail
- **Required vs. conditional:** **required**
- **Citation on the form:** **34 CFR §300.320(a)(3)(i)-(ii)**
- **Enumerated examples (Guidance, p. 7):**
  - Anecdotal records
  - Checklists
  - Curriculum-based assessments
  - Inventories
  - Observations
  - Performance assessments
  - Portfolios
  - Rubrics
  - Running records
  - Short cycle assessments
  - Student-created products
  - Work samples
- **Underlying primary citation:** 34 CFR §300.320(a)(3)(i) ("a description of how the child's progress toward meeting the annual goals … will be measured"); §300.320(a)(3)(ii) covers reporting cadence (separated into Section VIII below).
- **Data-model implication:** each goal carries a `measurement_method` field. The system should expose the 12-item taxonomy as a multi-select enumeration plus free-text override. This drives the **data-collection workflow** in the classroom: a goal whose measurement method is "trial-by-trial recording" implies a different data-capture UI than one measured by "running records."

### Section VI — BENCHMARKS OR SHORT-TERM OBJECTIVES

- **Section header label on form:** "VI. BENCHMARKS OR SHORT-TERM OBJECTIVES"
- **Section prompt (verbatim, form):**
  > "For students with disabilities who take alternate assessments aligned to alternate achievement standards (in addition to the annual goals), a description of benchmarks or short-term objectives:"
- **Field type:** free-text narrative; multiple benchmarks per goal
- **Required vs. conditional:** **conditional** — required for students who take alternate assessments aligned to alternate achievement standards (STAAR Alternate 2 in Texas). Per the Guidance (p. 8): "they may be included in any student's IEP" — i.e., optional for STAAR (non-alternate) students.
- **Citation on the form:** **34 CFR §300.320(a)(2)(ii)**
- **Underlying primary citation:** 34 CFR §300.320(a)(2)(ii); 19 TAC §89.1055(b); 19 TAC §101.1003 (alternate assessment participation eligibility).
- **Trigger:** Section IX (assessment participation decision) selecting an alternate assessment.
- **Data-model implication:** the system needs a derived flag (`requires_benchmarks: bool`) computed from the assessment-participation decision in Section IX. When true, every goal area must have one or more benchmarks; when false, benchmarks are optional. The data shape: `goal_area.benchmarks[] = [{text, target_date, mastery_criterion}]`. This drives OBL-012 directly.

### Section VII — SPECIAL EDUCATION AND RELATED SERVICES … (goal-scoped service table)

- **Section header label on form:** "VII. SPECIAL EDUCATION AND RELATED SERVICES DESIGNED TO MEET THE STUDENT'S NEEDS RELATED TO THE ABOVE OUTLINED GOAL(S)"
- **Section prompt (verbatim, form):**
  > "A statement of the special education and related services and supplementary aids and services, based on peer-reviewed research to the extent practicable, to be provided to the student, or on behalf of the student, and a statement of the program modifications or supports for school personnel that will be provided to enable the student to advance appropriately toward attaining the annual goals, and to be involved in and make progress in the general education curriculum:"
- **Field type:** structured table; 5 rows × 4 columns (per service-category row, per attribute column)
- **Required vs. conditional:** **required** when services are provided in any of the five categories; the table itself is a required IEP element.
- **Citation on the form:** **34 CFR §300.320(a)(4)(i),(ii), 34 CFR §300.320(a)(7), 19 TAC §89.1075(e)**
- **Row categories (from the form):**
  1. Special Education
  2. Related Services
  3. Supplementary Aids and Services
  4. Program Modifications
  5. Supports for Personnel
- **Column attributes (from the form):**
  1. Type of Services
  2. Frequency of Services
  3. Amount of Time
  4. Beginning / Ending Date
  5. Location of Services
- **Form note:** "Key: Include as appropriate" — meaning rows without applicable services may be left blank.
- **Guidance details (p. 11):**
  > "For each special education and related service to be provided to the student, the following is to be included in the IEP: Frequency—how often the service is to be provided; Amount of time—the minutes per session for the service; Beginning/ending date—the starting and ending dates of the specific service; and Location of service—the setting (i.e., general education or special education) where the service is to be provided."
- **Underlying primary citation:** 34 CFR §300.320(a)(4)(i) and (ii) require statements of services and program modifications; §300.320(a)(7) requires "the projected date for the beginning of the services and modifications … and the anticipated frequency, location, and duration of those services and modifications." Texas operative rule: 19 TAC §89.1075(e). OSEP guidance (referenced in IEP Development TA, p. 19): "the amount of services to be provided must be stated in the IEP so that the level of the agency's commitment of resources will be clear to parents and other IEP team members."
- **Data-model implication:** the service-spec entity has columns: `category` (enum: special_education / related_service / supplementary_aid / program_modification / personnel_support), `service_type` (string; for related services, an enumeration from the 17-item list in the Guidance p. 10), `frequency` (e.g., "3x/week"), `amount_per_session` (minutes), `beginning_date` (date), `ending_date` (date), `location` (e.g., general education vs. special education setting). **Five mandatory attributes per service line** (per OBL-023) — the Texas Model Form is explicit on this. Collapsing frequency × duration into a single "minutes per week" field is non-compliant.
- **Additional architectural note:** Section VII is **goal-scoped** (it follows immediately after the goal it supports, inside the II–VII repeating block). Services that span multiple goals must be either (a) repeated under each goal block they support, or (b) listed once under the most-relevant goal with cross-references. The form does not specify which; the case-management system should support both shapes and let the LEA configure.

### Section VIII — FREQUENCY FOR REPORTING THE STUDENT'S PROGRESS TO PARENTS

- **Section header label on form:** "VIII. FREQUENCY FOR REPORTING THE STUDENT'S PROGRESS TO PARENTS"
- **Field type:** free-text or enumerated short value
- **Required vs. conditional:** **required**
- **Citation on the form:** **34 CFR §300.320(a)(3)(ii)**
- **Enumerated examples (Guidance, p. 12):**
  - Every two weeks
  - Monthly
  - Quarterly
  - At the end of each grading period
- **Underlying primary citation:** 34 CFR §300.320(a)(3)(ii) requires "when periodic reports on the progress the child is making toward meeting the annual goals … will be provided." Federal floor: at least as often as report cards for non-disabled peers. Texas counterpart: 19 TAC §89.1055.
- **Data-model implication:** stored as a `progress_report_cadence` field on either the IEP (one cadence for all goals) or each goal (per-goal cadence). The form lists Section VIII as IEP-level, not goal-level — which suggests one cadence per IEP. The system can over-deliver per OBL-009 by supporting per-goal cadence. **This is the load-bearing field for the progress-report calendar generator** — it drives when the case manager owes the parent a written progress report on each goal.

### Section IX — DETERMINATION OF PARTICIPATION IN STATE AND DISTRICTWIDE ASSESSMENTS

- **Section header label on form:** "IX. DETERMINATION OF PARTICIPATION IN STATE AND DISTRICTWIDE ASSESSMENTS"
- **Field type:** structured table; rows per assessment/content area; 3 columns
- **Required vs. conditional:** **required**
- **Citation on the form (section-level):** **34 CFR §300.320(a)(6)**
- **Column attributes (from the form):**
  1. **Assessment/Content Area** — column citations on form: `34 CFR §300.320(a)(6)(ii)(B)`, `19 TAC §101.1003(b)`, `19 TAC §101.1005(a)`
  2. **Justification for Alternate Assessment or for Alternate English Language Proficiency Assessment** — column citations: `34 CFR §300.320(a)(6)(ii)(A)`, `19 TAC §89.1055(b)(2)`, `19 TAC §101.1003(b)`, `19 TAC §101.1005(a)`
  3. **Detail of Accommodations** — column citations: `34 CFR §300.320(a)(6)(i)`, `19 TAC §89.1055(b)`, `19 TAC §101.5`, `19 TAC §101.1003(c)`, `19 TAC §101.1005(e)`
- **Required content when alternate assessment is selected (Guidance, p. 13):**
  > "In this case, the ARD committee must include the following information in the student's IEP:
  > - Why the student will not participate in the general assessment;
  > - Why the alternate assessment is appropriate; and
  > - In the case of an ELL student, the ARD committee in conjunction with the Language Proficiency Assessment Committee (LPAC) must document the decisions and justifications for the decision."
- **Underlying primary citations:** 34 CFR §300.320(a)(6); 19 TAC §89.1055(b), §101.1003, §101.1005, §101.5 (the Texas administrative code on statewide testing rules).
- **Data-model implication:** the assessment-participation table is **per-content-area** (reading, math, science, social studies, English-language-proficiency, etc.), not per-IEP. Each row stores: `content_area`, `assessment_form` (STAAR / STAAR Alt-2 / TELPAS / TELPAS Alt / district-only / exempt), `justification_text` (required when alt or English-language-proficiency-not-taken), `accommodations[]` (multi-select from TEA accommodation policies + free-text), `pending_tea_approval` (flag; per IEP Development TA p. 27: "the IEP is to document that the accommodations are pending the TEA approval"). The justification field is **mandatory** when assessment_form ∈ {alt, exempt-from-ELP}; this is OBL-029. Selecting STAAR Alt-2 in any content area also **triggers benchmark-required** in Section VI for the goals in that content area.

### Section X — OPPORTUNITIES TO PARTICIPATE IN EXTRACURRICULAR AND NONACADEMIC ACTIVITIES

- **Section header label on form:** "X. OPPORTUNITIES TO PARTICIPATE IN EXTRACURRICULAR AND NONACADEMIC ACTIVITIES"
- **Section prompt (verbatim, form):**
  > "Provide a statement of the special education and related services and supplementary aids and services, based on peer-reviewed research to the extent practicable, to be provided to the student, or on behalf of the student, and a statement of the program modifications or supports for school personnel that will be provided to enable the student to participate in extracurricular and other nonacademic activities and to be educated and participate with other students with disabilities and students without disabilities in extracurricular and other nonacademic activities."
- **Field type:** free-text narrative
- **Required vs. conditional:** **required** (federal-floor IEP element); content may be "no additional supports needed" if that's the ARD-committee determination, but the section itself must be addressed.
- **Citation on the form:** **34 CFR §300.320(a)(4)(ii), (iii)**
- **Activities enumerated in the Guidance (p. 15):**
  - Athletics
  - Counseling services
  - Health services
  - Recreational activities
  - Special interest groups or clubs sponsored by the school
  - Lunch, recess, field trips, and assemblies
  - Transportation
- **Underlying primary citation:** 34 CFR §300.320(a)(4)(ii)–(iii); 34 CFR §300.107 (nonacademic services).
- **Data-model implication:** a free-text field at the IEP level. Architecturally distinct from Section VII (academic services) because the equal-opportunity-to-participate obligation is independent of the academic-services obligation. The system needs a separate `extracurricular_supports` text field, not a derivation of academic services.

### Section XI — JUSTIFICATION FOR NONPARTICIPATION

- **Section header label on form:** "XI. JUSTIFICATION FOR NONPARTICIPATION"
- **Section prompt (verbatim, form):**
  > "Provide an explanation of the extent, if any, to which the student will not participate with students without disabilities in the regular class, extracurricular and other nonacademic activities."
- **Field type:** free-text narrative
- **Required vs. conditional:** **required** when the student is removed from general education for any portion of the day; "if any" wording on the form allows the section to be empty/"none" when the student is fully included.
- **Citation on the form:** **34 CFR §300.320(a)(5)**
- **Underlying primary citation:** 34 CFR §300.320(a)(5); 34 CFR §300.114 (LRE requirement); 34 CFR §300.116 (placement decisions); 19 TAC §89.1005.
- **Data-model implication:** a required-when-applicable narrative field. **NOT the harmful-effects analysis** (which TEA's IEP Development guidance describes at pp. 23–24 as a §300.116(d) requirement, separate from the §300.320(a)(5) explanation). The Model Form does not include a dedicated harmful-effects field — see Ambiguity AMB-002 below. The system should add a harmful-effects field as a **Texas-supplement extension** beyond the Model Form, because TEA monitoring expects it even though §29.0051 doesn't statutorily require it.

### Section XII — INSTRUCTIONAL SETTING AND LENGTH OF STUDENT'S SCHOOL DAY

- **Section header label on form:** "XII. INSTRUCTIONAL SETTING AND LENGTH OF STUDENT'S SCHOOL DAY"
- **Field type:** structured field — placement enum + length-of-day descriptor
- **Required vs. conditional:** **required**
- **Citation on the form:** **19 TAC §89.1005, 19 TAC §89.1075(e)**
- **Enumerated placement options (Guidance, p. 17):**
  - Mainstream
  - Homebound
  - Hospital Class
  - Speech Therapy
  - Resource room/services
  - Self-contained, mild, moderate or severe, regular campus
  - Off-home campus
  - Nonpublic day school
  - Vocational adjustment class/program
  - Residential care and treatment facility
  - State school for persons with intellectual disabilities
- **Length-of-day rule (Guidance, p. 17):**
  > "The length of the school day for a student with a disability must be commensurate with that of students without disabilities unless the admission, review, and dismissal (ARD) committee determines that the student needs a modified instructional day."
- **Underlying primary citation:** 19 TAC §89.1005 (instructional arrangements / settings); 19 TAC §89.1075(e); also 19 TAC §89.63 (legacy citation in TEA IEP Development TA — the funding-code-instructional-arrangement crosswalk). **Note:** the IEP Development TA cites §89.63 for the instructional-arrangement codes; the Model Form Guidance cites §89.1005. These may be the same rule under a different numbering, or §89.1005 is the post-reorganization successor to §89.63. **AMB-003** — needs primary-source verification.
- **Data-model implication:** `placement` is an enumerated field bound to the 11-value list above (this enumeration is the operational set behind PEIMS instructional-arrangement codes). `length_of_school_day` is a derived/free-text field that defaults to "commensurate with students without disabilities" and admits a modified-day override with narrative justification. The placement enum drives PEIMS reporting and per-arrangement funding weights — critical for state submission.

### Section XIII — MEETING PARTICIPANTS

- **Section header label on form:** "XIII. MEETING PARTICIPANTS" (note: form prints "MEETNG" — typographical error in the source PDF)
- **Section text (verbatim, form):**
  > "The IEP must include the name, position, and signature of each member participating in the meeting."
- **Field type:** structured signature table; 3 columns (Position, Printed Name, Signature); enumerated rows for each role
- **Required vs. conditional:** **required**
- **Citation on the form:** **TEC §29.005(b-1)(2)**
- **Enumerated participant rows (from the form, verbatim role labels):**
  - Parent
  - Parent (second parent row)
  - Student (if appropriate)
  - District Representative
  - General Education Teacher
  - Special Education Teacher or Provider
  - Interpreter of Evaluation Results
  - Career and Technical Education Representative (if appropriate)
  - Language Proficiency Assessment Committee Representative (if appropriate)
  - Visual Impairment Teacher (if appropriate)
  - Auditory Impairment Teacher (if appropriate)
  - Representative from Transition Services Agency (if appropriate)
  - Other (two rows)
- **Conditional-participant rules (Guidance, p. 18, paraphrased):** parent always required; student "whenever appropriate"; CTE rep when CTE placement is considered; LPAC rep when student is identified as English learner; VI teacher when VI is suspected or documented; AI teacher when AI is suspected or documented; transition-services-agency rep when transition services are on the agenda **and** parent/adult-student consent obtained.
- **Important note (Guidance, p. 19):**
  > "The ARD committee member's signature merely denotes attendance and does not signify that the person agrees with the individualized education program (IEP). Section XIV addresses agreement or disagreement with an ARD committee's decisions, and Section XV provides the opportunity for a written statement of the basis of the disagreement."
- **Underlying primary citation:** TEC §29.005(b-1)(2) (Texas statutory IEP-content provision); 34 CFR §300.321 (federal IEP-team composition); 19 TAC §89.1050 (ARD committee composition).
- **Data-model implication:** a `meeting_participants[]` array with entities {role, name, signature_status, signed_at, attendance_method (in-person / video / phone)}. The role field is an enum bound to the 13-item list above. The system must enforce role-presence rules per student attribute (per OBL-010). **Signature ≠ agreement** — this is critical: the system must store an `attendance` flag distinct from the per-participant `agreement` flag captured in Section XIV.

### Section XIV — INDICATION OF AGREEMENT OR DISAGREEMENT

- **Section header label on form:** "XIV. INDICATION OF AGREEMENT OR DISAGREEMENT"
- **Section text (verbatim, form):**
  > "The IEP must indicate whether the student's parents, the adult student, if applicable, and the district representative/administrator agreed or disagreed with the decisions of the ARD committee."
- **Field type:** structured Yes/No/N/A grid; 4 rows × 3 columns
- **Required vs. conditional:** **required**
- **Citation on the form:** **TEC §29.005(b-1)(3)**
- **Rows (verbatim, form):**
  - "Did the student's parent agree with the decisions of the ARD committee?"
  - "Did the student's other parent agree with the decisions of the ARD committee?"
  - "Did the adult student agree with the decisions of the ARD committee?"
  - "Did the district representative/administrator agree with the decisions of the ARD committee?"
- **Columns:** Yes | No | N/A
- **Operational note (Guidance, p. 20):**
  > "Majority vote may not determine the individualized education program (IEP)."
- **Underlying primary citation:** TEC §29.005(b-1)(3); 19 TAC §89.1050.
- **Data-model implication:** an `ard_agreement` structured record with four boolean-or-NA fields. The "majority vote does not determine the IEP" note is operationally critical — the system **must not** auto-derive an "agreed" outcome from a quorum or majority. The LEA representative's agreement is itself a tracked field — even if parents disagree, the LEA decides whether to implement; if the LEA disagrees, the recess/reconvene workflow per OBL-019 fires. This grid is the primary input to the recess-or-implement state machine.

### Section XV — STATEMENT OF DISAGREEMENT

- **Section header label on form:** "XV. STATEMENT OF DISAGREEMENT"
- **Section text (verbatim, form):**
  > "If the IEP was not developed by agreement of all ARD committee members, the IEP must include a written statement of the basis of the disagreement. Each ARD committee member who disagrees with the IEP is entitled to include his or her own statement of disagreement."
- **Field type:** free-text narrative; **duplicable** per the form's instruction ("Duplicate section XV, as needed."); one statement per disagreeing member
- **Required vs. conditional:** **conditional** — required when any required ARD member indicates disagreement in Section XIV
- **Citation on the form:** **TEC §29.005(c)**
- **Underlying primary citation:** TEC §29.005(c); also intersects with 34 CFR §300.503 (Prior Written Notice) when LEA implements an IEP over parent disagreement.
- **Data-model implication:** `disagreement_statements[]` array, with each element {member_id, member_role, statement_text, written_at}. The "entitled, but is not required, to write a statement" wording in the Guidance (p. 21) means absence of a statement is permitted even on disagreement; the system should allow Section XIV "No" without requiring a Section XV entry — but should prompt the case manager to capture one when possible.

### Section XVI — DOCUMENTATION OF ARD COMMITTEE DECISIONS

- **Section header label on form:** "XVI. THE IEP MUST DOCUMENT THE DECISIONS OF THE ARD COMMITTEE WITH RESPECT TO THE ISSUES DISCUSSED AT THE MEETING."
- **Section text (verbatim, form):**
  > "Decisions regarding issues that are included in another section of the IEP do not have to be restated below."
- **Field type:** free-text narrative (the "deliberations" section)
- **Required vs. conditional:** **required**; content may be minimal if all decisions are documented elsewhere in the IEP
- **Citation on the form:** **TEC §29.005(b-1)**
- **Underlying primary citation:** TEC §29.005(b-1); 19 TAC §89.1050.
- **Data-model implication:** a single free-text `deliberations` field at the IEP level. Architecturally, this is the catch-all narrative — issues discussed but not captured in structured sections (e.g., the ARD committee considered residential placement and rejected it; the parent raised a concern about transportation that was addressed informally; an interim eligibility re-determination was discussed). The system should encourage authors to point cross-references at structured sections rather than restate decisions here.

---

### Tier-2 conditional supplements (Sections XVII – XXVI)

The form's introduction (p. 1) draws a strict line: sections XVII through XXVI "address supplemental areas that are to be completed as applicable." Each supplement is conditional on a specific trigger.

### Section XVII — REQUIREMENTS FOR TRANSITION SERVICES

- **Section header label on form:** "XVII. REQUIREMENTS FOR TRANSITION SERVICES"
- **Trigger:** student is at or approaching age 14 (Texas trigger per TEC §29.011) or age 16 (federal floor)
- **Required vs. conditional:** **conditional** — required for every IEP for a student age 14+ in Texas
- **Citation on the form (section-level):** **TEC §29.011**
- **Two-tier structure on the form:**
  - **State (Texas) transition requirements** — beginning by age 14, per TEC §29.011 and 19 TAC §89.1055(h)–(i); the ARD committee must consider and, if appropriate, address 10 enumerated state-transition issues:
    1. Appropriate student involvement in the student's transition to life outside the public school system
    2. If <18, appropriate parental involvement in transition
    3. If ≥18, involvement via supported-decision-making agreement (TEC, Texas Estates Code Ch. 1357) or other invitation
    4. Appropriate postsecondary education options, including preparation for postsecondary-level coursework
    5. An appropriate functional vocational evaluation
    6. Appropriate employment goals and objectives
    7. If ≥18, availability of age-appropriate instructional environments (community settings, etc.)
    8. Appropriate independent living goals and objectives
    9. Appropriate circumstances for facilitating a referral to a governmental agency (including waitlist placement under Social Security Act §1915(c) waiver programs)
    10. Use and availability of supplementary aids/services for decision-making skills and supports (including supported-decision-making agreement)
  - **Federal transition requirements (sub-block on form)** — citation on form: **34 CFR §300.320(b)(1)** — "Beginning not later than the first IEP to be in effect when the student turns 16, or younger if determined appropriate by the ARD committee, and updated annually thereafter, the IEP must include:"
    1. Appropriate measurable postsecondary goals based upon age-appropriate transition assessments related to:
       - Training
       - Education
       - Employment
       - Independent Living Skills (where appropriate)
    2. The transition services (including courses of study) needed to assist the student in reaching the postsecondary goals — citation on form: **34 CFR §300.320(b)(2)**
- **Field type:** mixed — narrative paragraphs per state-transition issue (10 narrative fields); 4 narrative fields per federal-transition postsecondary-goal area (Training / Education / Employment / Independent Living); 1 narrative field for transition services and courses of study
- **Underlying primary citations:** TEC §29.011 (state transition rule, age 14); 34 CFR §300.320(b) (federal transition rule, age 16); 19 TAC §89.1055(h)–(i); Texas Estates Code Ch. 1357 (supported-decision-making).
- **Data-model implication:** Section XVII has two distinct logical blocks that fire at different ages. The case-management system needs:
  - At age 14+: a `state_transition_review` entity with 10 narrative subfields (consider-and-document for each) and an `applicable` boolean per subfield ("the ARD committee must consider, and if appropriate, address" — consideration is mandatory; inclusion of each issue's narrative is conditional on appropriateness, BUT the consideration record must exist).
  - At age 16+: a `postsecondary_goals` entity with 4 typed measurable-goal subfields (training, education, employment, independent_living [optional]).
  - A `courses_of_study` entity (multi-year plan) that persists across IEP versions — referenced by the annual IEP but anchored to the student.
- This is OBL-013 + new obligations OBL-030 (state-transition 10-issue consideration record) and OBL-031 (federal-transition postsecondary-goals-by-domain) — see Obligations section below.

### Section XVIII — TRANSFER OF RIGHTS AT AGE OF MAJORITY

- **Section header label on form:** "XVIII. TRANSFER OF RIGHTS AT AGE OF MAJORITY"
- **Section prompt (verbatim, form):**
  > "Beginning not later than one year before the student reaches the age of 18:"
- **Trigger:** student is at or approaching age 17 (one year before Texas age of majority, 18)
- **Required vs. conditional:** **conditional** — required for every IEP that will be in effect during the year before the student turns 18
- **Citation on the form (section-level):** **34 CFR §300.320(c), 19 TAC §89.1049(a)**
- **Field type:** two checkbox attestations (☐) + an embedded "the IEP must include the following statement" between the two
- **Checkbox 1 (verbatim, form):** "The student has been informed of the student's rights under the IDEA, if any, that will transfer to the student on reaching the age of 18."
- **Checkbox 2 (verbatim, form):** "The student has been provided information and resources regarding guardianship, alternatives to guardianship, including a supported decision-making agreement under Texas Estates Code, Chapter 1357, and other supports and services that may enable the student to live independently."
- **Guidance note (p. 27):**
  > "Beginning with the 2018-19 school year, the individualized education program (IEP) must document that the student has been provided information and resources regarding guardianship, resources to guardianship, including a supported decision-making agreement under the Texas Estates Code and other supports and services that may enable the student to live independently."
- **Underlying primary citations:** 34 CFR §300.320(c) (federal age-of-majority rule); 19 TAC §89.1049(a) (Texas operative rule); Texas Estates Code Ch. 1357 (supported-decision-making agreements; adopted by 84th Legislature, effective Sept 1, 2015).
- **Data-model implication:** two boolean attestations on the IEP record. **The system should validate that both are TRUE for any IEP-in-effect during the year before the student's 18th birthday**, and should generate a Prior Written Notice (per OBL-014 / OBL-018) at age-18 transition. This is OBL-018. Edge case (per existing AMB-11 in tea-iep-development-2020.md): students with summer birthdays — measurement of "one year before."

### Section XIX — REQUIREMENTS FOR A STUDENT WHO IS BLIND OR VISUALLY IMPAIRED

- **Section header label on form:** "XIX. REQUIREMENTS FOR A STUDENT WHO IS BLIND OR VISUALLY IMPAIRED"
- **Section prompt (verbatim, form):**
  > "Provide a detailed description of the arrangements made to provide the student with the requirements in TEC §30.002(c)(4)."
- **Trigger:** student is or is suspected to be blind or visually impaired (qualifying eligibility category 13: Visual Impairment Including Blindness)
- **Required vs. conditional:** **conditional** — required when VI eligibility applies or is suspected
- **Citation on the form (section-level):** **19 TAC §89.1055(d), TEC §30.002(e)**
- **Field structure (verbatim per the form):**
  - **Evaluation of the Impairment** — narrative field
  - **Instruction in an expanded core curriculum, including instruction in:** — narrative fields for each of 9 ECC areas:
    1. Compensatory skills such as braille and concept development, and other skills needed to access the rest of the curriculum
    2. Orientation and mobility
    3. Social interaction skills
    4. Career planning
    5. Assistive technology, including optical devices
    6. Independent living skills
    7. Recreation and leisure enjoyment
    8. Self-determination
    9. Sensory efficiency
  - **Detailed explanation of various service resources available in the community and throughout the State** — narrative; form citation: TEC §30.002(e)(3)
  - **Plans and arrangements for contacts and continuing services beyond regular school hours (if needed)** — narrative; form citation: TEC §30.002(e)(5)
  - **Braille determination clause** (verbatim, form): "In the development of the individualized education program for a student with a visual impairment, the IEP must include instruction in braille and the use of braille unless the student's admission, review, and dismissal committee determines and documents that braille is not an appropriate literacy medium for the student." — form citation: **TEC §30.002(f)**
- **Required evaluations enumerated in the Guidance (pp. 28–29):**
  1. Report from a licensed ophthalmologist or optometrist (degree of visual loss + prognosis if possible)
  2. Functional vision evaluation by a certified TVI or COMS
  3. Learning media assessment (LMA) by a TVI
  4. Orientation and mobility (O&M) evaluation by a COMS in varied conditions and settings
- **Underlying primary citations:** TEC §30.002(c)(4), (e), (f); 19 TAC §89.1055(d). 4-evaluation requirement and braille presumption are in TEC §30.002 + supporting 19 TAC sections.
- **Data-model implication:** Section XIX is a structured supplement with 9 ECC narrative subfields plus 2 additional narratives plus a `braille_determination` enum (`include_braille` / `exempted_with_documentation`). The exempted state must reference a literacy-media-assessment record. The 4 evaluations are inputs to (not part of) Section XIX — they're FIIE/REED outputs that anchor the section's content. The system needs (a) per-student `vi_supplement` entity with these fields, (b) a `vi_evaluations` audit linking the FIIE to each required evaluation type, (c) the braille-required-by-default rule with override-and-citation pattern. This is OBL-026.
- **Note:** The form's ECC list (9 areas) is **one item shorter** than the IEP Development TA's ECC list (10 areas, p. 32 of that source — which includes both "Career Education" and "Career Planning"). The Model Form lists only "Career Planning"; the IEP Development TA lists both "Career Education" and "Career Planning" as separate items. **AMB-004** — see Ambiguities. The form is the more recent (Nov 2022 Guidance reflects this) and is statutorily the floor; the IEP Development TA was July 2020.

### Section XX — REQUIREMENTS FOR TRANSPORTATION

- **Section header label on form:** "XX. REQUIREMENTS FOR TRANSPORTATION"
- **Section prompt (verbatim, form):** "Transportation as a related service will be provided in the following manner:"
- **Trigger:** ARD committee has determined the student needs transportation as a related service
- **Required vs. conditional:** **conditional** — required when transportation is selected as a related service
- **Citation on the form:** **34 CFR §300.320(a)(4)**
- **Field type:** free-text narrative describing the manner of transportation
- **Underlying primary citation:** 34 CFR §300.320(a)(4); 34 CFR §300.34(c)(16) (transportation as a related service definition).
- **Data-model implication:** a `transportation_supplement` entity with narrative-description fields. Likely subfields (per IEP Development TA p. 32 and OSERS Q&A on Transportation): bus type (standard / specialized), pickup/dropoff arrangement, in-school travel needs, specialized equipment (lifts, ramps, harnesses), aide/monitor required. The Model Form does not enforce these subfields, but the system should expose them to ensure the narrative is complete.

### Section XXI — REQUIREMENTS FOR EXTENDED SCHOOL YEAR (ESY) SERVICES

- **Section header label on form:** "XXI. REQUIREMENTS FOR EXTENDED SCHOOL YEAR (ESY) SERVICES"
- **Section prompt (verbatim, form):**
  > "If the ARD committee determines that the student is in need of ESY services, then the IEP must identify which of the goals and objectives in sections IV and VI will be addressed during ESY services."
- **Trigger:** ARD committee has determined ESY services are necessary (severe-or-substantial-regression standard per TEA IEP Development TA, p. 33)
- **Required vs. conditional:** **conditional** — required when ESY is selected
- **Citation on the form (section-level):** **19 TAC §89.1055(c)**
- **Field structure (per form):**
  - "Duplicate section XXI page, as needed." — instruction (form, in-line)
  - "The ARD committee has determined that ESY services are necessary for the following goals and objectives." — narrative listing the IEP goals (referenced from Section IV) and benchmarks (referenced from Section VI) that will be addressed during ESY
  - **ESY Special Education and Related Services** — second instance of the Section-VII-style 5×4 table (Type of Services / Frequency / Amount of Time / Beginning/Ending Date / Location), with the same row categories (Special Education, Related Services, Supplementary Aids and Services, Program Modifications, Supports for Personnel)
- **Underlying primary citations:** 19 TAC §89.1055(c); 19 TAC §89.1065 (Texas ESY operative rule); 34 CFR §300.106 (federal ESY rule).
- **Data-model implication:** ESY is a **scoped second instance** of Section VII — same five-row × four-column service-spec shape, but the services apply only during the ESY period and only to specifically-identified goals from the regular-school-year IEP. The data model: `esy_supplement = { applicable: bool, goals_addressed_during_esy[]: [goal_id], esy_services[]: same shape as service_spec }`. The "regression-cannot-be-recouped" standard is operative for the trigger decision but is captured in deliberations (Section XVI) or in the FIIE/REED, not on the form itself.

### Section XXII — REQUIREMENTS FOR A STUDENT WITH AUTISM OR OTHER PERVASIVE DEVELOPMENTAL DISORDER

- **Section header label on form:** "XXII. REQUIREMENTS FOR A STUDENT WITH AUTISM OR OTHER PERVASIVE DEVELOPMENTAL DISORDER"
- **Section text (verbatim, form):**
  > "Based on peer-reviewed research-based educational programming practices, to the extent practicable, the ARD committee determines whether the following strategies are needed."
- **Trigger:** student's qualifying eligibility includes Autism (or, per the form's title, "Other Pervasive Developmental Disorder" / PDD — see Definitions section)
- **Required vs. conditional:** **conditional** — required for every IEP for a student eligible under Autism
- **Citation on the form (section-level):** **19 TAC §89.1055(e)**
- **Field structure — 11 strategies, each with citation, descriptive paragraph, and "Describe below:" narrative field:**
  1. **Extended Educational Programming** — 19 TAC §89.1055(e)(1)
  2. **Daily Schedules Reflecting Minimal Unstructured Time** — 19 TAC §89.1055(e)(2)
  3. **In-Home and Community-Based Training** — 19 TAC §89.1055(e)(3)
  4. **Positive Behavior Support Strategies** — 19 TAC §89.1055(e)(4)
  5. **Futures Planning** — 19 TAC §89.1055(e)(5)
  6. **Parent/Family Training** — 19 TAC §89.1055(e)(6)
  7. **Staff-to-Student Ratio** — 19 TAC §89.1055(e)(7)
  8. **Communication Interventions** — 19 TAC §89.1055(e)(8)
  9. **Social Skills Supports and Strategies** — 19 TAC §89.1055(e)(9)
  10. **Professional Educator and Staff Support** — 19 TAC §89.1055(e)(10)
  11. **Teaching Strategies** — 19 TAC §89.1055(e)(11)
- **Closing requirement (verbatim, form):**
  > "If the ARD committee determines that services are not needed in one or more of the areas listed above, the IEP must include a statement to that effect and the basis upon which the determination was made." — citation on form: **19 TAC §89.1055(f)**
- **Underlying primary citation:** 19 TAC §89.1055(e) and (f) — the Commissioner's Rule on Autism.
- **Data-model implication:** each of the 11 strategies is a structured row with two fields: `considered: bool` (must be true for every row — consideration is mandatory) and `included_in_iep: bool` (discretionary based on student need). When `included_in_iep = true`, a `description` narrative is required. When `included_in_iep = false` for a row (or set of rows), the closing "not needed in one or more of the areas" statement is required with rationale. This is OBL-025. Architecturally, **absence of a consideration record on an autism-eligible student is a finding** — the system must auto-create the 11 rows when autism eligibility is set.
- **Form-title-vs-eligibility-category note:** the form's title says "AUTISM OR OTHER PERVASIVE DEVELOPMENTAL DISORDER (PDD)." The 13 IDEA disability categories use "Autism" (not "PDD"); PDD is an outdated DSM-IV term subsumed under Autism Spectrum Disorder in DSM-5. Texas may have retained the "or PDD" framing for historical/Texas-specific reasons. **AMB-005** — see Ambiguities.

### Section XXIII — REQUIREMENTS FOR A STUDENT PLACED IN A RESIDENTIAL EDUCATIONAL PLACEMENT OR OFF-CAMPUS PROGRAM PLACEMENT

- **Section header label on form:** "XXIII. REQUIREMENTS FOR A STUDENT PLACED IN A RESIDENTIAL EDUCATIONAL PLACEMENT OR OFF-CAMPUS PROGRAM PLACEMENT"
- **Trigger:** ARD committee has determined that residential placement or off-campus program placement is necessary for FAPE
- **Required vs. conditional:** **conditional** — required when residential or off-campus placement is selected
- **Citation on the form (section-level):** **19 TAC §§89.1092; 89.1094**
- **Field structure — 3 narrative fields:**
  1. "Describe the services which the school district is unable to provide and which the facility will provide." — citation: **19 TAC §§89.1092(a)(4)(B); 89.1094(b)(3)(A)**
  2. "Describe the criteria and estimated timelines for the student's return to the school district." — citation: **19 TAC §§89.1092(a)(4)(C); 89.1094(b)(3)(B)**
  3. "Describe the appropriateness of the facility for the student." — citation: **19 TAC §§89.1092(a)(4)(D); 89.1094(b)(3)**
- **Underlying primary citations:** 19 TAC §89.1092 (residential placement); 19 TAC §89.1094 (off-campus placement) — both more specific than the legacy §89.1085 anchor used in the July 2020 IEP Development TA, which the Model Form has corrected.
- **Data-model implication:** `residential_placement_supplement = { services_facility_provides: text, return_criteria_and_timeline: text, facility_appropriateness: text }` — three required narrative fields when applicable. **Resolves Ambiguity #2 from the tea-iep-development-2020.md note** — the §89.1085 anchor in that source was indeed a typo; the correct rules are §89.1092 and §89.1094. See Cross-references / Ambiguities below.

### Section XXIV — REQUIREMENTS FOR A STUDENT PLACED AT THE TEXAS SCHOOL FOR THE BLIND AND VISUALLY IMPAIRED (TSBVI) OR THE TEXAS SCHOOL FOR THE DEAF (TSD)

- **Section header label on form:** "XXIV. REQUIREMENTS FOR A STUDENT PLACED AT THE TEXAS SCHOOL FOR THE BLIND AND VISUALLY IMPAIRED (TSBVI) OR THE TEXAS SCHOOL FOR THE DEAF (TSD)"
- **Trigger:** ARD committee has determined that placement at TSBVI or TSD is appropriate
- **Required vs. conditional:** **conditional**
- **Citation on the form (section-level):** **19 TAC §89.1085(c)**
- **Field structure — 2 narrative fields:**
  1. "Describe the services in the student's IEP that the TSBVI or the TSD can appropriately provide." — citation: **19 TAC §89.1085(c)(1)**
  2. "Describe the criteria and estimated timelines for the student's returning to the resident school district." — citation: **19 TAC §89.1085(c)(3)**
- **Underlying primary citation:** 19 TAC §89.1085(c).
- **Note:** the form **uses §89.1085(c)** for TSBVI/TSD placement, which is the corrected anchor that the July 2020 IEP Development TA mis-anchored at §89.1085 (the reevaluation rule) per its Ambiguity #2. The Model Form clarifies that §89.1085(c) **does** govern TSBVI/TSD placement; the IEP Development TA's link target was correct in section but wrong in description.
- **Data-model implication:** `tsbvi_tsd_placement_supplement = { services_school_provides: text, return_criteria_and_timeline: text }`.

### Section XXV — REQUIREMENTS FOR BEHAVIOR IMPROVEMENT PLAN OR BEHAVIORAL INTERVENTION PLAN (BIP)

- **Section header label on form:** "XXV. REQUIREMENTS FOR BEHAVIOR IMPROVEMENT PLAN OR BEHAVIORAL INTERVENTION PLAN"
- **Section text (verbatim, form):**
  > "If the ARD committee determines that a behavior improvement plan or a behavioral intervention plan is appropriate for the student, that plan must be included as part of the student's IEP."
- **Trigger:** ARD committee determines a BIP is required (including after a manifestation determination finding behavior is a manifestation of disability)
- **Required vs. conditional:** **conditional** — required when a BIP is determined necessary
- **Citation on the form:** **TEC §29.005(g), 19 TAC §89.1055(g)**
- **Field type:** the BIP itself (attached document or structured BIP form); the Model Form does not specify the BIP's internal structure — it is the placeholder reference to the BIP document
- **Underlying primary citations:** TEC §29.005(g); 19 TAC §89.1055(g); 34 CFR §300.324(a)(2)(i) (special factor — behavior); 34 CFR §300.530(f) (post-manifestation FBA/BIP).
- **Data-model implication:** a `bip_supplement = { included: bool, bip_document_id: ref to a separate BIP entity }`. The BIP is its own entity with its own structure (target behaviors, antecedents, replacement behaviors, reinforcement strategies, crisis plan, etc.) — see OBL-028 for the distribution requirement. The Model Form's section XXV is the **inclusion attestation**, not the BIP itself. This permits BIPs to be detailed structured documents kept alongside the IEP and referenced into it.
- **Note on form title vs. eligibility:** the form's title says "BEHAVIOR IMPROVEMENT PLAN OR BEHAVIORAL INTERVENTION PLAN" — recognizing both terms (some districts use "Behavior Improvement Plan"; the more common term is "Behavioral Intervention Plan"). Both terms map to the same entity.

### Section XXVI — SUPPLEMENTAL ACCELERATED INSTRUCTION

- **Section header label on form:** "XXVI. SUPPLEMENTAL ACCELERATED INSTRUCTION"
- **Section text (verbatim, form):**
  > "The ARD committee, serving as the accelerated learning committee, must document decisions regarding supplemental accelerated instruction in writing included in the ARD deliberations or as a supplemental attachment to the student's individualized education program, and a copy must be provided to the student's parent or guardian in accordance with TEC, §28.0211(f-1)."
- **Trigger:** student in grades 3–8 fails STAAR (math or reading), or student fails a STAAR end-of-course (EOC) assessment
- **Required vs. conditional:** **conditional** — required after STAAR/EOC failure
- **Citation on the form:** **19 TAC §104.1001(f)(5)**
- **Field type:** narrative or attached supplemental plan; the form indicates the plan may be either (a) included in the ARD deliberations (Section XVI), or (b) attached as a supplemental document to the IEP
- **Supplemental Instruction Requirements (Guidance, p. 43, verbatim):**
  - Deliver targeted TEKS-aligned instruction for the applicable grade level and subject areas
  - Be provided in addition to instruction normally provided
  - Be designed to assist the student in achieving satisfactory performance
  - Not be scheduled such that a student is removed from: instruction in grade-level content for the foundation curriculum; instruction in enrichment curriculum; recess or physical activity available to other students
  - Be provided for no less than 30 hours total during summer or subsequent school year (if subsequent school year, at least once per week)
  - If failing both math and reading, must meet 30-hour requirement for each subject
  - Utilize effective instructional materials designed for supplemental instruction
  - Be delivered in a 1-on-1 or small group environment, no more than 3 students per small group
  - Be provided by an individual with training in aligned instructional materials and under the LEA's oversight; ideally same individual continuously
- **Underlying primary citations:** 19 TAC §104.1001(f)(5); TEC §28.0211 and §28.0211(f-1) (HB 4545 / 87th Legislature, 2021).
- **Data-model implication:** Section XXVI is a **new** Texas-specific supplement that replaces what the July 2020 IEP Development TA called "AIP/IPI" (Accelerated Instruction Plan / Intensive Program of Instruction). The legislative driver (HB 4545) post-dates the IEP Development TA. The supplement requires: `supplemental_accelerated_instruction = { triggered_by_assessment_id: ref, subject_areas[]: [math, reading, ...], hours_planned: int (≥30 per subject), delivery_method: enum (1-on-1 / small-group ≤3), instructional_materials: text, instructor_qualifications: text, scheduling_excludes: [foundation, enrichment, recess, PE], provided_to_parent_at: date }`. This is a **new obligation** OBL-032 — see Obligations section. Notable: under HB 4545, the ARD committee **serves as** the Accelerated Learning Committee for SPED students — this dual-role mechanic is operative for the case-management product.

---

## Obligations extracted

This source contributes:

**New obligations** (OBL-030 through OBL-035) appended to [obligations.md](../../obligations.md):

| New ID | Title | Trigger |
| --- | --- | --- |
| OBL-030 | State transition consideration — 10 issues by age 14 | Student turns 14 (Texas) |
| OBL-031 | Federal postsecondary goals by domain (training, education, employment, [independent living]) | Age 16 (or younger if appropriate) |
| OBL-032 | Supplemental Accelerated Instruction (HB 4545) | STAAR or EOC failure for a SPED student |
| OBL-033 | Service spec is goal-scoped — service-line ↔ goal-area linkage required | IEP development with any service |
| OBL-034 | Section IX assessment justification is per-content-area, not per-IEP | Alternate assessment chosen for any content area |
| OBL-035 | Meeting-participant signature is attendance, not agreement — agreement is captured separately | Every ARD meeting |

**Existing obligations refined/updated** by this source:

- **OBL-011** (measurable annual goals — 4 components): Model Form anchors the requirement to 34 CFR §300.320(a)(2)(i) and 19 TAC §89.1055(b). The four-component structure is TEA's articulation, **not on the form itself**; the form requires "measurable annual goal(s)" without the structure. Status remains `extracted`; the structure requirement is a TEA monitoring expectation, not a §29.0051 statutory floor.
- **OBL-012** (short-term objectives for alternate-assessment students): Model Form Section VI confirms verbatim — citation 34 CFR §300.320(a)(2)(ii). Status remains `extracted` pending primary-source verification of the federal regulation text.
- **OBL-013** (postsecondary transition goals at age 14+ Texas / 16 federal): Model Form Section XVII confirms both the Texas age-14 (TEC §29.011, 19 TAC §89.1055(h)–(i)) and federal age-16 (34 CFR §300.320(b)) thresholds. Status remains `extracted`; promote to `verified-against-primary` only after retrieving TEC §29.011 text and 34 CFR §300.320(b) text.
- **OBL-017** (Model IEP Form as statutory IEP-content floor): **Now backed by the form itself.** The form's own front-matter quotes TEC §29.0051: "the form … includes only information found in the federal model IEP form (i.e., the list of essential components in 34 Code of Federal Regulations (CFR) §300.320) and in any state-imposed requirements relevant to an IEP that are not required under federal law." Status remains `extracted` because we have the form (TEA's articulation) but have not yet read TEC §29.0051 verbatim from `statutes.capitol.texas.gov`. **Promotion to `verified-against-primary` requires fetching TEC §29.0051 text in Phase A.1.2.**
- **OBL-018** (transfer-of-rights notice): Model Form Section XVIII confirms verbatim with citations 34 CFR §300.320(c) and 19 TAC §89.1049(a). Status remains `extracted`.
- **OBL-021** (Spanish required; other languages good-faith): The Spanish Model IEP Form exists per the portal page (Model IEP Form - Spanish in Word and PDF). The translation rule itself is in 19 TAC §89.1050; the Model Form does not articulate the translation tier rule, but TEA's publication of the Spanish-language model is consistent with the Spanish-required obligation. Status remains `extracted`.
- **OBL-023** (frequency/amount-of-time/begin-end/location per service): Model Form Section VII makes this **explicit on the face of the form** — the table columns are precisely: "Frequency of Services" / "Amount of Time" / "Beginning / Ending Date" / "Location of Services." Citation: 34 CFR §300.320(a)(4)(i),(ii), 34 CFR §300.320(a)(7), 19 TAC §89.1075(e). Status remains `extracted` until federal regulation verbatim is retrieved. **The five-column shape replaces the four-column / "frequency, duration, location" simpler shape sometimes seen in vendor systems; this is now anchored directly to a TEA-published form, not inferred.**
- **OBL-025** (autism supplement — 11 strategies must be considered): Model Form Section XXII enumerates all 11 strategies with 19 TAC §89.1055(e)(1)–(11) sub-citations, plus the §89.1055(f) "not needed" rationale requirement. **This is the strongest anchor short of the primary regulation.** Status remains `extracted`; promote to `verified-against-primary` only after reading 19 TAC §89.1055(e)–(f) text directly.
- **OBL-026** (VI supplement — four required evaluations + braille presumption): Model Form Section XIX provides the field structure (9 ECC areas — note: one fewer than the IEP Development TA's 10; see AMB-004) and the braille presumption clause verbatim with citation TEC §30.002(f). Status remains `extracted`.
- **OBL-027** (harmful-effects analysis): **Model Form does NOT include a harmful-effects field.** The IEP Development TA at pp. 23–24 articulates this as a §300.116(d) requirement. The Model Form's Section XI (justification for nonparticipation, §300.320(a)(5)) is related but not the same. **Architectural implication: harmful-effects analysis is required by federal regulation but is NOT part of the §29.0051 IEP-content floor. Texas-tenants need a Model-Form-extension field for harmful-effects.** Status remains `extracted`.
- **OBL-028** (BIP — part of IEP and distributed to each responsible teacher): Model Form Section XXV anchors BIP-inclusion to TEC §29.005(g) and 19 TAC §89.1055(g). The distribution requirement (per IEP Development TA p. 34: "provided to each teacher who has responsibility for educating the student") is **not on the Model Form itself**; this is a TEA articulation of TEC §29.005, captured operationally outside the form. Status remains `extracted`.
- **OBL-029** (alternate-assessment justification — three required fields): Model Form Section IX confirms the column structure and citations. The three-field structure (general-assessment non-participation reason, alternate-assessment appropriateness, ELL ARD-LPAC joint documentation) is in the Guidance (p. 13) and the IEP Development TA (p. 26). Status remains `extracted`.

**Note on `verified-against-primary` promotions:** The Model Form is TEA's articulation, not the primary law. Per the methodology, the citation pattern on the form provides the deep-links to primary law (TEC §29.0051; TEC §29.005; TEC §29.011; TEC §30.002; 34 CFR §300.320; 19 TAC §89.1005, §89.1049, §89.1050, §89.1055, §89.1075, §89.1085, §89.1092, §89.1094; 19 TAC §101.5, §101.1003, §101.1005; 19 TAC §104.1001; 19 TAC §76.731 (sic — should be 34 CFR §76.731)). Promote each obligation only after reading the primary text. Until then, the Model Form upgrades the *quality* of the extracted obligation (we now have a TEA-published artifact, not just TEA guidance prose) but **does not satisfy the `verified-against-primary` promotion**, which is reserved for the primary-source text itself.

---

## Definitions surfaced

Definitions captured from the Model Form and Guidance, added to [synthesis/definitions-glossary.md](../../synthesis/definitions-glossary.md):

| Term | Source on form/guidance | Operative source citation |
| --- | --- | --- |
| Annual goal area | Guidance p. 4: "a general area of need that results from the student's disability. The goal area is an academic content area, a functional skill area, or a related service area." | TEA description; not in federal/state law directly. |
| Measurable annual goal | Guidance p. 6: "a statement based on the needs identified in the student's PLAAFP … describes what a student with a disability can reasonably be expected to accomplish in the special education program within a twelve-month period." | 34 CFR §300.320(a)(2)(i); 19 TAC §89.1055(b). |
| Benchmarks or short-term objectives | Guidance p. 8: "the intermediate steps of progress toward mastering the annual goal." | 34 CFR §300.320(a)(2)(ii). |
| Special education | Guidance p. 9: "specially designed instruction, at no cost to the parent, to meet the unique needs of the student with a disability, including instruction conducted in the classroom, in the home, in hospitals and institutions, and in other settings, as well as physical education." | 34 CFR §300.39. |
| Specially designed instruction | Guidance p. 9: "adapting the content, delivery of instruction addressing the unique needs of the student, and/or ensuring access of the student to the general education curriculum." | 34 CFR §300.39(b)(3). |
| Related services | Guidance p. 9: "transportation and such developmental, corrective, and other supportive services that are required to assist the student to benefit from special education." | 34 CFR §300.34. |
| Supplementary aids and services | Guidance p. 10: "aids, services, and other supports provided in regular education classes, other education-related settings, and in extracurricular and nonacademic settings, for the teacher and the student to enable the student with disabilities to be educated with nondisabled students to the maximum extent appropriate in the least restrictive environment." | 34 CFR §300.42. |
| Assistive technology service | Guidance p. 10: "any service that directly assists a student with a disability in the selection, acquisition, or use of any assistive technology device." | 34 CFR §300.6. |
| Assistive technology device | Guidance p. 10: "any item, piece of equipment, or product system, whether acquired commercially off the shelf, modified or customized, used to increase, maintain, or improve the functional capabilities of a student with a disability." | 34 CFR §300.5. |
| Program modifications | Guidance p. 11: "changes to what is taught to the student or what is expected of the student." | TEA description. |
| Accommodation | Guidance p. 11: "allows a student to complete the same assignment or test as other students, but with a change in the timing, formatting, setting, scheduling, response and/or presentation. It reduces or eliminates the effects of a student's disability. It does not change what the test or assignment measures in any significant way." | TEA description. |
| Modification | Guidance p. 11: "an adjustment to an assignment or a test that changes the standard or what the test or assignment measures." | TEA description. |
| Supports for personnel | Guidance p. 11: "assist education providers in meeting the unique needs of the student that help the student be successful." | TEA description. |
| Frequency, amount of time, beginning/ending date, location of service | Guidance pp. 11, 34-35: "Frequency—how often the service is to be provided; Amount of time—the minutes per session for the service; Beginning/ending date—the starting and ending dates of the specific service; and Location of service—the setting (i.e., general education or special education) where the service is to be provided." | 34 CFR §300.320(a)(7); 19 TAC §89.1075(e). |
| State assessments / Districtwide assessments | Guidance p. 13: "State assessments are tests for all students that measure student mastery of the state academic standards known as the Texas Essential Knowledge and Skills (TEKS) … Districtwide assessments are those tests that school districts administer as part of their assessment programs to measure grade-level and/or content specific knowledge." | TEA description. |
| Justification for alternate assessment | Guidance p. 13: "a statement that supports the necessity and appropriateness of the alternate assessment selected or to document when an English Learner (EL) who receives special education services will not participate in an English language proficiency assessment." | 34 CFR §300.320(a)(6)(ii)(A); 19 TAC §89.1055(b)(2). |
| Detail of accommodations | Guidance p. 13: "the instructional materials or procedures that the ARD committee has determined are necessary to allow the student to participate meaningfully in testing." | 34 CFR §300.320(a)(6)(i). |
| Instructional arrangements / settings (Texas) | Guidance p. 17 — 11-value enumeration. | 19 TAC §89.1005. |
| Length of school day | Guidance p. 17: "must be commensurate with that of students without disabilities unless the admission, review, and dismissal (ARD) committee determines that the student needs a modified instructional day." | 19 TAC §89.1005, 19 TAC §89.1075(e). |
| ARD committee member (signature semantics) | Guidance p. 19: "The ARD committee member's signature merely denotes attendance and does not signify that the person agrees with the individualized education program (IEP)." | TEC §29.005(b-1)(2); 34 CFR §300.321. |
| Transition services | Guidance pp. 24: "a coordinated set of activities for the student with a disability that are designed as a results-oriented process focused on improving academic and functional achievement to facilitate movement from school to post-school activities." | 34 CFR §300.43; TEC §29.011. |
| Postsecondary goals (training / education / employment / independent living) | Guidance p. 26: "based on age-appropriate transition assessments, interest inventories, other evaluation data, and/or student/parent information that articulate what the student would like to achieve after high school taking into account the student's strengths, preferences, and interests." | 34 CFR §300.320(b)(1). |
| Courses of study | Guidance p. 26: "a multi-year description of coursework from the student's current to anticipated exit year that is designed to help achieve the student's desired post-school goals. The courses of study may be a four- to six-year plan, which may need to be updated as the student progresses." | 34 CFR §300.320(b)(2). |
| Transfer of rights at age of majority | Guidance p. 27: "Beginning not later than one year before the student reaches the age of 18, the admission, review, and dismissal (ARD) committee must document that the student was informed of the transfer of rights under the Individuals with Disabilities Education Act (IDEA) that will take place when the student turns 18." | 34 CFR §300.320(c); 19 TAC §89.1049(a). |
| Expanded Core Curriculum (ECC) — 9 areas as enumerated on the form | Form Section XIX | 19 TAC §89.1055(d); TEC §30.002(e). |
| Braille determination | Form Section XIX, verbatim from TEC §30.002(f): "the IEP must include instruction in braille and the use of braille unless the student's admission, review, and dismissal committee determines and documents that braille is not an appropriate literacy medium for the student." | TEC §30.002(f). |
| Transportation (as a related service) | Guidance p. 31: "Travel to and from school and between schools; Travel in and around school buildings; and Specialized equipment (such as special or adapted buses, lifts, and ramps), if required to provide transportation for a child with a disability." | 34 CFR §300.34(c)(16). |
| Extended School Year (ESY) services | Guidance p. 32: "special education and related services provided beyond the regular school year. An ARD committee considers ESY services for a student who has exhibited, or who reasonably may be expected to exhibit, severe or substantial regression that cannot be recouped within a reasonable period of time." | 34 CFR §300.106; 19 TAC §89.1065. |
| Autism / PDD supplement — 11 strategies | Form Section XXII enumerates all 11 with §89.1055(e)(1)-(11) sub-citations. | 19 TAC §89.1055(e)–(f). |
| Behavior improvement plan / Behavioral intervention plan (BIP) | Form Section XXV: "If the ARD committee determines that a behavior improvement plan or a behavioral intervention plan is appropriate for the student, that plan must be included as part of the student's IEP." | TEC §29.005(g); 19 TAC §89.1055(g). |
| Supplemental Accelerated Instruction | Guidance pp. 43: per-row requirements, including TEKS-aligned, additional-to-regular-instruction, ≥30 hours per subject, 1-on-1 or ≤3-student small-group, etc. | 19 TAC §104.1001(f)(5); TEC §28.0211(f-1). |

Append schema-conformant entries for each of the above to `synthesis/definitions-glossary.md`.

---

## Workflows touched

This source informs the following procedural and authoring workflows:

1. **IEP authoring workflow** — section-by-section. The Model Form is the canonical sequence; authoring UI should follow Sections I → XVI for the mandatory tier, then surface XVII–XXVI as conditional supplements based on student attributes.
2. **Goal-and-services repeating block** — driven by "Duplicate sections II – VII, as needed." Every annual goal area gets its own PLAAFP → goal → measurement → benchmarks → service-spec subtree.
3. **Assessment-participation decision workflow** — Section IX. Per-content-area decision; selecting alternate assessment triggers benchmark requirement (Section VI) for that content area's goals and triggers justification requirement.
4. **ARD meeting close-out workflow** — Sections XIII (participants signature) → XIV (agreement grid) → XV (disagreement statements) → XVI (deliberations). The agreement grid is the input to the recess-or-implement state machine (OBL-019).
5. **Transition supplement workflow** — Section XVII. Fires at age 14 (state) and age 16 (federal). State block is consider-each-of-10-issues; federal block is author postsecondary goals in 3+ domains + courses of study.
6. **Transfer-of-rights workflow** — Section XVIII. Fires one year before age 18 (so during the IEP year covering age 17). Two checkbox attestations.
7. **VI supplement workflow** — Section XIX. Fires on VI eligibility. 9-ECC narrative + braille determination + 4 evaluation references.
8. **Transportation supplement workflow** — Section XX. Fires when transportation is selected as a related service.
9. **ESY supplement workflow** — Section XXI. Fires when ARD determines ESY is necessary; goals-to-include selection plus second-instance service-spec table.
10. **Autism supplement workflow** — Section XXII. Fires on Autism eligibility. 11-strategy consideration grid plus "not-needed" rationale narrative.
11. **Residential placement workflow** — Section XXIII. Fires on residential or off-campus placement. 3 narratives (services-school-cannot-provide / return-criteria / facility-appropriateness).
12. **TSBVI/TSD placement workflow** — Section XXIV. Fires on TSBVI or TSD placement. 2 narratives.
13. **BIP supplement workflow** — Section XXV. Fires on BIP-required determination. Inclusion attestation + reference to a BIP document.
14. **Supplemental Accelerated Instruction workflow** — Section XXVI. Fires on STAAR/EOC failure (HB 4545). Plan with TEKS-aligned content, ≥30-hour-per-subject hours, 1:1 or ≤3-small-group delivery.
15. **IEP parent-copy delivery workflow** — Spanish-required path (Spanish Model Form exists; OBL-021).

---

## Artifacts referenced

| Artifact | Status | Driving section |
| --- | --- | --- |
| Model IEP Form (English) | Optional but content-defining | Cover |
| Model IEP Form (Spanish) | Optional; required when parent's native language is Spanish (per OBL-021); TEA publishes Spanish version | Cover (cross-reference to portal page) |
| Guidance for the IEP Model Form (Nov 2022) | Companion document | Cover |
| FIIE / reevaluation reports | Inputs to Section III (PLAAFP), Section IX (assessments), Section XIX (VI evaluations) | Multiple |
| Texas Essential Knowledge and Skills (TEKS) | Referenced as the academic standards anchor for Section IV (academic goals) and Section XXVI (supplemental accelerated instruction) | Section IV, XXVI |
| Texas Prekindergarten Guidelines | Referenced for preschool PLAAFP and goals | Sections III–IV |
| Behavioral Intervention Plan (BIP) | Required when triggered | Section XXV |
| Functional Behavior Assessment (FBA) report | Referenced in Section XXII's positive-behavior-support strategy (autism supplement) | Section XXII (e)(4) |
| Notice of Procedural Safeguards | Referenced in the Guidance's "Resources for Further Guidance" for Sections XIV–XV | Sections XIV–XV |
| Supported Decision-Making Agreement | Referenced in Section XVII (transition for students ≥18) and Section XVIII (transfer of rights) | Sections XVII, XVIII |
| TEA Accommodation Request Form | Referenced when testing accommodations require TEA approval | Section IX |
| Prior Written Notice | NOT a section on the Model Form, but interlocked with Section XIV (when LEA implements over parent disagreement) and Section XVIII (transfer of rights) | Cross-section |

---

## External resources mentioned

URLs and document handles referenced by the Model Form or the Guidance. Added to [corpus-inventory.md](../../corpus-inventory.md) discovery log.

### From the form itself
- ESC18 Legal Framework landing page: http://framework.esc18.net/display/Webforms/LandingPage.aspx (form, p. 1, where the Guidance is anchored)

### From the Guidance (Resources for Further Guidance sections)
The Guidance points repeatedly to the same set of canonical resources for each section. The complete set:

**TEA / Texas Project First / Texas SPED Support resources:**
- TEA Standards-Based Individualized Education Program Guidance (cited under every II–VII subsection)
- TEA Texas Prekindergarten Guidelines
- Technical Assistance: Child Find and Evaluation (Revised June 2020) (PDF) — sibling TEA TA document
- Technical Assistance: Individualized Education Program (IEP) Development (PDF) — already in inventory
- Texas Project First — PLAAFP (cited under every II–VII subsection)
- LPAC Resources
- TEA Guidance Related to ARD Committee and LPAC Collaboration
- TEA LPAC Decision-Making Process for the Texas Assessment Program
- TEA Student Assessment
- TEA Student Assessment — Accommodations
- TEA Texas Essential Knowledge and Skills (TEKS)
- TEA Student Attendance Accounting Handbook
- TEA IEP Facilitation
- TEA Special Education Dispute Resolution Processes
- Notice of Procedural Safeguards (TEA-published)
- TEA Extended School Year Services for Students with Disabilities
- TEA Special Education in Nonpublic and Off-Campus Programs
- TEA Sensory Impairments
- TEA Discipline and School Removals
- TEA State Graduation Requirements
- TEA Graduation Guidance
- Inclusion in Texas
- Inclusion in Texas: Assistive Technology
- Statewide Leadership Services for the Blind and Visually Impaired
- The Expanded Core Curriculum for Students who are Blind or Visually Impaired (TSBVI ECC flyer)
- Texas Sensory Support Network
- Texas Statewide Leadership for Autism Training (TSLAT)
- Texas Autism Online Training
- Texas Complex Access Network (TXCAN)
- Texas Autism Resource Guide for Effective Teaching (TARGET)
- Texas Autism Research and Resource Center
- Texas Behavior Support Initiative
- University Interscholastic League (UIL) — cited under Section X (extracurricular) and Section XI (justification for nonparticipation)
- Accelerated Learning Resources
- House Bill 4545 Overview

**Texas Legal Framework deep-link sections (ESC18-hosted via fw.escapps.net or framework.esc18.net):**
- The Texas Legal Framework: Annual Goals (Sections II, IV, V, VI, VIII)
- The Texas Legal Framework: Present Levels (Section III)
- The Texas Legal Framework: Supplementary Aids and Services, Special Education, and Related Services (Sections VII, XX, XXI)
- The Texas Legal Framework: State and Districtwide Assessments (Section IX)
- The Texas Legal Framework: Least Restrictive Environment (Sections X, XI, XII, XXIII)
- The Texas Legal Framework: Admission, Review, and Dismissal Committee Membership (Section XIII)
- The Texas Legal Framework: Admission, Review, and Dismissal Committee Meeting (Sections XIV, XV, XVI)
- The Texas Legal Framework: Transition Services (Section XVII)
- The Texas Legal Framework: Adult Student and Transfer of Rights (Section XVIII)
- The Texas Legal Framework: Special Factors—Blind or Visually Impaired (Section XIX)
- The Texas Legal Framework: Extended School Year Services (Section XXI)
- The Texas Legal Framework: Special Factors—Autism (Section XXII)
- The Texas Legal Framework: Placement in a Residential Facility (Sections XXIII, XXIV)
- The Texas Legal Framework: Discipline—Authority of School Personnel (Section XXV)

**Texas state agencies (referenced in transition / transfer-of-rights sections):**
- Texas Transition (texastransition.org)
- Texas Workforce Commission
- Texas Health and Human Services
- 211 Texas
- Texas Guardianship Association
- National Technical Assistance Center on Transition
- Texas School for the Blind and Visually Impaired (TSBVI)
- Texas School for the Deaf (TSD)
- Community Resource Coordination Groups (CRCG) of Texas

**Federal references with new URLs (or new precision on existing entries):**
- 34 CFR §76.731 (EDGAR — records-of-compliance) — newly surfaced from the form's cover-page disclaimer
- 19 TAC §89.1005 (instructional arrangements / settings) — note this is **distinct** from 19 TAC §89.63 cited in the IEP Development TA; see Ambiguity AMB-003
- 19 TAC §89.1049(a) (transfer of rights at age of majority)
- 19 TAC §89.1075(e) (general procedural requirements — frequency/duration/location of services)
- 19 TAC §89.1085(c)(1) and (c)(3) (TSBVI/TSD placement supplement — corrects the §89.1085 anchor ambiguity from the IEP Development TA)
- 19 TAC §89.1092 (residential placement) — new precision
- 19 TAC §89.1094 (off-campus program placement) — new precision
- 19 TAC §101.5 (testing rules)
- 19 TAC §101.1003 (alternate assessment participation)
- 19 TAC §101.1005 (assessment-participation rules — alternate ELP)
- 19 TAC §104.1001(f)(5) (HB 4545 supplemental accelerated instruction)
- TEC §28.0211 and §28.0211(f-1) (HB 4545 — accelerated instruction; ARD as accelerated learning committee)
- TEC §29.005 (IEP team and content — §§(b-1), (c), (g))
- TEC §29.011 (transition services beginning at age 14, Texas)
- TEC §30.002(c)(4), (e), (f) (visual impairment / braille presumption)

These additions feed into the discovery log of `corpus-inventory.md`.

---

## Ambiguities and open questions

New entries appended to [synthesis/ambiguity-resolution-log.md](../../synthesis/ambiguity-resolution-log.md):

- **AMB-001** — TEC §29.0051 scope: "the written statement of a student's IEP is only required to include information in the model form." The Model Form is the floor; but the form itself omits some things TEA expects (special-factors consideration, harmful-effects analysis, etc.). **Question:** does omitting those non-form-required items from an IEP create a procedural violation under any rule other than §29.0051 (e.g., under 19 TAC §89.1055 or 34 CFR §300.324)? **Bucket:** `defer-to-legal-review`. **Stakes:** whether the system enforces the Model Form as a complete floor or only as the §29.0051 floor and additionally enforces TEA-monitoring expectations. References OBL-017.
- **AMB-002** — Harmful-effects analysis not on Model Form. The IEP Development TA (July 2020, p. 24) describes a §300.116(d) harmful-effects requirement, but the Model Form has no field for it. Section XI ("Justification for Nonparticipation") cites §300.320(a)(5), not §300.116(d). **Question:** is harmful-effects analysis part of the §29.0051 floor (and TEA simply omitted it), or is it a §300.116(d) obligation that lives outside the §29.0051 floor and must be captured in a Model-Form-extension field? **Bucket:** `defer-to-legal-review`. **Stakes:** required-vs-optional Texas-tenant field in the IEP. References OBL-027.
- **AMB-003** — 19 TAC §89.63 vs §89.1005 for instructional arrangements. The Model Form Section XII cites §89.1005, while the IEP Development TA cites §89.63. These may be (a) the same rule under a Texas-rule-reorganization renumbering, or (b) two distinct provisions covering different aspects of instructional-arrangement coding. **Question:** which is the current operative citation, and what is the relationship between them and PEIMS funding codes? **Bucket:** `resolved-by-primary-source` (open — needs primary source). **Stakes:** PEIMS submission correctness. References OBL-022, OBL-023.
- **AMB-004** — VI Expanded Core Curriculum: 9 areas on Model Form vs 10 areas in IEP Development TA. The Model Form Section XIX enumerates 9 ECC areas (compensatory skills, orientation and mobility, social interaction skills, career planning, assistive technology, independent living, recreation and leisure, self-determination, sensory efficiency). The IEP Development TA (p. 32) listed 10, with "Career Education" and "Career Planning" as separate items. **Question:** is the Model Form's 9-item list the current operative set under TEC §30.002 and 19 TAC §89.1055(d), or is "Career Education" still required and just merged into "Career Planning" on the form? **Bucket:** `resolved-by-primary-source` (open). **Stakes:** completeness of the VI supplement; per-area structured fields in data model. References OBL-026.
- **AMB-005** — Autism supplement title and eligibility scope. The Model Form Section XXII title says "AUTISM OR OTHER PERVASIVE DEVELOPMENTAL DISORDER (PDD)." PDD as a DSM term is obsolete (DSM-5 subsumes PDD under Autism Spectrum Disorder); the 13 IDEA eligibility categories list "Autism," not "PDD." **Question:** does the Texas autism supplement apply (a) only to students whose IDEA-eligibility = Autism, or (b) more broadly to students with PDD-related diagnoses regardless of IDEA-eligibility category? **Bucket:** `defer-to-legal-review`. **Stakes:** eligibility-trigger logic for autism supplement; potential for students miscategorized to receive the supplement without statutory anchor. References OBL-025.
- **AMB-006** — Supplemental Accelerated Instruction (§XXVI) vs. AIP/IPI (IEP Development TA p. 27). The IEP Development TA (July 2020) describes "Accelerated Instruction Plan (AIP)" and "Intensive Program of Instruction (IPI)" as the post-STAAR-failure supplement. The Model Form (Section XXVI) uses "Supplemental Accelerated Instruction" with citation to 19 TAC §104.1001(f)(5), which post-dates the IEP Development TA (HB 4545, 87th Legislature, 2021). **Question:** does §XXVI supersede or supplement AIP/IPI? Are the AIP/IPI obligations still in effect alongside SAI, or has SAI replaced them entirely? **Bucket:** `resolved-by-primary-source` (open — needs review of TEC §28.0211 and §28.0211(f-1) as amended). **Stakes:** which post-STAAR-failure workflow the system implements. References OBL-032.
- **AMB-007** — Service-line goal-scoping. The Model Form's Sections II–VII repeating block strongly suggests services are scoped to a single goal area. But many services (e.g., a daily 30-min speech-language therapy) support multiple goals. **Question:** is "duplicate the service line under each goal it supports" the intended Texas mechanic, or does TEA accept a single service-line that lists multiple goals it serves? **Bucket:** `defer-to-legal-review` (likely `leave-flexible-in-architecture`). **Stakes:** data shape for services + service-goal linkage table design. References OBL-023, OBL-033.
- **AMB-008** — Section XV "duplicate as needed" interaction with multi-parent families. The Model Form provides two "Parent" signature rows in Section XIII and four agreement rows in Section XIV (parent, other parent, adult student, district rep). For divorced-parent families where one parent has educational decision-making rights and the other does not, or where one parent agrees and the other disagrees, the form's "duplicate Section XV as needed" allows per-parent disagreement statements. **Question:** how does the system represent custodial-rights variations? Is one parent's agreement sufficient to bind the other? **Bucket:** `defer-to-legal-review`. **Stakes:** parent-identity and decision-rights modeling.

---

## Cross-references

- **TEA Technical Assistance: IEP Development (July 2020)** — `companion`: the prose explanation of every section of this form; the analytical note for the form's prose source. Resolves a couple of ambiguities raised in that note (the §89.1085 TSBVI/TSD anchor in the IEP Development TA was a stale link; this form's Section XXIV uses §89.1085(c) correctly).
- **Guidance for the IEP Model Form (November 2022)** — `companion`: the Model Form's own per-section authoring guidance; analyzed together here.
- **TEC §29.0051 (Tex. Ed. Code, Senate Bill 1788, 82nd Legislature)** — `is-source-of`: the statute creating this form. Promotion of OBL-017 requires reading this primary text.
- **TEC §29.005 (IEP team and content)** — `cites`: Sections XIII, XIV, XV, XVI, XXV all cite §29.005 subsections directly.
- **TEC §29.011 (transition planning)** — `cites`: Section XVII anchor.
- **TEC §30.002 (visual impairment, Expanded Core Curriculum)** — `cites`: Section XIX anchor.
- **TEC §28.0211 (HB 4545 — accelerated instruction)** — `cites`: Section XXVI anchor.
- **34 CFR §300.320 (federal IEP content)** — `is-source-of`: the federal half of the floor. Sections III, IV, V, VI, VII, VIII, IX, X, XI, XVII (federal block), XVIII, XX all cite §300.320 subsections.
- **34 CFR §76.731 (EDGAR — records of compliance)** — `cites`: the form's cover-page disclaimer. **NEW** discovery — captured to corpus-inventory.
- **19 TAC §89.1049(a), §89.1050, §89.1055(b)–(g), §89.1075(e), §89.1085(c), §89.1092, §89.1094** — `is-source-of`: Texas administrative code citations on Sections XII, XIII, XVII, XVIII, XIX, XXI, XXII, XXIII, XXIV, XXV.
- **19 TAC §89.1005** — `cites`: Section XII (instructional setting). Possibly distinct from 19 TAC §89.63 (cited in IEP Development TA).
- **19 TAC §§101.5, 101.1003, 101.1005** — `cites`: Section IX assessment-participation rules.
- **19 TAC §104.1001(f)(5)** — `cites`: Section XXVI supplemental accelerated instruction.
- **Texas Estates Code Ch. 1357 (supported decision-making)** — `cites`: Sections XVII (transition for ≥18), XVIII (transfer of rights).
- **case-management.md (author synthesis)** — `parallel`: many fields the spec describes (PLAAFP, goals, services, transition, BIP) map directly to Model Form sections; the form is the canonical schema for the IEP entity.
- **goal-building.md (author synthesis)** — `parallel`: four-component goal rubric → Section IV.

---

## Product implications (tentative)

The following are *judgments* about what this source means for the case-management system architecture. Tagged tentative; refined later in synthesis or in ADRs.

1. *Architectural note (tentative):* **The Texas IEP data model is the Model IEP Form, schema-mapped 1:1 plus eight Texas-supplement extensions.** Section I → student identifying info (projected from student record). Sections II–VII → repeating `goal_area[]` with `plaafp`, `goal[]`, `progress_measurement_method`, `benchmarks[]`, `services[]`. Section VIII → `progress_reporting_cadence`. Section IX → `assessment_participation[]` per content area. Section X → `extracurricular_supports` narrative. Section XI → `nonparticipation_justification` narrative. Section XII → `placement_arrangement` enum + `length_of_school_day` field. Sections XIII–XVI → `ard_meeting_record` with participants, agreement, disagreement statements, deliberations. Sections XVII–XXVI → conditional supplements as eligibility/decision-driven entities. **The Model Form is the schema authority; vendor-extension fields are tagged `extension` and explicitly subordinate.** This is a stronger constraint than the seed spec ([case-management.md](../../../temp/texas-funcational-product/case-management.md)) describes; the Model Form is the floor not a starting point.

2. *Architectural note (tentative):* **Services are goal-scoped by default, not student-scoped.** Per the Model Form's Sections II–VII repeating block, the Texas IEP structurally anchors services to the goal they support. Vendor systems that store a flat student-level service list are non-conformant with the Model Form's structure. Architecture: `service_spec` has a foreign key to `goal_area`; many-to-many cross-references are allowed (a single physical service line can be cited under multiple goals it serves) but the primary table is goal-anchored. AMB-007 logs the open question; default to goal-scoped with optional multi-goal references.

3. *Architectural note (tentative):* **The five-column service-spec is non-negotiable.** Per Section VII and Section XXI: Type / Frequency / Amount-of-Time / Beginning-Ending-Date / Location. The system MUST NOT collapse Frequency × Amount-of-Time into a single "minutes per week" field. Each service line is a row with explicit columns for each.

4. *Architectural note (tentative):* **Eight Texas supplements are eligibility-/decision-triggered, never user-toggled.** Transition (age ≥14), transfer of rights (age 17–18 IEP window), VI (eligibility = VI), transportation (related service = transportation), ESY (ARD decision), Autism (eligibility = Autism), residential placement (placement decision), TSBVI/TSD placement (placement decision), BIP (ARD decision), Supplemental Accelerated Instruction (STAAR/EOC failure). The system auto-creates the supplement entity when the trigger condition holds; the case manager cannot dismiss it. Absence of an auto-created supplement on a triggered student is a finding.

5. *Architectural note (tentative):* **Section IX assessment-participation is per-content-area, not per-IEP.** This is the key shape distinction for the Texas Model Form's assessment table — each row is one content area (reading, math, etc.). Selecting STAAR Alt-2 in one content area triggers benchmark-required for goals in *that* content area, not for the whole IEP. The system needs a content-area-to-goal-area mapping (or, equivalently, a `goal_area.content_area` field on academic goals).

6. *Architectural note (tentative):* **Signature ≠ agreement.** Section XIII captures attendance via signature; Section XIV captures agreement separately. The system must store these as distinct entities with distinct semantics. A signed Section XIII row with a "No" in Section XIV is a valid (and consequential) state; it is *not* an inconsistency.

7. *Architectural note (tentative):* **The Section XIV agreement grid is the input to the OBL-019 recess-or-implement state machine.** A "No" from the parent or LEA rep determines whether the meeting is in `agreed` / `recessed` / `implemented_over_disagreement` state. The state machine has timer-driven transitions (10-school-day recess deadline) and document-driven transitions (PWN on implementation).

8. *Architectural note (tentative):* **Harmful-effects analysis is a Model-Form-extension field.** Per AMB-002, the Model Form omits the §300.116(d) harmful-effects requirement. The system MUST capture harmful-effects narrative (per OBL-027) but should explicitly tag this field as `outside_model_form_floor: federal-§300.116(d)`. This tagging supports tenant configuration (the field is required for Texas tenants by TEA monitoring practice; for hypothetical non-Texas tenants, the field is still federally required).

9. *Architectural note (tentative):* **Special-factors-consideration record (LEP, communication, AT, behavior, braille) is a Model-Form-extension field.** Per the form's own cover-page disclaimer: the Model Form does not include §300.324 special-factors consideration. TEA monitoring expects it; the system needs a structured `special_factors_considered` entity with the 5 federal special-factors per §300.324(a)(2). Tag as `outside_model_form_floor: federal-§300.324(a)(2)`.

10. *Architectural note (tentative):* **Section XII placement enum is bound to PEIMS funding-arrangement codes.** The 11-value Texas instructional-arrangement set drives state-funding submission. The system's placement field MUST use this enum; free-text placement is non-conformant.

11. *Architectural note (tentative):* **Section XVII transition has a two-state trigger.** Age 14 fires the state-transition consideration block (10 issues); age 16 fires the federal-transition postsecondary-goals block (4 domains + courses of study). The system's transition entity has both blocks with independent age-based activation. The federal block's `independent_living_skills` subfield is conditional ("where appropriate") — the data shape includes a `not_applicable: bool` marker.

12. *Architectural note (tentative):* **Section XXVI Supplemental Accelerated Instruction (HB 4545) supersedes the IEP Development TA's "AIP/IPI" articulation.** The Model Form's §XXVI is the current Texas operative supplement for post-STAAR-failure planning. The system needs the SAI workflow (STAAR result → ARD-as-accelerated-learning-committee → SAI plan → ≥30-hour-per-subject delivery → parent copy). AMB-006 logs the open question on whether AIP/IPI remains operative alongside SAI.

13. *Architectural note (tentative):* **Spanish Model Form availability changes the parent-IEP-delivery workflow.** TEA publishes a Spanish Model IEP Form; when a parent's native language is Spanish, the system can deliver the form-style structured Spanish version (per OBL-021's written-translation tier) rather than relying on an interpreter-recorded audio rendition. The system's IEP renderer needs a Spanish template that maps section-by-section to the English version.

14. *Architectural note (tentative):* **The form does not specify supplement lifecycle on eligibility change.** When a student's qualifying eligibility shifts off Autism (e.g., to Other Health Impairment) or off VI, the corresponding Section XXII or XIX supplement is no longer required. The system needs explicit `applicability_window` semantics for supplements: when applicable, populate; when applicability lapses, retain history but mark `inactive`. AMB from IEP Development TA #13 (supplement lifecycle) remains open.

15. *Architectural note (tentative):* **EDGAR §76.731 records-of-compliance is a system-level obligation.** The form's cover-page disclaimer cites §76.731 explicitly. This is the federal records-retention rule for LEAs receiving federal funds. The case-management system's audit-log and document-retention policy needs to satisfy §76.731 — every meaningful action (decision, document creation, parent communication, service delivery) needs a durable record. This is broader than FERPA §99.32 (which covers disclosure events) and feeds into a future obligation.

---

## Provenance and access metadata

- **Form PDF URL:** https://tea.texas.gov/academics/special-student-populations/review-and-support/model-iep-form-english.pdf
- **Form portal URL:** https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/iep-model-form
- **Guidance PDF URL:** https://fw.escapps.net/sites/default/files/custom/directory1/Guidance%20for%20the%20IEP%20Model%20Form.pdf
- **Date accessed:** 2026-05-11
- **Local form PDF:** `/tmp/tea-model-iep/model-iep-form-english.pdf` (392 KB)
- **Local form text extraction:** `/tmp/tea-model-iep/model-iep-form-english.txt` (`pdftotext -layout`, 488 lines)
- **Local Guidance PDF:** `/tmp/tea-model-iep/guidance-for-iep-model-form.pdf` (857 KB)
- **Local Guidance text extraction:** `/tmp/tea-model-iep/guidance-for-iep-model-form.txt` (1,773 lines)
- **Analyst:** Claude (Opus 4.7 1M); first deep analytical pass on the Model IEP Form artifact; methodology per [methodology.md](../../methodology.md).

### Known gaps in this pass

- **Spanish form version:** not directly retrieved. TEA portal references it at `model-iep-form-spanish.pdf`; assume content parallel to English (per TEA's translation discipline), but a separate verbatim pass should confirm.
- **Older form versions:** no superseded English versions retrieved. The portal page references SB 1788 (2011) origin; intermediate versions (2016, 2020) may exist (e.g., the November 2016 Guidance referenced in the July 2020 IEP Development TA suggests a 2016 form revision). For this analysis, the operative form is the one currently published (matching the November 2022 Guidance citation pattern).
- **Word versions:** not retrieved. Word versions may include native form-field metadata (text-box names, validation rules) that the PDF flattens. A future analytical pass could extract Word-form-field schema to refine data-model field-naming.
- **TEC §29.0051 primary text:** not retrieved this pass. Required to promote OBL-017 to `verified-against-primary`. Captured to Phase A.1.2 of the research plan.
- **19 TAC §89.1055 primary text:** the operative Texas administrative rule for IEP content, autism supplement, VI supplement, ESY, BIP. Not retrieved this pass. Required to promote OBL-011, OBL-025, OBL-026, OBL-028.
- **19 TAC §89.1092, §89.1094 primary text:** required to promote residential-placement supplement obligations.
- **TEC §30.002 primary text:** required to promote OBL-026 (VI supplement and braille presumption).
- **TEC §28.0211(f-1) and 19 TAC §104.1001(f)(5) primary text:** required to promote OBL-032 (SAI).
