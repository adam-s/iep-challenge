# Technical Assistance: Individualized Education Program (IEP) Development — TEA, July 2020

## Metadata

- **Title:** Technical Assistance: Individualized Education Program (IEP) Development
- **Publisher:** Texas Education Agency (TEA), Division of Special Education Program, Technical Assistance Team
- **Date / version:** Created July 2020; revised July 2020 (PDF metadata)
- **URL:** https://texasprojectfirst.org/wp-content/uploads/2022/12/FinalAccessibleIEPDevelopment-July-2020_website_locked-1.pdf (mirror; hosted by Texas Project First; TEA-owned original PDF; encrypted/copy-protected)
- **Local copies:**
  - `/tmp/texas-iep.pdf` — original (encrypted)
  - `/tmp/texas-iep-decrypted.pdf` — decrypted with `qpdf`
  - `/tmp/texas-iep.txt` — `pdftotext -layout` extraction, 1,845 lines
  - `/tmp/texas-iep-html/index.html` — `pdftohtml` extraction with hyperlinks (227 unique `<a>` element/text pairs; 175 distinct external URLs)
- **Length:** 41 pages (including covers and resource pages)
- **Type:** technical-assistance guidance (state agency interpretation of federal + state requirements)
- **Authority level:** **6** (TEA technical assistance) on the [methodology.md](../../methodology.md#source-authority-hierarchy) hierarchy. Not primary law; describes what TEA monitors against. Obligations extracted here are tagged `extracted` and must be verified against the primary statute or regulation before promotion to `verified-against-primary`.
- **Disclaimer (verbatim, p. 2):** "The Texas Education Agency has developed this document to provide technical assistance to local education agencies and parents. The intention of this document is to provide helpful, general information. It does not constitute legal advice nor is it a substitute for consulting with a licensed attorney. The information should not be relied upon as a comprehensive or definitive response to a specific legal situation. This document may not include a complete rendition of federal law."
- **Access date:** 2026-05-11

---

## Summary

This is TEA's plain-language synthesis of how Texas educators should develop an Individualized Education Program (IEP) under federal IDEA Part B and Texas-specific statute/rule. It walks every component of the IEP in the order TEA recommends an Admission, Review, and Dismissal (ARD) committee work through it: identifying information, present levels of academic achievement and functional performance (PLAAFP), measurable annual goals (and short-term objectives/benchmarks where required), special education and related services, least restrictive environment (LRE) and instructional arrangement, statewide and district assessment participation, equal access to extracurricular and nonacademic activities, the eight Texas-specific supplements (transition, transfer of rights, visual impairment, transportation, ESY, autism, residential placement, TSBVI/TSD placement, and behavior intervention), and the procedural mechanics of ARD-meeting documentation (participants, agreement/disagreement, recess-and-reconvene, copy provision, IEP amendment without a meeting).

The guide is structured as a navigable hyperlinked reference. It uses two visual conventions worth noting for any system that ingests it: a **pencil "Note"** icon flags considerations that are usually clarifications or operational reminders, and a **blue-rectangle "Best Practice Tip"** flags TEA recommendations that are *not* legal requirements. The guide also distinguishes its own ALL-CAPS hyperlinks ("legal citation and definition") from lowercase hyperlinks (related website/resource). For the case-management system, that visual cue maps to obligation-vs-recommendation tagging.

Two architectural anchors recur throughout. First, TEA's **Model IEP Form** (developed per TEC §29.0051) and the companion **Guidance for the Model IEP Form** define the required IEP elements; the guide repeatedly notes that information offered "that goes beyond the Model IEP Form represents best practice and not required IEP elements" (p. 4). Second, the guide hyperlinks heavily into **The Legal Framework**, an ESC18-hosted regulation-by-regulation index (175+ links). For every load-bearing operational requirement, the guide deep-links to the relevant Legal Framework citation, summary, or glossary entry. The Legal Framework is therefore the citation backbone behind almost every TEA recommendation in this document and is the single most-referenced downstream resource.

What the guide is *not*: it is not the law, it does not enumerate timelines for the **Full and Individual Initial Evaluation (FIIE)** or the **initial ARD meeting** (those live in TEC §29.004 and 19 TAC §89.1011 and are surfaced by a sibling TEA TA document, *Technical Assistance: Child Find and Evaluation*, also from June 2020, which this guide cross-references), it does not detail discipline procedures beyond pointing at *The Legal Framework: Discipline*, and it does not cover Section 504 or independent educational evaluations.

For the case-management product, this is the canonical TEA articulation of "what goes in the IEP and how the ARD committee should construct it." It is the closest thing to a single-document specification of the artifact our system creates. It is also the source whose recommendations TEA monitoring uses as a comparison standard, even when those recommendations are softer than primary regulation.

---

## Section-by-section analysis

### Cover and Table of Contents (pp. 1–2)

The TOC enumerates twelve sections plus a Welcome Letter and a closing Resources section:

1. Welcome Letter (p. 3)
2. IEP Overview (p. 4)
3. IEP Identifying Information (p. 8)
4. Present Levels of Academic Achievement and Functional Performance (PLAAFP) (p. 9)
5. Goals and Objectives (p. 12)
6. Special Education and Related Services (p. 17)
7. Least Restrictive Environment (LRE) (p. 21)
8. Statewide and District Assessments (p. 25)
9. Opportunities to Participate in Extracurricular and Nonacademic Activities (p. 28)
10. Supplement(s) (p. 28; runs to p. 35)
11. ARD Committee Meeting Documentation (p. 35)
12. Resources (p. 38)

The disclaimer (quoted in Metadata) sits below the TOC. The cover photo credits North Hopkins ISD; subsequent section photos credit Eagle Pass, Gainesville, Klein, East Central, El Paso, Fort Worth, TSBVI, and Klein ISDs — TEA's choice to feature small/rural districts and SI specialty schools.

### Welcome Letter (p. 3)

Operational rather than substantive. Establishes the document's purposes ("clarify TEA's recommendations for practice," provide "requirements, links to resources, best practice tips, examples") and conventions:

> "Links that are in lower case like this will take you to a related website, resource, or document that supports the information you are reading about."
>
> "Links that use all capital letters, LIKE THIS, will take you to a legal citation and definition."
>
> "'Notes' point out important reminders or considerations. Notes use a pencil icon"
>
> "'Best Practice Tips' have a blue rectangle around them"

— pp. 3, verbatim list of conventions

These conventions matter because the document's visual coding is the primary signal for distinguishing legal requirement from TEA recommendation. Any downstream ingestion (citation indexer, RAG pipeline) should preserve that distinction.

Contact for broken links or feedback: `sped@tea.texas.gov`.

> "For a glossary of special education terms please see: The Legal Framework Glossary." — p. 3

Forward-references both *The Legal Framework Glossary* (ESC18-hosted) and the TEA SPED division's own correspondence channel.

### IEP Overview (pp. 4–7)

The most front-loaded section. Subsections:

#### Setting Rigorous Expectations (p. 4)

> "The IEP must be individualized, based on the unique needs of that child, and designed to enable him or her to work towards grade level content standards and achieve challenging goals." — p. 4

This sentence operates as TEA's statement of the *Endrew F.* standard, although the Supreme Court case is not named explicitly. It anchors the rest of the document — every later substantive section traces back to "individualized," "grade-level content standards," and "challenging goals."

#### What is the IEP, and why is it developed? (p. 4)

Cites 34 CFR §300.1(a) verbatim:

> "all children with disabilities have available to them a free appropriate public education that emphasizes special education and related services designed to meet their unique needs and prepare them for further education, employment, and independent living." — quoting 34 CFR §300.1(a), p. 4

Notes that IFSPs (Individual Family Service Plans) and ECI (Early Childhood Intervention) — IDEA Part C, ages 0–3 — are out of scope; defers to Texas Health and Human Services Commission.

#### What is required to be in an IEP? (p. 4)

> "The Model Individualized Education Program (IEP) Form is posted by the Texas Education Agency (TEA) in compliance with Texas Education Code (TEC) § 29.0051, which requires the TEA to develop an optional model IEP form that includes only information found in the federal model IEP form and in any state-imposed requirements relevant to an IEP that are not required under federal law. Use of the Model IEP Form is not required, but it details the required elements of the IEP." — p. 4

> "STATE LAW provides that the written statement of a student's IEP is only required to include information in the model form. Therefore, content offered in this guidance that goes beyond the Model IEP Form represents best practice and not required IEP elements." — p. 4

**Key architectural finding:** Under TEC §29.0051, the *statutory* minimum IEP content is whatever's in the TEA Model IEP Form. Anything in this guide beyond that is recommendation. This is critical for our system: the data model anchors to the Model IEP Form fields; additional fields are configurable but not required to generate a compliant IEP.

#### When and where is the IEP developed? (p. 4–5)

> "The meeting must be held at a time and place that is mutually agreeable, and the school MUST take steps to ensure that one or both parents are present at every ARD committee meeting or are given the opportunity to participate. If a parent cannot attend an ARD committee meeting, the LEA must allow the parent to participate through other means, such as by telephone or video conference." — pp. 4–5

> "Schools may draft components of the IEP before the ARD meeting but must make parents aware that these portions are only a draft and can be modified by the ARD committee." — p. 5

> "IEPs are reviewed at least annually. However, the IEP can be revised more frequently as appropriate. The IDEA requires the ARD committee REVISE THE IEP as appropriate to address: a lack of expected progress toward the annual goals; reevaluation results; information provided to or by the parents that is needed to determine eligibility or continued eligibility, as well as the educational needs of the student; the student's anticipated needs; or other matters." — p. 5

The "REVISE THE IEP" anchor links to 34 CFR §300.324(b)(1)(ii). This is one of the document's clearest legal anchors and feeds OBL-004 (annual ARD) plus a new obligation about *interim* IEP revision triggers.

**Note (pencil):** > "In federal regulations, the ARD committee is referred to as the IEP team or IEP committee." — p. 5. Texas-vs-federal terminology mapping confirmed.

#### Who are the required members at the ARD meeting? (pp. 5–6)

Required members:

- Parent or adult student with a disability (with hyperlink to 34 CFR §300.30 — definition of PARENT)
- Regular education teacher (MUST, to the extent practicable, be responsible for implementing a portion of the IEP)
- Special education teacher, or where appropriate, special education provider
- LEA representative — qualified to provide/supervise specially designed instruction, knowledgeable about general curriculum, knowledgeable about LEA resources
- Individual who can interpret instructional implications of evaluation results

> "If the student has more than one regular education teacher responsible for carrying out a portion of the IEP, the LEA may designate which teacher or teachers will serve as ARD committee members, considering the interests of the student." — p. 5

Required in certain circumstances (p. 6) — load-bearing list for our system because each adds a conditional-attendee requirement:

- Discretionary members (specialists, school counselors) — at parent or LEA discretion
- Student when appropriate (REQUIRED when postsecondary goals/transition will be discussed)
- Representative of any participating agency likely to be responsible for providing or paying for transition services (with parent/adult-student consent)
- LPAC member if the child is identified as an English learner
- CTE representative — preferably the teacher — if student is being considered for initial or continued CTE placement; "may not serve in a dual role as another required ARD committee member"
- TVI if visual impairment suspected or identified
- TODHH if deaf/hard of hearing suspected or identified
- Both TODHH and TVI if deaf-blind
- ECI coordinator or representative at parent request at the initial ARD for a previously ECI-served child
- JJAEP administrator or designee MUST be invited for an ARD discussing expulsion/discretionary placement in JJAEP

> "The only dual roles permitted on a student's ARD committee are the member who can interpret instructional implications for evaluation results and the member who is on the language proficiency assessment committee (LPAC). The LPAC representative may not serve a dual role as the LPAC and LEA representative on the ARD." — p. 6, Note

This is the operational rule that drives our "ARD composition validator": we can enforce dual-role constraints and surface required attendees per student attribute (English learner status, sensory disability flag, age 14+ for transition, JJAEP context).

**Best Practice Tip (blue rectangle, p. 7):**
> "The best representative of the needs of the English Learner in the ARD is typically the bilingual or English as a Second Language educator who directly instructs the student and has detailed knowledge of the student's linguistic needs and strengths."

Tag as recommendation, not requirement.

#### Excusal from ARD committee meetings (p. 7)

> "There are specific requirements for obtaining INFORMED CONSENT in writing from parents that must be followed prior to excusal of an ARD committee member." — p. 7, Note

The excusal rules apply to required members only; do not apply to: parent, student with a disability, adult student post-transfer, discretionary members. The INFORMED CONSENT anchor links to the ESC18 Legal Framework summary for FID=190.

The graphic that conveys the actual excusal mechanism (consent + written input from the excused member) is *not* in the text extraction — it's image-rendered. This is a known extraction gap for any future RAG ingestion.

#### Identification and Eligibility Overview (p. 7)

Section is mostly an image graphic. The next page lists the 13 disability categories.

#### Resources (p. 8)

Inline-listed resources for the IEP Overview section:

- The Legal Framework ARD Committee Membership (ESC18)
- IRIS Center – Overview of High-Quality IEPS
- Progress in the General Curriculum - Administrators Featured Resources (IEPs) (ESC20)
- TEA Guidance for Inviting Agency Representatives to ARD committee Meeting
- TEA English Learner FAQ - LPAC
- Child Find, Evaluation, ARD Supports Network ARD 101 recorded webinar

### IEP Identifying Information (p. 8)

> "There are no legal requirements mandating specific demographic or identifying student information that must be included in the IEP. Typically, school teams include pertinent information to assist personnel in identifying the student. ARD committees are not required to identify the disability type in the IEP." — p. 8

**Architecturally significant:** TEA explicitly says identifying information fields are not legally required. Suggested fields: name, gender, ID, address, DOB, age, grade, disability(ies), parent name and contact info, campus, district. These are common-practice rather than legal requirements.

The two eligibility questions an ARD committee must answer:

1. Does the child meet the criteria for at least one of the thirteen eligibilities?
2. As a result of the disability, does the child have a need for special education services?

Both must be yes. Reference: 34 CFR §300.8 (federal eligibility categories); 19 TAC §89.1040 (Texas eligibility criteria); pp. 16–19 of the *Technical Assistance: Child Find and Evaluation* guidebook for descriptions.

### 13 Disability Categories (p. 9)

Listed in order:

1. Auditory Impairment (Deaf or Hard of Hearing)
2. Autism
3. Deaf-Blindness
4. Emotional Disturbance
5. Intellectual Disability
6. Multiple Disabilities
7. Noncategorical Early Childhood
8. Orthopedic Impairment
9. Other Health Impairment
10. Specific Learning Disability
11. Speech or Language Impairment
12. Traumatic Brain Injury
13. Visual Impairment Including Blindness

Note that "Noncategorical Early Childhood" is a Texas-permitted category for ages 3–5 (not in the federal 13). The case-management system must enumerate these exactly; the eligibility enum drives downstream logic (autism supplement requirement, VI/HI service triggers, transition planning timeline).

Resources for this section: Parent's Guide to the Admission, Review, and Dismissal Process (SPEDTex, multiple languages); *Technical Assistance: Child Find and Evaluation* (TEA).

### Present Levels of Academic Achievement and Functional Performance (PLAAFP) (pp. 9–11)

> "The Present Levels of Academic Achievement and Functional Performance (PLAAFP) is a statement (or statements) in a student's IEP that provides information on how the disability affects involvement and progress in the general curriculum, which is described in the Texas Essential Knowledge and Skills (TEKS), Texas Prekindergarten Guidelines, or the Texas Infant, Toddler, and Three-Year-Old Early Learning Guidelines." — p. 9

**Content the guide says a PLAAFP "should include"** (page-rendered as a graphic; partial recovery from text):

> "The ARD committee MUST CONSIDER multiple factors, including the student's strengths and academic and nonacademic needs in the development of the IEP. Therefore, the PLAAFP must establish an overall baseline of the student's strengths and needs across academic and functional areas so that the ARD committee can effectively develop the IEP." — p. 10

The "MUST CONSIDER" anchor links to 34 CFR §300.324(a) — the special-factors-considered list.

**Data inputs the guide enumerates as appropriate to a PLAAFP** (p. 10) — this is essentially the case-management "evidence" surface for the PLAAFP:

- Work samples
- Behavioral data
- Parent information and observations
- Teacher input and observations
- Curriculum-Based Assessments (e.g., oral reading fluency, math calculation probes)
- Student inventories
- Anecdotal records
- IEP progress report data
- Classroom observation data
- Intervention progress data
- Statewide assessments
- Benchmark and local assessments
- Classroom tests and quizzes
- Full and Individual Initial Evaluation (FIIE) or reevaluation
- Medical records
- Outside evaluation(s)
- Discipline records
- Attendance records

**Architectural note (tentative):** the PLAAFP authoring surface should ingest from this taxonomy of evidence types — most of which already live in adjacent systems (SIS attendance/discipline, ECI/medical, MTSS intervention logs). PLAAFP authoring is a synthesis surface, not an entry surface.

**Vague vs. specific PLAAFP example (pp. 10–11):** TEA contrasts the unacceptable use of acronyms ("EOWPVT-R and ROWPVT-R") with a specific narrative tying observed behavior frequency to identified need. The specific example uses observable-behavior-with-frequency phrasing identical to how the guide later defines measurable annual goals — strong signal that TEA expects the PLAAFP to be authored in the same evidence-grounded language as the goals it generates.

#### Role of the PLAAFP in developing goals (p. 11)

> "The decision of what goals to include in a student's IEP should be made only after examining the student's PLAAFP. The ARD committee will utilize the student's PLAAFP to identify areas of critical need that are keeping the student from accessing and/or progressing in the general curriculum. The goal should be something the student can reasonably be expected to attain within one year." — p. 11

#### Resources (p. 11)

- Individual Education Plan (IEP) Annual Goal Development - Question and Answer Document (ESC20)
- IRIS Center – High-Quality PLAFFP Statements (note: misspelling "PLAFFP" appears in original)
- ESC 20 Present Levels of Academic Achievement and Functional Performance (PLAAFP) at a Glance Document
- Texas Complex Access Network (TXCAN) PLAAFP Resources
- USED Dear Colleague Letter IEP Alignment with State Standards (2015)

### Goals and Objectives (pp. 12–17)

#### Background (p. 12)

> "The Individuals with Disabilities Education Act (IDEA) 2004 requires that all students who receive special education services have measurable annual goal(s) included in their Individualized Education Programs (IEPs). According to IDEA, measurable annual goals are designed to: meet the child's needs that result from the child's disability to enable the child to be involved in and to make progress in the general education curriculum and, meet each of the child's other education needs that result from the child's disability." — p. 12

> "Additionally, Every Student Succeeds Act (ESSA) and IDEA regulations require that all students, including those with disabilities, be included in the statewide assessment system. Because all students are included in the statewide assessment system, they must have access to the general education curriculum that is tested using this system. … Due to these requirements, all students receiving special education services in academic areas must have corresponding standards-based annual goals that link to enrolled grade-level content standards." — p. 12

**Architectural note (tentative):** the guide's read of ESSA + IDEA is that academic services trigger standards-based-goal authoring — every academic service requires a TEKS-linked annual goal. This is a stronger framing than the federal regulation itself uses (the regulation says goals must enable progress; TEA's interpretation operationalizes that as "standards-linked"). Tag as TEA interpretation.

#### Best Practice Tips on measurable annual goals (p. 12, blue rectangle)

> "Measurable annual goals:
> - Are statements that describe what a student with a disability can reasonably be expected to accomplish (within 12 months) in the student's special education program;
> - Identify specific areas where a student with a disability needs assistance from a special education professional (e.g., special education teacher, speech-language pathologist, related services); and
> - Address critical needs identified in a student's PLAAFP statement that are keeping the student from accessing and/or progressing in the general curriculum.
>
> Remember, measurable annual goals include skills and/or knowledge that can be measured and mastered, not activities."

Tag as TEA recommendation; the bullets refine but do not reduce the federal floor.

#### Four critical components of a measurable goal (p. 13)

The guide articulates the Texas "four-component" rubric that recurs throughout TEA materials and feeds the IEP Quality and Rigor Rubric:

1. **Timeframe** — "amount of time in the goal period and usually specifies the number of weeks or a date for completion."
2. **Conditions** — "how progress toward the goal occurs … specific resources that must be present for a student to reach the goal … condition of the goal should link to the behavior being measured."
3. **Behavior** — "performance that is being monitored. It represents an action that can be directly observed and measured."
4. **Criterion** — "how much, how often, or to what level the behavior must occur to demonstrate that the goal has been achieved. The goal criterion specifies the amount of growth that is expected within the goal timeframe."

Example given (table on p. 13): "By the end of the sixth reporting period | given a familiar two-step verbal direction stated one time (e.g., take off your coat and hang it on the hook) | Jaime will correctly complete both steps | across 80% of trials for mastery."

This is the same structure encoded in OBL-011 already in [obligations.md](../../obligations.md#obl-011-iep-content--measurable-annual-goals-with-4-components).

#### Vague vs. specific goal examples (p. 14)

Worth quoting one for what it teaches about TEA's authoring expectations:

> "Vague: Becca will improve oral skills.
> Specific: By the next annual IEP, when provided a visual schedule of the daily routine and asked, 'What comes next?', Becca, a four-year-old student, will verbally state the correct activity in 4 out of 5 daily trials across 3 consecutive days." — p. 14

The "vague" form is the kind of language TEA would flag in monitoring; the "specific" form is the target.

#### Academic vs. functional goals (p. 14)

> "Academic and functional goals are written using the same four required elements: timeframe, condition, behavior, and criterion. The only difference between the two is that functional goals do not require a link to the enrolled grade-level content standards (TEKS, Texas Prekindergarten Guidelines, or The Texas Infant, Toddler, and, Three-Year-Old Early Learning Guidelines and/or district-adopted prekindergarten curriculum)." — p. 14

> "However, if the student's behavioral needs require him or her to be removed from the general education setting for any portion of the day, then he or she would also need a goal- specific to the course/curriculum from which he or she is removed, regardless of whether or not the content is modified." — p. 14

**Architectural note (tentative):** a student's *placement* and *curriculum* fields jointly determine whether functional-only goals are sufficient. The data model must record curriculum-removal status per goal and validate against the academic-goal-for-removed-content rule.

#### Benchmarks or Short-Term Objectives (pp. 14–16)

> "IDEA requires that benchmarks or short-term objectives be part of the annual goal for any student who takes an alternate assessment based on alternate academic achievement standards. Therefore, all students who take the STAAR Alternate 2 must have benchmarks or short-term objectives as part of all measurable annual goals. It does not matter if the goal is academic or functional or if the area is tested on the alternate state assessment. For a student who takes STAAR, the ARD committee may choose to include benchmarks or short-term objectives as part of the annual goals to assist in monitoring the student's progress toward mastery of IEP goals." — pp. 14–15

This is OBL-012 verbatim. Extended example tables on pp. 15–16 demonstrate a 4th-grade math academic goal with 3 benchmarks and a functional transition-time goal with 3 benchmarks.

#### How Progress Will Be Measured (p. 16)

Enumerates progress-measurement methods (anecdotal records, checklists, CBAs, inventories, observations, performance assessments, rubrics, portfolios, running records, short-cycle assessments, student-created products, work samples). The IEP must specify the method per goal.

#### Frequency for Reporting Progress to Parents (p. 17)

> "The IEP must include a description of how progress towards annual goals will be measured and WHEN PROGRESS REPORTS WILL BE PROVIDED to parents. At a minimum, progress reports are provided to parents concurrent with the issuance of report cards. The ARD committee may determine if more frequent progress reporting is necessary." — p. 17

> "The reporting of progress is distinct and different than issuing grades for the courses the student is enrolled in. If a student fails to make the expected progress towards his or her IEP goals, the ARD committee must meet and/or consider REVISING THE STUDENT'S IEP." — p. 17

The "WHEN PROGRESS REPORTS WILL BE PROVIDED" anchor links to 34 CFR §300.320(a)(3); "REVISING THE STUDENT'S IEP" links to 34 CFR §300.324(b)(1)(ii). This feeds OBL-009 already in obligations.md, plus a new obligation around the *trigger* of failure to progress.

### Special Education and Related Services (pp. 17–21)

#### Overview (p. 17)

> "The IEP must include a statement of the special education and related services, as well as the supplementary aids and services, based on peer-reviewed research to the extent practicable, that the school will provide to or on behalf of the student. The IEP must also contain a statement of the program modifications (accommodations and modifications) or supports for school personnel that will be provided to enable the student to advance appropriately toward meeting the annual goals, as well as to be involved in and make progress in the general education curriculum." — p. 17

> "The programs and services to be provided to the student must be individually determined by the ARD committee based on the student's abilities and needs. The programs and services for a student cannot be based on factors such as:
> - Category of the student's disability;
> - Availability of special education programs or related services or personnel;
> - Current availability of space;
> - Administrative convenience; or
> - How the school has configured its special education service delivery system." — p. 17

This is a load-bearing prohibition. Districts cannot base service decisions on category-of-disability shortcuts or convenience. Tag as obligation (OBL-022 below).

#### Special Education (definition, p. 17)

> "Special education means specially designed instruction, at no cost to the parent, to meet the unique needs of the student with a disability, including instruction conducted in the classroom, in the home, in hospitals and institutions, and other settings, as well as physical education. The term specially designed instruction means adapting the content, methodology, or delivery of instruction to address the unique needs of the student and/or ensure the student's access to the general education curriculum." — p. 17

#### Related Services (p. 18)

> "Related services mean transportation and such developmental, corrective, and other supportive services that are required to assist the student in benefiting from special education." — p. 18

The enumerated related services (p. 18):

- Assistive technology
- Audiology services
- Counseling services
- Interpreting services
- Medical services
- Music therapy
- Occupational therapy
- Orientation and mobility (O&M) services (only for students with visual impairments)
- Parent counseling and training
- Physical therapy
- Psychological services
- Recreation
- Rehabilitation counseling services
- School health services
- Social work services in school
- Speech-language therapy *
- Transportation

> "* In Texas, speech-language therapy is an instructional service that can be a stand-alone service as well as a supportive service." — p. 18 (Texas-specific status)

> "Related services do not include a medical device that is surgically implanted, the optimization of that device's functioning (mapping), maintenance of that device, or the replacement of that device." — p. 18, Note

This carve-out matters for data-modeling: implanted-device support obligations are not "related services" in the IEP sense even though they may affect service planning.

> "Special education and related services are based on peer-reviewed research to the extent practicable, which means there is reliable evidence to demonstrate that the program or services are effective in meeting the needs of the student. Peer-reviewed means that the quality of the research meets the established standard of the field. Peer-reviewed research may apply to academic, as well as non-academic areas, such as behavioral interventions." — pp. 18–19

#### Assistive Technology (p. 19)

> "The ARD committee must consider whether the student needs assistive technology devices and services." — p. 19

Definitions (paraphrased here; the guide's wording aligns with 34 CFR §300.5/300.6):

- **Assistive technology service** — any service that directly assists a student with a disability in the selection, acquisition, or use of any assistive technology device.
- **Assistive technology device** — any item, piece of equipment, or product system, whether acquired commercially off the shelf, modified or customized, used to increase, maintain, or improve the functional capabilities of a student with a disability.

> "When a student requires an assistive technology device or service, consideration must be given to the instruction that the student might require to use the assistive technology device as well as any supports and services the student and/or the student's teachers may need related to the use of the device." — p. 19

#### Frequency, Duration, and Location of Services (pp. 19–20)

> "The U.S. Department of Education has previously instructed that: 'the amount of services to be provided must be stated in the IEP so that the level of the agency's commitment of resources will be clear to parents and other IEP team members.' Each IEP must include the frequency, duration, and location of the services to be provided." — p. 19

Per service, the IEP records:

- **Frequency** — how often the service is provided
- **Amount of time** — minutes per session
- **Beginning/ending date** — start and end of the specific service
- **Location of service** — setting (e.g., general education vs. special education)

This is OBL-024 below. The data model already has a service-spec table conceptually; this confirms the four required attributes per service-line. The "Documenting Frequency, Duration, and Location of Related Services" linked resource at the bottom of the section is TEA-published.

#### Supplementary Aids and Services (p. 20)

> "SUPPLEMENATRY AIDS AND SERVICES are aids, services, and other supports provided in regular education classes, other education-related settings, and in extracurricular and nonacademic settings for the teacher and the student to enable the student with disabilities to be educated with nondisabled students to the maximum extent appropriate in the least restrictive environment." — p. 20 (note: "SUPPLEMENATRY" misspelling in the original)

Examples include assistive technology, consultation, curricular/instructional accommodations/modifications, paraprofessional, interpreter, monitoring in regular education, reduced student-to-staff ratio, classroom accommodations, special materials/equipment, staff development.

#### Accommodations and Modifications (p. 20)

> "Accommodations are intended to reduce or even eliminate the effects of student's disability on academic tasks but do not lower learning expectations. The objectives of the course or activity remain the same. Accommodations change how the student learns or demonstrates knowledge. ARD committees should consider whether changes in presentation, response, setting, or timing/scheduling are required for students to access the general curriculum.
>
> - Presentation Accommodations allow students to access instructional materials when visual, physical, or learning difficulties impede decoding and comprehension of text.
> - Response Accommodations allow students to record their work in alternate ways or to solve or organize their work using some material or device.
> - Timing/Scheduling Accommodations adjust time and scheduling requirements for assignments, homework, and assessments. Students may also require increased use of breaks or reminders to stay on task.
> - Setting Accommodations change the location in which instruction is given or the conditions of the setting." — p. 20

> "Modifications change what the student is expected to master. ARD committees should keep in mind that using modifications may have adverse implications, as students accessing below grade-level content may not close achievement gaps. Modifications typically require a student to learn less material or learn material below grade level and/or complete or be tested over easier or less complex problems. The decision to modify is a significant one, however some students will require modifications. Decisions to modify should be data driven and individualized for the student." — p. 20

Pages 20–21 also contain a table of examples showing how the *same* support can be an accommodation or a modification depending on the assignment's learning objective (spell check, text-to-speech, calculator, extra time). The "depends on objective" framing matters: the case-management system cannot statically tag an accommodation; the accommodation classification depends on the underlying objective.

#### Supports for School Personnel (p. 21)

Examples: workshops/trainings on individual student needs, assistance for curriculum modifications, training for AT service/devices.

Resources for this section: ESC 13 Accommodation Central, Inclusion in Texas Network - Inclusion Resources.

### Least Restrictive Environment (LRE) (pp. 21–25)

#### Overview (p. 21)

> "IDEA requires students with disabilities, including students in public or private institutions or other care facilities, are educated with students without disabilities to the maximum extent appropriate. Additionally, schools must ensure that a student with a disability is not removed from the general education environment (including removal to separate schools or special classes) unless the nature or severity of the student's disability is such that he or she cannot be educated in general education classes, even with the use of supplementary aids and services. A student's educational placement is determined at least annually." — p. 21

The "IDEA" anchor links to 34 CFR §300.114.

> "General education should always be the first consideration." — pp. 21–22 (callout sidebar)

> "Placement decisions must be based on the student's IEP. When making the placement decision, the first consideration should be whether the student can be educated in the general education classroom with or without supplementary aids and services. A student can only be placed in a more restrictive environment when the placement committee (typically the ARD committee) concludes that education in a lesser restrictive setting, even with appropriate supports and services, cannot be achieved satisfactorily." — p. 22

**Best Practice Tip (blue rectangle, p. 22):**
> "IEP goals must be developed based on a student's Present Level of Academic Achievement and Functional Performance (PLAAFP). Because well-written goals support the attainment of achievement and functional skills specific to the student's needs, ARD committees should develop annual measurable goals before determination of student placement."

TEA's *sequencing* recommendation: PLAAFP → goals → placement. Tag as recommendation; not legal requirement but enforces the "placement follows IEP" principle.

#### The LRE continuum (p. 22)

The guide presents an explicit stairstep from least to most restrictive:

1. General education with no supplementary aids or services
2. General education with supplementary aids and/or services
3. Resource placement in special education classroom less than 40% of day
4. Self-contained placement in special education more than 40% of day
5. Separate school
6. Residential placement
7. Hospital or home placement

#### Continuum of Alternative Placements (p. 23)

> "IDEA requires that each LEA ensures that a CONTINUUM OF ALTERNATIVE PLACEMENTS is available to meet the needs of students with disabilities. This continuum must include instruction in regular classes, special classes, special schools, home instruction, and instruction in hospitals and institutions. Additionally, each LEA must make provisions for SUPPLEMENTARY SERVICES, such as resource room or itinerant instruction, to be provided in conjunction with regular class placement." — p. 23

"CONTINUUM" → 34 CFR §300.115; "SUPPLEMENTARY SERVICES" → 34 CFR §300.115(b)(2).

#### Texas Instructional Arrangements and Settings (p. 23)

> "In Texas, available INSTRUCTIONAL ARRANGEMENTS AND SETTINGS include: Mainstream; Homebound; Hospital class; Speech therapy; Resource room or services; Self-contained (mild, moderate or severe); Regular campus; Off home campus; Nonpublic day school; Vocational adjustment class/program; Residential care and treatment facility; and State school for persons with intellectual disabilities." — p. 23

"INSTRUCTIONAL ARRANGEMENTS AND SETTINGS" → 19 TAC Chapter 89, Subchapter D §89.63 (instructional-arrangement funding codes).

> "While LEAs do not always have to have all placements available, the placements must be made available when an ARD committee determines it is appropriate to the individual needs of a student. This placement must be specified in the student's IEP. Additionally, the IEP must document the necessary supplementary aids and services the child needs in the setting." — p. 23

> "If the ARD committee determines the student will not participate in the general education classroom and/or curriculum, an explanation as to why that decision was made must be documented in the IEP." — p. 23

**Architecturally significant:** the Texas instructional-arrangement enum is a finite list bound to 19 TAC §89.63 funding codes. The case-management system's placement field must use this enum because PEIMS reporting depends on the funding-arrangement code.

#### Removal from Home Campus (p. 23)

If the ARD committee is considering placement other than home campus, it must consider:

> "The specific supplementary aids and services provided or tried to support the student on the home campus; Why the supplementary aids and services were not educationally beneficial; and Why the supplementary aids and services did not provide access to or progress in the general curriculum." — p. 23

These three considerations should be IEP-documentable; failure to document them is a common monitoring finding.

#### Length of School Day (p. 23)

> "The length of the school day for a student with a disability must be commensurate with that of students without disabilities unless the ARD committee determines that the student needs a modified instructional day. This requirement applies equally to public school students in public or private institutions or other care facilities. The length of day must be specified in the student's IEP." — p. 23

#### Consideration of Harmful Effects (pp. 23–24)

> "Consideration should be given to any potentially HARMFUL EFFECTS on the student or quality of services that he/she needs when placement is determined. Consideration must be given to both of the following criteria:
> - Any potentially harmful effects on the student with disabilities if the student is removed from general education classes; and
> - Any potentially harmful effects on the quality of services provided to the student with disabilities if the student is removed from general education classes." — pp. 23–24

> "Consideration of potentially harmful effects could be documented in a variety of ways, including a checklist, narrative, or other evidence that describes one of the situations above. A statement that 'the ARD committee reviewed potential harmful effects' is NOT sufficient documentation unless the ARD committee has described the specific potential harmful effects that were discussed." — p. 24

"HARMFUL EFFECTS" → 34 CFR §300.116(d).

**Architectural note (tentative):** the case-management system should require narrative-or-checklist on the harmful-effects field, not a single boolean. Empty/boilerplate fail the documentation standard TEA describes.

#### LRE and Early Childhood Special Education (ECSE) (p. 24)

The LRE requirements apply to preschool children with disabilities ages 3–5. For public schools that do not operate programs for nondisabled preschool children, alternative LRE-compliance methods include part-time participation in other preschool programs (e.g., Head Start), private-school placement that integrates children with and without disabilities, and locating classes for preschool children with disabilities in regular elementary schools.

#### Behavior (pp. 24–25)

> "When a student's behavior impedes the student's learning or that of others, the ARD committee must consider the use of positive behavioral interventions and supports, and other strategies, to address the behavior." — p. 24

Enumerated considerations (paraphrased): functional behavior assessment (FBA), behavioral intervention plan (BIP) implementation, social skills training, counseling/social skills training, classroom-environment modification, explicit teaching/reinforcement of replacement behaviors, visual schedules and scheduled reminders, structured break time, behavior contracts, reinforcement strategies, progress monitoring of behavior.

> "If the child's behavior in the general education classroom, even with the provision of appropriate behavioral supports, strategies, or interventions as described above, would significantly impair the learning and/or threaten the safety of others, that placement may not be appropriate for that child. The ARD committee must:
> - Determine whether the student's behavior is so disruptive or threatening that the education of other students is significantly impaired;
> - Consider the use of supplementary aids and services to address both issues (such as the use of a paraprofessional)." — p. 25

This is the threshold the ARD committee uses to justify a more restrictive placement on behavioral grounds. Tag carefully — it parallels but does not equal the discipline-procedure rules in §300.530–536 (manifestation determination, IAES). Behavior-driven placement change inside LRE is distinct from discipline-driven placement change.

#### Resources (p. 25)

- The Legal Framework: Least Restrictive Environment (ESC18)
- Progress in the General Curriculum: Least Restrictive Environment (ESC20)
- The Least Restrictive Environment Q & A (ESC20)
- TEA Student Attendance Accounting Handbook

### Statewide and District Assessments (pp. 25–27)

#### Overview (pp. 25–26)

> "Under federal and/or state law, state assessments must be given to all children to determine whether schools have been successful in teaching children the state academic content standards. In Texas, the academic content standards are known as the Texas Essential Knowledge and Skills (TEKS). Children who receive special education services will take the appropriate state assessments which are based on grade-level content per FEDERAL REGULATIONS." — pp. 25–26

"FEDERAL REGULATIONS" → 34 CFR §300.160.

> "The admission, review, and dismissal (ARD) committee's decisions regarding a student's participation in STAAR must be based on the student's present levels of academic achievement and functional performance (PLAAFP), annual goals, accommodations, and modifications." — p. 26

Grade-level requirements:

- All students tested in grades 3–8
- Grades 9–11 take end-of-course (EOC) assessments
- K–12 English learners take TELPAS or TELPAS Alternate

#### STAAR Alternate 2 (p. 26)

> "For a student who takes STAAR Alternate 2, there must be a corresponding academic standards-based IEP goal for all content areas in which the student is taking the alternate assessment. The goal must link to the student's enrolled grade-level TEKS. For STAAR Alternate 2, each knowledge and skills statement has been summarized into an essence statement that serves as a link to the grade-level TEKS. However, essence statements alone do not contain the four required components of a measurable annual goal and should be crafted by ARD committees to reflect a measurable annual goal." — p. 26

**Architectural note (tentative):** STAAR Alt 2 participation flag triggers: (a) academic-standards-based goal per content area, (b) goal linked to enrolled grade-level TEKS, (c) short-term objectives/benchmarks for every annual goal (per OBL-012), (d) participation-requirements eligibility check. The case-management system should validate (a)–(c) at IEP-save time when (d) is true.

#### Justification for Alternate Assessment (p. 26)

> "The justification for alternate assessment or for not taking an English language proficiency assessment is a statement that supports the necessity and appropriateness of the alternative assessment selected or to document when an English learner (EL) who receives special education services will not participate in an English language proficiency assessment. In this case, the ARD committee must include the following information in the student's IEP:
> - Why the student will not participate in the general assessment;
> - Why the alternate assessment is appropriate; and
> - In the case of an EL student, the ARD committee, in conjunction with the Language Proficiency Assessment Committee (LPAC) must document the decisions and justifications for the decision." — p. 26

Three required fields when alternate assessment is selected. Failure to document any is a monitoring finding.

#### Testing Accommodations (p. 26)

> "Accommodations are the instructional materials or procedures that the ARD committee has determined are necessary to allow the student to participate meaningfully in testing. For a student who requires testing accommodations, the individualized education program (IEP) must include the appropriate accommodations for the specific assessment." — p. 26

> "The ARD committee's decision (and, when appropriate, in conjunction with the LPAC) to use an allowable accommodation during an assessment is to be made on an individual student basis and take into consideration the needs of the student and whether the student routinely receives the accommodation during classroom instruction and testing." — p. 26

> "Documented testing accommodations on state assessments must be consistent with the Texas Education Agency (TEA) accommodation policies. Some accommodations require TEA approval. For those that require approval through the submission of an Accommodation Request Form, the IEP is to document that the accommodations are pending the TEA approval." — pp. 26–27

Two operational rules: (a) classroom accommodation routine-use predicate for testing accommodation; (b) IEP must document "pending TEA approval" status for accommodations requiring TEA-approval.

#### Accelerated Instruction Plan (AIP) / Intensive Program of Instruction (IPI) (p. 27)

> "Any student who fails a state academic assessment must have an AIP/IPI developed and implemented. The AIP/IPI must be designed based on results of state assessment (and cannot be predetermined pending receipt of results). This is a general education requirement – not something specific to students who receive special education services." — p. 27

> "Students in special education, including those who take alternate state academic assessments and those who are not required to pass state assessments to be promoted to the next grade or graduate, are not excluded from the laws requiring accelerated instruction and intensive programs of instruction. Concerning these students, however, the admission, review, and dismissal (ARD) committee is responsible for determining the instructional interventions needed to assist the student in achieving the state academic standards and/or the standards outlined in the student's IEP. For students who receive special education services, the AIP/IPI must be developed by the ARD committee and included in the IEP." — p. 27

**Architecturally significant:** AIP/IPI is a general-ed obligation but for SPED students it lives *inside* the IEP. The case-management system needs an AIP/IPI surface that fires on state-assessment-failure and produces an IEP-attached intervention plan.

#### Resources (p. 27)

- TEA IEP Model Form Guidance Nov 2016
- Parent's Guide to the Admission, Review, and Dismissal Process
- Accelerated Instruction and Intensive Programs of Instruction (TEA)
- The Legal Framework: State and Districtwide Assessments
- TEA Student Success Initiative
- TEA Guidance Related to ARD Committee and LPAC Collaboration
- TEA LPAC Decision-Making Process for the Texas Assessment Program
- TEA Student Assessment Division
- TEA Student Assessment - Accommodations
- Texas Assessment Program Frequently Asked Questions
- TEA Texas Essential Knowledge and Skills (TEKS)

### Opportunities to Participate in Extracurricular and Nonacademic Activities (p. 28)

> "A student with disabilities must be provided an equal opportunity to participate in NONACADEMIC AND EXTRACURRICULAR SERVICES and activities to the fullest extent appropriate to the student's individual needs." — p. 28

"NONACADEMIC AND EXTRACURRICULAR SERVICES" → 34 CFR §300.107.

Examples: athletics, counseling services, health services, recreational activities, special interest groups/clubs sponsored by the school, lunch/recess/field trips/assemblies, transportation.

> "The student's IEP must include a statement of the special education and related services, supplementary aids and services, and program modifications or supports for school personnel that will be provided to enable the student to participate in extracurricular and other nonacademic activities." — p. 28

**Architectural note (tentative):** the IEP needs a dedicated "extracurricular & nonacademic supports" field, separate from the academic-services service-line. Equal-opportunity participation is a discrete obligation, not a derivative of academic-services planning.

### Supplement(s) (pp. 28–35)

Texas IEPs include up to eight supplements, each triggered by a student attribute or service decision. The supplements are: Transition Services, Transfer of Rights at Age of Majority, Visual Impairment, Transportation, ESY, Autism, Residential Placement, TSBVI/TSD Placement, and Behavior Improvement Plan / Behavioral Intervention Plan.

#### Supplement for Transition Services (pp. 28–30)

> "Transition services are a coordinated set of activities for the student with a disability that is designed as a results-oriented process focused on improving academic and functional achievement to facilitate movement from school to post-school activities. These services are based on the individual needs of the student, considering strengths, preferences, and interests. They include instruction, related services, community experiences, the development of employment and other post-school adult living objectives, and, if appropriate, acquisition of daily living skills and the provision of a functional vocational evaluation." — p. 28

The dual-timeline rule (Texas exceeds federal floor):

> "Both the Individuals with Disabilities Education Act (IDEA) and the Texas Education Code (TEC) include provisions relating to transition planning. However, the timelines for beginning transition differ under the two. Although TRANSITION PLANNING may begin earlier, NO LATER THAN WHEN THE STUDENT REACHES AGE 14, ARD committees must consider and, if appropriate address the state transition requirements in the IEP. The ARD committee must annually review these transition components and, if necessary, update the IEP." — p. 29

> "In addition, beginning no later than the first IEP to be in effect when the student reaches age 16, or younger if the ARD committee deems appropriate, the committee must consider and include in the IEP the FEDERAL TRANSITION REQUIRMENTS. The ARD committee must update these components annually. The student must be invited to these ARD meetings. If the student does not attend, the school must ensure that the student's preferences and interests are considered. To the extent appropriate, with the consent of the parents or adult student, the school must invite a representative of any participating agency likely to be responsible for providing or paying for transition services." — p. 29

"NO LATER THAN WHEN THE STUDENT REACHES AGE 14" links to ESC18 Legal Framework Citation ID=6431; "FEDERAL TRANSITION REQUIRMENTS" links to 34 CFR §300.320(b). The Texas age-14 requirement also lives in TEC §29.0111 and is already in OBL-013.

The 11 transition components TEA enumerates (pp. 29–30):

1. Appropriate student involvement in the transition (student MUST be invited if transition is on the agenda)
2. If <18, appropriate parent/family involvement
3. If ≥18, involvement via supported-decision-making agreement (TEC, Texas Estates Code Ch. 1357) or other invitation
4. Appropriate postsecondary education options
5. Functional vocational evaluation (if appropriate)
6. Employment goals and objectives
7. If ≥18, availability of age-appropriate instructional environments (community settings, etc.)
8. Independent living goals and objectives
9. Referral to governmental agency for services or public benefits (Social Security Act waiver waitlist callout)
10. Supplementary aids/services and decision-making supports (supported-decision-making agreement)
11. Beginning no later than age 16 (federal): measurable postsecondary goals based on age-appropriate transition assessments related to training, education, employment, and where appropriate, independent living; transition services (including courses of study) needed to assist the student in reaching their postsecondary goals

> "Courses of study are a multi-year description of coursework from the student's current to anticipated exit year that are designed to help achieve the student's desired post-school goals. The courses of study may be a four- to six-year plan, which may need to be updated as the student progresses." — p. 30

**Architectural note (tentative):** courses of study span 4–6 years and are updated as the student progresses. The case-management system needs persistent multi-year planning surface distinct from the annual IEP — the annual IEP references it, but it persists past goal expiration.

Resources for transition (p. 30):

- Secondary Transition Guidance (TEA)
- The Legal Framework: Transition Services
- TEA State Graduation Requirements
- TEA Graduation Guidance
- Texas Transition (texastransition.org)
- Texas Workforce Commission
- Texas Health and Human Services
- National Technical Assistance Center on Transition (transitionta.org)
- U.S. Department of Education "A Transition Guide To Postsecondary Education and Employment For Students and Youth with Disabilities"

#### Transfer of Rights at Age of Majority (pp. 30–31)

> "The student and the student's parents must be informed no later than ONE YEAR BEFORE the student reaches the age of majority (18), of the TRANSER OF RIGHTS UNDER THE IDEA that will take place when the student turns 18. The ARD committee must include a statement in the IEP that the student has been informed of the rights that will transfer to the student upon reaching the age of majority. The IEP must also include a statement that the student has been provided information and resources regarding guardianship, alternatives to guardianship, including a supported decision-making agreement under TEXAS ESTATES CODE, CHAPTER 1357, and other supports and services that may enable the student to live independently." — pp. 30–31

> "The transfer of rights to the adult student will occur unless the adult student has been determined to be incompetent under state law and a court of law has appointed an individual as the legal guardian for the adult student. When the student turns 18 and rights transfer, the school must notify the adult student and the parent of the transfer of rights." — p. 31

(Note: "TRANSER" misspelling in original.)

"ONE YEAR BEFORE" links to ESC18 Legal Framework Summary FID=146 (89.1049-related — age-of-majority); "TRANSER OF RIGHTS UNDER THE IDEA" links to 34 CFR §300.320(b); "TEXAS ESTATES CODE, CHAPTER 1357" links to https://statutes.capitol.texas.gov/Docs/ES/htm/ES.1357.htm (supported decision-making).

This is a major obligation — see OBL-018 below.

Resources for transfer of rights (p. 31):

- The Legal Framework: Transition Services – Transfer of Rights At Age of Majority
- Notice of Transfer of Rights Model Form (TEA, April 2019)
- Texas Department of State Health Services (dshs.state.tx.us)
- 211 State Services (211texas.org)

#### Supplement for a Student Who Is Blind or Visually Impaired (pp. 31–32)

> "For a student who is blind or visually impaired (VI), the IEP must provide a detailed description of the arrangements made to provide the student with an evaluation of the impact of a student's impairment and instruction in an expanded core curriculum, as required by TEC §30.002(c)(4)." — p. 31

Required evaluation components (the four):

1. Report from a licensed ophthalmologist or optometrist (degree of visual loss and prognosis, if possible)
2. Functional vision evaluation by a certified TVI or COMS (performance tasks in a variety of environments; recommendations on need for clinical low vision evaluation)
3. Learning media assessment (LMA) by a TVI (recommendations on visual/tactual/auditory learning media; need for ongoing evaluation)
4. Orientation and mobility (O&M) evaluation by a COMS in a variety of lighting conditions and settings (home, school, community, unfamiliar environments)

Additional assessments may include clinical low-vision evaluation and ECC performance tools.

Expanded Core Curriculum (ECC) areas (p. 32):

- Assistive Technology
- Career Education
- Compensatory Skills
- Independent Living Skills
- Orientation and Mobility
- Recreation and Leisure
- Self-Determination
- Sensory Efficiency
- Social Interaction Skills
- Career Planning

> "The student's IEP MUST INCLUDE INSTRUCTION IN BRAILLE and the use of braille unless the student's ARD committee determines and documents that braille is not an appropriate literacy medium for the student. The ARD committee must make its determination based on an evaluation of the student's appropriate literacy media and literacy skills and the student's current and future instructional needs. Each person who assists in the development of the IEP must receive information describing the benefits of braille instruction." — p. 32

"MUST INCLUDE INSTRUCTION IN BRAILLE" links to ESC18 Legal Framework Citation ID=5444.

> "The student's IEP must address collaboration between school and home settings, including the possible need for parental training and counseling, as well additional training necessary for school district staff related to the specialized needs of students with visual impairments." — p. 32

Resources for VI supplement: The Legal Framework: Special Factors – Blind or Visually Impaired; TEA Sensory Impairments; Texas Sensory Support Network – Services for the Blind and Visually Impaired; TSBVI; Texas Workforce Commission; Texas Health and Human Services; The Expanded Core Curriculum for Blind and Visually Impaired Children and Youths (TSBVI ECC flyer).

#### Supplement for Transportation (pp. 32–33)

> "If the ARD committee determines that a student will require transportation as a related service in order to attend and participate in academic services, extracurricular programs, and related services, the IEP must describe the way the transportation services will be provided." — p. 32

> "The IDEA defines TRANSPORTATION as follows: Travel to and from school and between schools; Travel in and around school buildings; and Specialized equipment (such as special or adapted buses, lifts, and ramps), if required to provide transportation for a child with a disability." — p. 32

"TRANSPORTATION" → 34 CFR §300.34(c)(16).

> "The IDEA requires that school districts take steps to offer nonacademic and extracurricular activities in a manner that will afford students with disabilities an equal opportunity to participate in those activities. It expressly includes transportation as a nonacademic and extracurricular service and requires that those services be offered in the least restrictive environment (LRE)." — p. 33

Resources: The Legal Framework: Supplementary Aids and Services, Special Education, Related Services; OSERS Questions and Answers on Serving Children with Disabilities Eligible for Transportation (Nov 2009 PDF).

#### Supplement for Extended School Year (ESY) Services (p. 33)

> "EXTENDED SCHOOL YEAR (ESY) services are special education and related services provided beyond the regular school year. If the ARD committee determines that the student needs ESY services, then the IEP must identify which of the goals will be addressed during ESY services. An ARD committee considers ESY services for a student who has exhibited, or who reasonably may be expected to exhibit, severe or substantial regression that cannot be recouped within a reasonable period. Services may be offered during the summer months, before and after regular school hours, and during school vacations. ESY services must be aligned with the student's individualized education program (IEP), provided at no cost to the parent, and must meet the standards of the Texas Education Agency (TEA). ARD committees should consider and discuss critical areas addressed in the current IEP to determine whether ESY services are necessary for the student." — p. 33

"EXTENDED SCHOOL YEAR" → 34 CFR §300.106.

The "severe or substantial regression" standard is the TEA-cited trigger. Texas-specific ESY rules also live in 19 TAC §89.1065 — the guide doesn't explicitly link to that section but its language tracks.

Resources: TEA's ESY webpage; The Legal Framework: Extended School Year Services.

#### Supplement for a Student with Autism (pp. 33–34)

> "There are ELEVEN STRATEGIES that the ARD committee must consider for students with autism. The strategies must be considered, based on peer-reviewed, research-based educational programming practices to the extent practicable and, when needed, addressed in the IEP. The supplement is revised if changes are made in any of the eleven areas." — p. 33

The 11 strategies:

1. Extended educational programming
2. Daily schedules and minimal unstructured time
3. In-home and community-based training
4. Positive behavior support strategies
5. Futures planning
6. Parent/family training
7. Staff-to-student ratio
8. Communication interventions
9. Social skills support and strategies
10. Professional educator and staff support
11. Teaching strategies

> "Consideration of these strategies in no way implies a requirement to implement any particular strategy. It is the responsibility of the ARD committee to determine on an individualized basis which of the strategies, if any, are to be included in a student's IEP." — p. 33

"ELEVEN STRATEGIES" → ESC18 Legal Framework Citation ID=246 (Commissioner's Rule on Autism, 19 TAC §89.1055(e)).

**Architectural note (tentative):** the autism supplement is *consideration-required, inclusion-discretionary* — the system must surface all 11 strategies for ARD-committee consideration even when none are selected. Empty supplement is allowed but the consideration record is not.

Resources: The Legal Framework: Special Factors – Autism; Autism Supplement: Commissioner's Rule Related to Autism Guidance; Texas Statewide Leadership for Autism Training (TSLAT); Texas Autism Circuit (autismcircuit.net); Texas Autism Resource Guide for Effective Teaching (TARGET, txautism.net/target).

#### Supplement for a Student in a Residential Educational Placement (p. 34)

> "When an ARD committee determines that a RESIDENTIAL PLACEMENT is necessary to provide a student with a FAPE, the IEP must describe:
> - The services which the school district is unable to provide and which the facility will provide;
> - The criteria and estimated timelines for the student's return to the school district; and
> - The appropriateness of the facility for the student." — p. 34

"RESIDENTIAL PLACEMENT" links to 19 TAC Subchapter D (ritter.tea.state.tx.us link, which is the legacy host for the rule).

Resources: The Legal Framework: Residential Placements; TEA Special Education in Nonpublic Schools; TEA Nonpublic Placement Notification and Application; Community Resource Coordination Groups (CRCG) of Texas.

#### Supplement for a Student Placed at TSBVI or TSD (p. 34)

> "When the ARD committee determines that the student WILL BE PLACED AT the TSBVI or the TSD, the IEP must describe:
> - The services in the student's IEP that the TSBVI or the TSD can appropriately provide; and
> - The criteria and estimated timelines for the student's return to the resident school district, as applicable." — p. 34

"WILL BE PLACED AT" links to the legacy `ritter.tea.state.tx.us/rules/tac/chapter089/ch089aa.html#89.1085` page (which actually anchors to §89.1085 — reevaluation). The guide's anchor target is *probably* a typo or stale link; the relevant Texas rule for TSBVI/TSD placement is in 19 TAC Subchapter D, not §89.1085. Log as ambiguity.

Resources: The Legal Framework: Residential Placements; TEA Sensory Impairments; TSBVI; TSD; Texas Sensory Support Network.

#### Supplement for Behavior Improvement Plan or Behavioral Intervention Plan (pp. 34–35)

> "A behavioral improvement plan or a behavioral intervention plan (BIP) may be necessary when a student's behavior impedes the student's learning or the learning of others. If the ARD committee determines that a BIP is required, it must be INCLUDED as part of the student's IEP and provided to each teacher who has responsibility for educating the student. The ARD committee must consider the use of positive behavioral interventions and supports and other strategies that address the behavior. When, following a manifestation determination, it is determined that a student's behavior was a manifestation of his or her disability, the ARD committee must either conduct a functional behavioral assessment, if such an assessment had not been conducted before the behavior at issue occurred and implement a BIP. If a BIP was already in place, the ARD committee must review and modify it as necessary to address the behavior." — pp. 34–35

"INCLUDED" links to TEC §29.005 (https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm#29.005).

**Architectural note (tentative):** the BIP must be (a) part of the IEP and (b) distributed to every teacher with educating responsibility. The system needs distribution-tracking for the BIP (who acknowledged receipt, when) — this is a teacher-side workflow distinct from parent-side IEP delivery.

Resources: The Legal Framework: Discipline; TEA Discipline and School Removals; Texas Behavior Support Initiative (TBSI) Modules; U.S. Department of Education: School Climate and Discipline; OSEP Positive Behavioral Interventions and Supports (pbis.org); OSEP Technical Assistance Document Supporting and Responding to Behavior; FBA and BIP Issues and Strategies Course (TSLAT).

### ARD Committee Meeting Documentation (pp. 35–37)

#### Meeting Participants (p. 35)

> "The IEP must include the name, position/title, and signature of each member PARTICIPATING in the meeting." — p. 35

"PARTICIPATING" → ESC18 Legal Framework Citation ID=5868.

#### Indication of Agreement or Disagreement (p. 35)

> "The IEP must indicate whether the student's parents, the adult student, if applicable, and the district representative/administrator AGREED or DISAGREED with the decisions of the ARD committee." — p. 35

"AGREED or DISAGREED" → ESC18 Legal Framework Citation ID=5869.

#### Statement of Disagreement (p. 35)

> "If the IEP was not developed by agreement of all ARD committee members, the IEP MUST INCLUDE a written statement of the basis of the disagreement. Each ARD committee member who disagrees with the IEP is entitled to include his or her statement of disagreement." — p. 35

"MUST INCLUDE" → ESC18 Legal Framework Citation ID=5870.

#### Recess and reconvene when parents disagree (p. 36)

> "There are times when parents may not agree with the recommendations made by the other members of the ARD committee about the student's education. In these situations, parents must be offered an opportunity to recess and reconvene the ARD committee meeting within 10 school days (unless mutually agreed otherwise). During the recess the ARD committee members must:
> - Consider alternatives,
> - Gather additional data,
> - Prepare further documentation, and/or
> - Obtain additional resource persons who may assist the ARD committee in reaching mutual agreement." — p. 36

> "If a recess is implemented, and if the ARD committee still cannot reach mutual agreement, the LEA must implement the IEP that it has determined to be appropriate for the child." — p. 36

This is a major Texas-specific procedural rule (the 10-school-day recess) — see OBL-019 below.

> "Under the law, parents have the right to challenge decisions about their child's eligibility, evaluation, placement, and the services that the school provides to the child. If parents disagree with the school's actions, or refusal to act, they have the right to pursue several dispute resolution options. All options can be reviewed on the TEA Special Education Dispute Resolution Processes webpage, including accessing the Special Education Dispute Resolution Handbook." — p. 36

Resources: U.S. Department of Education – A Guide to the Individualized Education Program; TEA Special Education Dispute Resolution Processes; CADRE – The Center for Appropriate Dispute Resolution in Special Education.

#### ARD Committee Decisions (p. 36)

> "The statement of the individualized education program (IEP) must accurately document the decisions of the ARD committee concerning issues discussed at each meeting. Decisions documented in other sections of the IEP do not have to be restated in the deliberations section." — p. 36

#### Copy of the IEP (p. 36)

> "Schools must PROVIDE PARENTS A COPY of the IEP at no cost. For parents who do not speak English, and their native language is Spanish, the school must provide a written copy or audio recording of the IEP translated into Spanish. For languages other than Spanish, the school is required to make a good faith effort to provide a written copy or audio recording of the IEP translated into the parents' native language." — p. 36

> "A written translation means that all of the text is translated in written form. An audio recording of an ARD committee meeting where an interpreter provided translation of the meeting is acceptable as long as all of the content in the IEP is orally translated and recorded." — p. 36, Note

"PROVIDE PARENTS A COPY" links to 19 TAC §89.1050 (the texreg.sos.state.tx.us URL with `rl=1050`).

**Architecturally significant Texas rule:** Texas distinguishes Spanish (required written or audio translation) from other languages (good-faith effort). The case-management system needs language-aware parent-IEP-delivery workflow plus an "audio recording with interpreter" delivery path that satisfies the obligation. This refines OBL-016 (LEP parent language access) for Texas specifically — see OBL-021 below.

#### IEP Amendment without a Meeting (p. 37)

> "In making changes to an IEP after the annual ARD committee meeting, the parent and the school MAY AGREE not to convene an ARD meeting to make changes, and instead may develop a written document to amend or modify the current IEP. If any changes are made to the IEP in this manner, the school must ensure that the ARD committee, including the parent, is informed of these changes." — p. 37

"MAY AGREE" → 34 CFR §300.324(a)(4).

Amendable without an ARD meeting:

- PLAAFP
- Goals and Objectives/Benchmarks
- State Assessments
- Progress Measurement
- Accommodations
- Transportation

NOT amendable without an ARD meeting:

- Eligibility Determinations
- Changes of Placement
- Manifestation Determination Reviews
- Annual ARD Meeting

This is a critical operational distinction for the system — see OBL-020 below. The amendment surface and the full ARD surface are distinct workflows with distinct procedural requirements.

Resources: The Legal Framework: Amendment Without a Meeting.

### Resources (pp. 38–39)

Comprehensive alphabetized list of all linked resources. Captured fully in *External resources mentioned* section below.

### Closing pages (pp. 40–41)

QR-code-driven grouped link boxes:

- "Texas Special Education Statewide Leadership Networks"
- "Additional Special Education Resources"
- "Special Education Resources for Parents and Families"

The page-rendered boxes are images; visual text is not extractable from the plain-text PDF dump. The hyperlinks under those boxes are captured in the HTML extraction.

Final footer: `twitter.com/TexasEducationAgency` | `tea.texas.gov` | `facebook.com/TexasEducationAgency` | `#IAmTXEd`. The page count footer on the very last page says "31 | P a g e" (the page numbering reset in the original PDF — visual page 41 reads "31").

---

## Obligations extracted

This source contributes obligations OBL-017 through OBL-029, plus refinements/cross-references to existing OBL-009, OBL-010, OBL-011, OBL-012, OBL-013, and OBL-016. Full tuples appended to [obligations.md](../../obligations.md).

| New ID | Title | Forward ref |
| --- | --- | --- |
| OBL-017 | Texas TEC §29.0051 Model IEP Form as statutory IEP-content floor | [obligations.md](../../obligations.md#obl-017) |
| OBL-018 | Transfer-of-rights notice no later than one year before age 18 | [obligations.md](../../obligations.md#obl-018) |
| OBL-019 | 10-school-day ARD recess on parent disagreement | [obligations.md](../../obligations.md#obl-019) |
| OBL-020 | IEP amendment without an ARD meeting — scope and exclusions | [obligations.md](../../obligations.md#obl-020) |
| OBL-021 | Parent copy of IEP — translation rules (Spanish required; other languages good-faith) | [obligations.md](../../obligations.md#obl-021) |
| OBL-022 | Prohibition on basing services on category/availability/convenience/configuration | [obligations.md](../../obligations.md#obl-022) |
| OBL-023 | Frequency/duration/location/start/end documented per service line | [obligations.md](../../obligations.md#obl-023) |
| OBL-024 | Interim IEP revision triggers (lack of progress, new info, anticipated needs, reeval) | [obligations.md](../../obligations.md#obl-024) |
| OBL-025 | Autism supplement — 11 strategies must be considered | [obligations.md](../../obligations.md#obl-025) |
| OBL-026 | VI supplement — four required evaluations + braille presumption | [obligations.md](../../obligations.md#obl-026) |
| OBL-027 | Harmful-effects analysis — specific content required, not boilerplate | [obligations.md](../../obligations.md#obl-027) |
| OBL-028 | BIP — part of IEP and distributed to each responsible teacher | [obligations.md](../../obligations.md#obl-028) |
| OBL-029 | Alternate-assessment justification — three required fields | [obligations.md](../../obligations.md#obl-029) |

Existing obligations this source reinforces or refines:

- **OBL-009** (progress reporting at least as often as report cards) — TEA cites 34 CFR §300.320(a)(3) directly; status verifiable.
- **OBL-010** (ARD committee composition) — TEA enumerates required + conditional members and dual-role constraints; status verifiable.
- **OBL-011** (measurable annual goals — 4 components) — TEA's 4-component rubric is fully articulated here.
- **OBL-012** (short-term objectives for alt-assessment students) — confirmed by TEA at p. 14–15.
- **OBL-013** (postsecondary transition goals at age 14+ Texas / 16 federal) — fully confirmed; both the Texas age-14 (TEC §29.0111) and federal age-16 (34 CFR §300.320(b)) requirements explicitly distinguished.
- **OBL-016** (LEP parent language access) — refined for Texas: Spanish is required, other languages good-faith. See OBL-021.

---

## Definitions surfaced

Verbatim or near-verbatim definitions from the guide; statutory source where the guide cites it.

| Term | Definition | Source the guide cites |
| --- | --- | --- |
| IEP (Individualized Education Program) | "The written document that is completed by an Admission, Review, and Dismissal (ARD) committee for every public school child age 3-21 receiving special education services in Texas." (p. 4) | TEA description, anchored in 34 CFR §300.320 and TEC §29.0051 |
| ARD committee | Texas term for the IEP team; "In federal regulations, the ARD committee is referred to as the IEP team or IEP committee." (p. 5) | 19 TAC §89.1050 |
| FAPE | "Free appropriate public education" — context-defined throughout; 34 CFR §300.1(a) quoted at p. 4 |
| PLAAFP | "A statement (or statements) in a student's IEP that provides information on how the disability affects involvement and progress in the general curriculum…" (p. 9) | 34 CFR §300.320(a)(1); 19 TAC §89.1055 |
| Special education | "Specially designed instruction, at no cost to the parent, to meet the unique needs of the student with a disability, including instruction conducted in the classroom, in the home, in hospitals and institutions, and other settings, as well as physical education." (p. 17) | 34 CFR §300.39 |
| Specially designed instruction | "Adapting the content, methodology, or delivery of instruction to address the unique needs of the student and/or ensure the student's access to the general education curriculum." (p. 17) | 34 CFR §300.39(b)(3) |
| Related services | "Transportation and such developmental, corrective, and other supportive services that are required to assist the student in benefiting from special education." (p. 18) | 34 CFR §300.34 |
| Assistive technology device | "Any item, piece of equipment, or product system, whether acquired commercially off the shelf, modified or customized, used to increase, maintain, or improve the functional capabilities of a student with a disability." (p. 19) | 34 CFR §300.5 |
| Assistive technology service | "Any service that directly assists a student with a disability in the selection, acquisition, or use of any assistive technology device." (p. 19) | 34 CFR §300.6 |
| Supplementary aids and services | "Aids, services, and other supports provided in regular education classes, other education-related settings, and in extracurricular and nonacademic settings for the teacher and the student to enable the student with disabilities to be educated with nondisabled students to the maximum extent appropriate in the least restrictive environment." (p. 20) | 34 CFR §300.42; ESC18 Legal Framework FID=115 |
| Accommodations | "Intended to reduce or even eliminate the effects of student's disability on academic tasks but do not lower learning expectations. The objectives of the course or activity remain the same." (p. 20) | TEA description |
| Modifications | "Change what the student is expected to master… Modifications typically require a student to learn less material or learn material below grade level…" (p. 20) | TEA description |
| LRE (Least Restrictive Environment) | "Students with disabilities … are educated with students without disabilities to the maximum extent appropriate." (p. 21) | 34 CFR §300.114 |
| Continuum of alternative placements | Must include "instruction in regular classes, special classes, special schools, home instruction, and instruction in hospitals and institutions." (p. 23) | 34 CFR §300.115 |
| Instructional arrangements and settings (Texas) | "Mainstream; Homebound; Hospital class; Speech therapy; Resource room or services; Self-contained (mild, moderate or severe); Regular campus; Off home campus; Nonpublic day school; Vocational adjustment class/program; Residential care and treatment facility; and State school for persons with intellectual disabilities." (p. 23) | 19 TAC §89.63 |
| Transition services | "A coordinated set of activities for the student with a disability that is designed as a results-oriented process focused on improving academic and functional achievement to facilitate movement from school to post-school activities. These services are based on the individual needs of the student, considering strengths, preferences, and interests." (p. 28) | 34 CFR §300.43; TEC §29.0111 |
| Courses of study | "A multi-year description of coursework from the student's current to anticipated exit year that are designed to help achieve the student's desired post-school goals. The courses of study may be a four- to six-year plan, which may need to be updated as the student progresses." (p. 30) | 34 CFR §300.320(b)(2) |
| Supported decision-making agreement | Cross-referenced to Texas Estates Code Chapter 1357 (p. 29, p. 31) | Tex. Estates Code §1357 |
| Transportation | "Travel to and from school and between schools; Travel in and around school buildings; and Specialized equipment (such as special or adapted buses, lifts, and ramps), if required to provide transportation for a child with a disability." (p. 32) | 34 CFR §300.34(c)(16) |
| Extended School Year (ESY) services | "Special education and related services provided beyond the regular school year… An ARD committee considers ESY services for a student who has exhibited, or who reasonably may be expected to exhibit, severe or substantial regression that cannot be recouped within a reasonable period." (p. 33) | 34 CFR §300.106; 19 TAC §89.1065 |
| Autism supplement (11 strategies) | Enumerated p. 33 | 19 TAC §89.1055(e); ESC18 Citation ID=246 |
| Behavioral intervention plan (BIP) | TEA description at p. 34; tied to manifestation determination under 34 CFR §300.530 et seq. | TEC §29.005; 34 CFR §300.324(a)(2)(i) |
| Functional vocational evaluation | "A component of a transition program that is included if, after consideration by the ARD committee, deemed appropriate. This evaluation process provides information about job or career interests, aptitudes, and skills." (p. 29) | 34 CFR §300.43(a)(2)(vi) |
| Excusal (of ARD member) | Excusal requires informed parent consent in writing; does NOT apply to parent, student, adult student, or discretionary members (p. 7) | 34 CFR §300.321(e); ESC18 FID=190 |
| AIP/IPI (Accelerated Instruction Plan / Intensive Program of Instruction) | "Any student who fails a state academic assessment must have an AIP/IPI developed and implemented. The AIP/IPI must be designed based on results of state assessment (and cannot be predetermined pending receipt of results)." (p. 27) | TEC §28.0211 (referenced by TEA AIP/IPI guidance, not explicitly named here) |

Terms surfaced but explicitly out of scope:

- **IFSP** (Individual Family Service Plan) — IDEA Part C; pointer to Texas HHSC (p. 4)
- **ECI** (Early Childhood Intervention) — IDEA Part C; pointer to Texas HHSC

Terms the guide uses but does NOT define explicitly:

- LEA, FIE/FIIE, REED, manifestation determination, IEE (Independent Educational Evaluation), procedural safeguards notice — these are referenced but defined elsewhere.

---

## Workflows touched

This source informs the following procedural workflows in the case-management system. Each is hyperlinked to its driving section.

1. **Annual ARD meeting workflow** — composition, draft IEP, notice, agreement capture, recess-and-reconvene, copy delivery, amendment-without-meeting handling. Driven by §IEP Overview, §Goals, §ARD Documentation.
2. **Initial ARD meeting (post-FIE)** — eligibility determination, initial IEP development, evaluator-presence expectation. Driven by §IEP Overview Best-Practice-Tips.
3. **IEP amendment without an ARD meeting** — parent-and-LEA agreement workflow, scope restrictions, informing all committee members of change. Driven by §IEP Amendment p. 37.
4. **Transition planning workflow** (annual, age 14 onward) — student invitation, agency-rep invitation with consent, 11-component review, postsecondary-goal authoring, courses-of-study multi-year persistence. Driven by §Supplement for Transition Services.
5. **Transfer of rights at age of majority** — notice one year before age 18, IEP statements (informed-of-transfer, supported-decision-making information), post-18 notice. Driven by §Transfer of Rights.
6. **ESY decision** — severe/substantial regression analysis, goal-selection for ESY, no-cost-to-parent provision. Driven by §ESY Supplement.
7. **Behavior workflow** — FBA → BIP authoring, BIP-in-IEP inclusion, BIP distribution to responsible teachers, manifestation-determination tie-in. Driven by §LRE §Behavior and §BIP Supplement.
8. **Statewide assessment participation decision** — STAAR vs. STAAR Alt-2 eligibility, justification, accommodation selection, TEA-approval pending status. Driven by §Statewide Assessments.
9. **AIP/IPI generation** — triggered by state-assessment failure; ARD-committee-developed and IEP-attached for SPED students. Driven by §AIP/IPI p. 27.
10. **Visual impairment service planning** — four required evaluations, ECC instruction, braille presumption with override, parent training plan. Driven by §VI Supplement.
11. **Residential placement workflow** — service-gap analysis, return-criteria, appropriateness documentation. Driven by §Residential Placement Supplement.
12. **TSBVI/TSD placement workflow** — same shape as residential, with TSBVI/TSD-specific service mapping.
13. **English-learner participation** — LPAC-ARD coordination, dual-role rules, EL-specific assessment-participation justification. Driven by §IEP Overview ARD composition and §Statewide Assessments.
14. **Progress-reporting cadence** — per-goal measurement method, report-card-aligned progress reports, lack-of-progress trigger to ARD revision. Driven by §Goals p. 17.
15. **Parent IEP-copy delivery** — Spanish-required written/audio translation; other-language good-faith effort; audio-recording-with-interpreter alternative. Driven by §Copy of the IEP p. 36.

Out of scope for this source (but referenced):

- Initial FIE / FIIE timeline (sibling TEA Child Find and Evaluation TA)
- REED process (separate TEA REED FAQ)
- Discipline procedures (Legal Framework: Discipline, 34 CFR §300.530–536)
- Independent Educational Evaluation (IEE) procedures
- Manifestation Determination Review procedures
- Procedural-safeguards-notice cadence

---

## Artifacts referenced

Forms, documents, and records the guide describes or requires. Each item indicates whether the guide *requires* the artifact or merely *recommends* it.

| Artifact | Status | Driving section |
| --- | --- | --- |
| Model IEP Form (TEA) | Optional but content-defining; required IEP content is what's in the form | IEP Overview p. 4 |
| TEA Guidance for the Model IEP Form (companion to Model IEP Form) | Companion document; not a separate artifact | IEP Overview p. 4 |
| ARD meeting notice to parent | Required (5-school-day rule, not in this doc but cross-referenced via Child Find/Eval guide) | Pre-ARD workflow |
| ARD member excusal — written informed consent | Required when a required ARD member is excused | IEP Overview p. 7 |
| ARD member excusal — written input from excused member | Required pre-meeting | IEP Overview p. 7 |
| PLAAFP statement | Required IEP content | PLAAFP pp. 9–11 |
| Measurable annual goals | Required; 4 components | Goals p. 13 |
| Short-term objectives / benchmarks | Required for alternate-assessment students | Goals pp. 14–15 |
| Progress reports | Required; cadence at least as often as report cards | Goals p. 17 |
| Service-line records (frequency, amount of time, beginning/ending date, location) | Required per service | Services pp. 19–20 |
| Statement of supplementary aids and services | Required | Services p. 20 |
| Accommodations list | Required per service/setting where applicable | Services p. 20 |
| Modifications list | Required when modifications are used | Services p. 20 |
| Supports for school personnel | Required when applicable | Services p. 21 |
| LRE statement (justification when removed from general education) | Required when applicable | LRE p. 23 |
| Harmful-effects analysis (narrative or checklist; not boilerplate) | Required when placement is more restrictive than general education | LRE p. 24 |
| Length-of-day statement (when modified) | Required when modified | LRE p. 23 |
| Statewide assessment participation decision | Required | Assessments pp. 25–27 |
| Alternate-assessment justification (3 fields) | Required when alternate is selected | Assessments p. 26 |
| Testing accommodations list (with "pending TEA approval" flag when applicable) | Required | Assessments p. 26 |
| Accommodation Request Form (some accommodations) | Required for accommodations that require TEA approval | Assessments p. 27 |
| AIP/IPI plan (SPED students who fail a state assessment) | Required; ARD-developed and IEP-attached | Assessments p. 27 |
| Extracurricular/nonacademic participation statement | Required | p. 28 |
| Transition supplement (state — by age 14) | Required (Texas) | Transition pp. 28–30 |
| Transition supplement (federal — by IEP in effect at age 16) | Required | Transition p. 29 |
| Postsecondary goals (training/education, employment, where appropriate independent living) | Required at age-16+ IEP | Transition p. 30 |
| Courses of study (4–6 year plan) | Required at age-16+ IEP | Transition p. 30 |
| Functional vocational evaluation | If determined appropriate | Transition p. 29 |
| Statement of right-transfer at age of majority | Required no later than 1 year before age 18 | Transfer of Rights pp. 30–31 |
| Notice of Transfer of Rights (TEA Model Form, April 2019) | TEA-provided form; use recommended | Transfer of Rights p. 31 |
| Statement that student informed of guardianship/alternatives/supported-decision-making | Required no later than 1 year before age 18 | Transfer of Rights pp. 30–31 |
| Visual impairment evaluations (4 components) | Required when applicable | VI Supplement p. 31 |
| Learning media assessment (LMA) | Required when VI applies | VI Supplement p. 31 |
| O&M evaluation | Required when VI applies | VI Supplement p. 31 |
| ECC instruction plan | Required when VI applies | VI Supplement p. 32 |
| Braille determination (or documented exception) | Required for VI students | VI Supplement p. 32 |
| Transportation service description | Required when transportation is a related service | Transportation Supplement pp. 32–33 |
| ESY services plan with goals | Required when ESY is determined necessary | ESY Supplement p. 33 |
| Autism supplement (11-strategy consideration) | Required for autism eligibility | Autism Supplement pp. 33–34 |
| Residential placement supplement (services / return criteria / appropriateness) | Required when residential | Residential Supplement p. 34 |
| TSBVI/TSD placement supplement | Required when TSBVI/TSD | TSBVI/TSD Supplement p. 34 |
| BIP (when ARD determines required, or post-manifestation) | Required when triggered | BIP Supplement p. 34 |
| FBA (when behavior was a manifestation and no prior FBA) | Required when triggered | BIP Supplement pp. 34–35 |
| Participant signatures | Required (name, position/title, signature) | ARD Documentation p. 35 |
| Agreement/Disagreement indication | Required | ARD Documentation p. 35 |
| Statement of disagreement | Required when not all members agree | ARD Documentation p. 35 |
| Recess and reconvene record | Required when recess is exercised | ARD Documentation p. 36 |
| ARD-committee-decisions deliberations section | Required | ARD Documentation p. 36 |
| Parent IEP copy (English) | Required at no cost | ARD Documentation p. 36 |
| Parent IEP copy translated to Spanish (written or audio) | Required if parent's native language is Spanish | ARD Documentation p. 36 |
| Parent IEP copy translated to native language (other than Spanish; good-faith effort) | Required when parent's native language is not English/Spanish | ARD Documentation p. 36 |
| IEP amendment (without an ARD meeting) | Permitted by parent/LEA agreement; scope-restricted | Amendment p. 37 |

---

## External resources mentioned

EXHAUSTIVE list of every external hyperlink in the source, grouped by destination domain. Each entry: visible link text → URL; section where it appears; resource kind; one-line categorization.

### Federal — sites.ed.gov (IDEA.gov regulation index + OSEP guidance)

- **34 CFR §300.1(a)** → https://sites.ed.gov/idea/regs/b/a/300.1/a · IEP Overview p. 4 · *federal regulation deep-link* · IDEA Part B purpose statement.
- **Individuals with Disabilities Education Act (IDEA)** → https://sites.ed.gov/idea/ · IEP Overview p. 4 + Resources · *federal statute/regulation portal* · IDEA.gov landing page.
- **34 CFR §300.30 (parent definition)** → https://sites.ed.gov/idea/regs/b/a/300.30 · IEP Overview p. 5 · *federal regulation deep-link* · "Parent" defined.
- **34 CFR §300.324(b)(1)(ii) (revise IEP)** → https://sites.ed.gov/idea/regs/b/d/300.324/b/1/ii · IEP Overview p. 5 + Goals p. 17 · *federal regulation deep-link* · IEP revision triggers.
- **34 CFR §300.324(a) (must consider)** → https://sites.ed.gov/idea/regs/b/d/300.324/a · PLAAFP p. 10 · *federal regulation deep-link* · IEP-team development considerations.
- **34 CFR §300.320(a)(3) (progress reports)** → https://sites.ed.gov/idea/regs/b/d/300.320/a/3 · Goals p. 17 · *federal regulation deep-link* · When progress reports must be provided.
- **34 CFR §300.114 (LRE)** → https://sites.ed.gov/idea/regs/b/b/300.114 · LRE p. 21 · *federal regulation deep-link* · LRE requirement.
- **34 CFR §300.115 (continuum of alternative placements)** → https://sites.ed.gov/idea/regs/b/b/300.115 · LRE p. 23 · *federal regulation deep-link* · Continuum.
- **34 CFR §300.115(b)(2) (supplementary services)** → https://sites.ed.gov/idea/regs/b/b/300.115/b/2 · LRE p. 23 · *federal regulation deep-link* · Supplementary services in conjunction with regular class placement.
- **34 CFR §300.116(d) (harmful effects)** → https://sites.ed.gov/idea/regs/b/b/300.116/d · LRE p. 23 · *federal regulation deep-link* · Harmful effects analysis.
- **34 CFR §300.160 (assessment participation)** → https://sites.ed.gov/idea/regs/b/b/300.160 · Assessments p. 26 · *federal regulation deep-link* · Children with disabilities in assessments.
- **34 CFR §300.106 (ESY)** → https://sites.ed.gov/idea/regs/b/b/300.106 · ESY Supplement p. 33 · *federal regulation deep-link* · ESY requirement.
- **34 CFR §300.107 (nonacademic services)** → https://sites.ed.gov/idea/regs/b/b/300.107 · Extracurricular p. 28 · *federal regulation deep-link* · Nonacademic/extracurricular.
- **34 CFR §300.34(c)(16) (transportation)** → https://sites.ed.gov/idea/regs/b/a/300.34/c/16 · Transportation Supplement p. 32 · *federal regulation deep-link* · Transportation as related service.
- **34 CFR §300.324(a)(4) (amendment without meeting)** → https://sites.ed.gov/idea/regs/b/d/300.324/a/4 · Amendment p. 37 · *federal regulation deep-link* · Parent/LEA agreement to amend without meeting.
- **34 CFR §300.320(b) (federal transition requirements)** → https://sites.ed.gov/idea/regs/b/d/300.320/b · Transition p. 29 + Transfer of Rights pp. 30–31 · *federal regulation deep-link* · Federal transition + age-of-majority transfer.
- **Questions and Answers on IEPs, Evaluations, and Reevaluations (2010 OSEP PDF)** → https://sites.ed.gov/idea/files/policy_speced_guid_idea_iep-qa-2010.pdf · IEP Overview p. 5 + Resources · *federal sub-regulatory guidance (OSEP)* · 2010 Q&A on IEPs/reevaluations.
- **OSERS Questions and Answers on Serving Children with Disabilities Eligible for Transportation (2009 PDF)** → https://sites.ed.gov/idea/files/OMB_08-0101_Transportation-11-4-09_FINAL.pdf · Transportation Supplement p. 33 + Resources · *federal sub-regulatory guidance (OSERS)* · Transportation Q&A.

### Federal — ed.gov (USED main domain)

- **U.S. Department of Education** → https://www.ed.gov/ · Resources p. 39 · *federal agency portal* · Main USED page.
- **A Guide to the Individualized Education Program** → https://www2.ed.gov/parents/needs/speced/iepguide/index.html · ARD Documentation p. 36 + Resources · *federal parent-facing guidance* · USED IEP guide (older, broad).
- **A Transition Guide To Postsecondary Education and Employment For Students and Youth with Disabilities (OSERS, May 2017)** → https://www2.ed.gov/about/offices/list/osers/transition/products/postsecondary-transition-guide-may-2017.pdf · Transition p. 30 + Resources · *federal sub-regulatory guidance (OSERS)* · Postsecondary transition guide.
- **Dear Colleague Letter: IEP Alignment with State Standards (2015-11-17)** → https://www2.ed.gov/policy/speced/guid/idea/memosdcltrs/guidance-on-fape-11-17-2015.pdf · PLAAFP p. 11 + Resources · *federal sub-regulatory guidance (OSEP)* · DCL on IEP/standards alignment.
- **School Climate and Discipline (USED guidance)** → https://www2.ed.gov/policy/gen/guid/school-discipline/index.html · BIP Supplement p. 35 + Resources · *federal sub-regulatory guidance* · USED discipline guidance.
- **Preschool LRE Dear Colleague Letter (Feb 2012)** → https://www2.ed.gov/policy/speced/guid/idea/memosdcltrs/preschoollre22912.pdf · LRE/ECSE p. 24 · *federal sub-regulatory guidance (OSEP)* · Preschool LRE.

### Federal — pbis.org

- **OSEP Positive Behavioral Interventions and Supports** → https://www.pbis.org/ · BIP Supplement p. 35 + Resources · *federal OSEP TA center* · PBIS national TA center.

### Texas statute — statutes.capitol.texas.gov

- **TEC §29.0051 (Model IEP Form)** → https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm#29.0051 · IEP Overview p. 4 · *state statute deep-link* · TEA must develop optional model IEP form.
- **TEC §29.005 (IEP requirements; BIP-inclusion anchor)** → https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm#29.005 · BIP Supplement p. 34 · *state statute deep-link* · IEP team and content statute.
- **TEC §30.002 (VI supplement statute)** → https://statutes.capitol.texas.gov/SOTWDocs/ED/htm/ED.30.htm · VI Supplement p. 31 · *state statute deep-link* · Education for the visually impaired.
- **Texas Estates Code Chapter 1357 (supported decision-making agreement)** → https://statutes.capitol.texas.gov/Docs/ES/htm/ES.1357.htm · Transition p. 29 + Transfer of Rights p. 30 · *state statute deep-link* · Supported decision-making.

### Texas administrative code — texreg.sos.state.tx.us

- **19 TAC §89.1050 (provide parents copy of IEP)** → https://texreg.sos.state.tx.us/public/readtac$ext.TacPage?sl=R&app=9&p_dir&p_rloc&p_tloc&p_ploc&pg=1&p_tac&ti=19&pt=2&ch=89&rl=1050 · ARD Documentation p. 36 · *state regulation deep-link* · ARD committee procedures including parent-copy rule.

### Texas administrative code — ritter.tea.state.tx.us (LEGACY HOST — may be outdated)

- **19 TAC §89.1085 (anchor used for TSBVI/TSD placement)** → http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089aa.html#89.1085 · TSBVI/TSD Supplement p. 34 · *state regulation deep-link (legacy/possibly mis-anchored)* · §89.1085 is reevaluation rule, not placement — see Ambiguities.
- **19 TAC Subchapter D (instructional arrangements, residential)** → http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089d.html · LRE p. 23 + Residential Supplement p. 34 · *state regulation deep-link (legacy)* · Funding-arrangement subchapter.
- **19 TAC §89.63 (instructional arrangements/settings)** → http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089d.html#89.63 · LRE p. 23 · *state regulation deep-link (legacy)* · Instructional-arrangement codes.

### TEA — tea.texas.gov (and legacy ritter.tea.state.tx.us)

- **Texas Education Agency** → https://tea.texas.gov/ · Welcome Letter p. 3 + Resources · *state agency portal* · TEA main.
- **TEA (legacy short form)** → http://www.tea.texas.gov/ · Welcome Letter p. 3 · *legacy redirect*.
- **TEA — sped@tea.texas.gov** → mailto:sped@tea.texas.gov · Welcome Letter p. 3 · *contact* · TEA Special Education Division email.
- **TEA Model IEP Form** → https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/iep-model-form · IEP Overview p. 4 + Resources · *TEA guidance* · Model IEP Form.
- **TEA IEP Model Form Guidance Nov 2016** → https://fw.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1511 · Assessments p. 27 + Resources · *TEA guidance via ESC18* · 2016 Model IEP Form companion.
- **TEA Bilingual and English as a Second Language Education Programs** → https://tea.texas.gov/academics/special-student-populations/bilingual-esl-education · IEP Overview p. 5 + Resources · *TEA program portal* · Bilingual/ESL.
- **TEA Career and Technical Education** → https://tea.texas.gov/academics/college-career-and-military-prep/career-and-technical-education · IEP Overview p. 6 + Resources · *TEA program portal*.
- **TEA CTE (short URL)** → https://tea.texas.gov/cte/ · same as above (legacy short form).
- **TEA Guidance for Inviting Agency Representatives to ARD Committee Meeting** → http://www.tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/State_Guidance/Guidance_for_Inviting_Agency_Representatives_to_Admission%2C_Review%2C_and_Dismissal_Committee_Meeting · IEP Overview p. 8 + Resources · *TEA guidance* · Agency-rep invitation rules.
- **TEA English Learner FAQ - LPAC (Nov 2019 PDF)** → https://tea.texas.gov/sites/default/files/English%20Learner%20-%20LPAC%20FAQ%2011-08-2019.pdf · IEP Overview p. 8 + Resources · *TEA FAQ* · LPAC participation.
- **TEA LPAC Decision-Making Process for the Texas Assessment Program** → https://tea.texas.gov/student-assessment/testing/student-assessment-overview/accommodation-resources/language-proficiency-assessment-committee-resources · Assessments p. 27 + Resources · *TEA assessment policy*.
- **TEA LPAC Decision-Making Process (legacy URL)** → https://tea.texas.gov/student.assessment/ell/lpac/ · Resources · *TEA legacy redirect*.
- **TEA Guidance Related to ARD Committee and LPAC Collaboration** → https://tea.texas.gov/index2.aspx?id=2147496923 · Assessments p. 27 · *TEA guidance* · ARD/LPAC collaboration.
- **TEA Texas Essential Knowledge and Skills (TEKS)** → https://tea.texas.gov/academics/curriculum-standards/teks/texas-essential-knowledge-and-skills · PLAAFP p. 9 + Resources · *TEA curriculum standard*.
- **TEA TEKS (legacy URLs)** → https://tea.texas.gov/index2.aspx?id=6148 and http://tea.texas.gov/index2.aspx?id=6148 · same as above.
- **TEA Texas Prekindergarten Guidelines + Infant/Toddler/Three-Year-Old Early Learning Guidelines** → https://tea.texas.gov/academics/early-childhood-education/texas-prekindergarten-guidelines · PLAAFP p. 9, Goals p. 14 + Resources · *TEA standards* · Pre-K and infant/toddler standards.
- **TEA PKG (legacy short URL)** → https://tea.texas.gov/pkg.aspx · same.
- **TEA Early Childhood Education Division** → https://tea.texas.gov/earlychildhoodeducation.aspx · LRE/ECSE p. 24 · *TEA division portal*.
- **TEA Early Childhood Education FAQs** → https://tea.texas.gov/Academics/Early_Childhood_Education/Early_Childhood_Education_FAQs/ · LRE/ECSE p. 24 · *TEA FAQ*.
- **TEA Assistive Technology** → https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/sensory-impairments/assistive-technology · AT p. 19 + Resources · *TEA AT portal*.
- **TEA Sensory Impairments** → https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/sensory-impairments · VI Supplement p. 32 + TSBVI/TSD Supplement p. 34 + Resources · *TEA program portal*.
- **TEA Sensory Impairments (legacy URL)** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Sensory_Impairments/Sensory_Impairments/ · same as above.
- **TEA Related Services for Students with Disabilities - Questions and Answers (PDF)** → https://tea.texas.gov/sites/default/files/RelatedServicesQADocument.pdf · Resources · *TEA Q&A* · Related-services Q&A.
- **TEA Related Services (legacy WorkArea URL)** → https://tea.texas.gov/WorkArea/linkit.aspx?LinkIdentifier=id&amp;ItemID=2147496877&amp;libID=2147496874 · Services p. 18 · *TEA legacy redirect*.
- **TEA Documenting Frequency, Duration, and Location of Related Services** → https://tea.texas.gov/WorkArea/linkit.aspx?LinkIdentifier=id&ItemID=2147496878&libID=2147496875 · Services p. 19 + Resources · *TEA guidance document*.
- **TEA Discipline and School Removals** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/State_Guidance/Discipline_and_School_Removals/ · BIP Supplement p. 35 + Resources · *TEA program portal*.
- **TEA Special Education Dispute Resolution Processes** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education/Dispute_Resolution · ARD Documentation p. 36 + Resources · *TEA program portal*.
- **TEA Special Education Dispute Resolution Handbook (March 2017 PDF)** → https://tea.texas.gov/sites/default/files/SE%20Dispute%20Resolution%20Handbook%20March%202017.pdf · ARD Documentation p. 36 + Resources · *TEA handbook*.
- **TEA Extended School Year Services for Students with Disabilities** → https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/extended-school-year-services-for-students-with-disabilities · ESY Supplement p. 33 + Resources · *TEA ESY portal*.
- **TEA ESY (legacy URL)** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Extended_School_Year_Services_for_Students_with_Disabilities/ · same.
- **TEA Special Education in Nonpublic Schools: Approved Process for Private Facilities** → https://tea.texas.gov/student-assessment/monitoring-and-interventions/program-monitoring-and-interventions/nonpublic-school-monitoring-and-guidance-resources-for-special-education · Residential Supplement p. 34 + Resources · *TEA monitoring policy*.
- **TEA Nonpublic Placement Notification and Application** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Nonpublic_Placement_Notification_and_Application · Residential Supplement p. 34 + Resources · *TEA form/process*.
- **TEA Notice of Transfer of Rights Model Form (April 2019 PDF)** → https://tea.texas.gov/sites/default/files/Model%20Form%20Notice%20of%20Transfer%20of%20Rights%20and%20Resources_April%202019.pdf · Transfer of Rights p. 31 + Resources · *TEA model form*.
- **TEA Student Assessment Division** → https://tea.texas.gov/student-assessment/testing/student-assessment-overview · Assessments p. 26 + Resources · *TEA division portal*.
- **TEA Student Assessment (legacy URL)** → https://tea.texas.gov/student.assessment/ · same.
- **TEA Student Assessment - Accommodations** → https://tea.texas.gov/student-assessment/testing/student-assessment-overview/accommodation-resources · Assessments p. 26 + Resources · *TEA assessment portal*.
- **TEA Accommodations (legacy short URL)** → https://tea.texas.gov/accommodations/ · same.
- **TEA STAAR Alternate 2 Resources** → https://tea.texas.gov/student-assessment/testing/staar-alternate/staar-alternate-2-resources · Resources · *TEA STAAR Alt-2 portal*.
- **STAAR Alternate 2 (legacy URL)** → https://tea.texas.gov/student.assessment/special-ed/staaralt/ · same.
- **TEA STAAR Alternate 2 Participation Requirements (2018 PDF)** → https://tea.texas.gov/sites/default/files/2018_STAAR-Alt2_Part_Req_FORWEB.pdf · Assessments p. 26 + Resources · *TEA participation rules*.
- **TEA Student Success Initiative** → https://tea.texas.gov/student-assessment/testing/student-assessment-overview/student-success-initiative · Resources · *TEA initiative portal*.
- **TEA Student Success Initiative (alt URL)** → https://tea.texas.gov/student-testing-and-accountability/testing/student-assessment-overview/student-success-initiative-2 · same.
- **TEA TELPAS Resources** → https://tea.texas.gov/student-assessment/testing/telpas/telpas-resources · Assessments p. 26 + Resources · *TEA assessment portal*.
- **TEA Texas Assessment Program Frequently Asked Questions (PDF)** → https://tea.texas.gov/sites/default/files/Texas%20Assessment%20Program%20FAQs%2004.04.18.pdf · Resources · *TEA FAQ*.
- **TEA Student Attendance Accounting Handbook** → https://tea.texas.gov/finance-and-grants/financial-compliance/student-attendance-accounting-handbook · LRE p. 25 + Resources · *TEA finance/PEIMS handbook*.
- **TEA Student Attendance Accounting Handbook (legacy URL)** → https://tea.texas.gov/Finance_and_Grants/Financial_Compliance/Student__Attendance_Accounting_Handbook · same.
- **TEA Graduation Guidance** → https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/State_Guidance/Graduation_Guidance/ · Transition p. 30 + Resources · *TEA guidance*.
- **TEA State Graduation Requirements** → https://tea.texas.gov/academics/graduation-information/state-graduation-requirements · Transition p. 30 + Resources · *TEA standards*.
- **TEA Graduation (legacy short URL)** → https://tea.texas.gov/graduation.aspx · same.
- **TEA Secondary Transition Guidance** → https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/state-guidance/secondary-transition-guidance · Transition p. 30 + Resources · *TEA transition guidance*.
- **TEA Secondary Transition Guidance (legacy URL)** → https://tea.texas.gov/interiorpage.aspx?id=2147496883 · same.
- **TEA State Guidance for Special Student Populations** → https://tea.texas.gov/academics/special-student-populations · Resources · *TEA program portal*.
- **TEA Technical Assistance: Child Find and Evaluation (June 2020 PDF)** → https://tea.texas.gov/sites/default/files/Technical%20Assistance%20-%20Child%20Find%20and%20Evaluation%20-%20June%202020%20Revised%28v5%29.pdf · IEP Overview p. 8 + Resources · *TEA TA companion document* · The sibling TA guide that covers FIE/REED.
- **Accelerated Instruction and Intensive Programs of Instruction (PDF, via SafeLinks wrapper)** → https://nam10.safelinks.protection.outlook.com/...tea.texas.gov%2Fsites%2Fdefault%2Ffiles%2FAcceleratedInstructionandInterventionProgramsofInstruction.pdf · Assessments p. 27 + Resources · *TEA AIP/IPI guidance* · The wrapper is a Microsoft SafeLinks redirect; the underlying URL is `https://tea.texas.gov/sites/default/files/AcceleratedInstructionandInterventionProgramsofInstruction.pdf`.
- **TEA Accelerated Instruction (legacy WorkArea URL)** → https://tea.texas.gov/WorkArea/linkit.aspx?LinkIdentifier=id&amp;ItemID=25769809755&amp;libID=25769809768 · same.

### TEA — Child Find / Evaluation / ARD Supports Network

- **Child Find, Evaluation, and ARD Supports Network** → https://childfindtx.tea.texas.gov/ · Resources · *TEA-funded TA network portal*.
- **Child Find, Evaluation and ARD Supports Network ARD 101 recorded webinar** → https://childfindtx.tea.texas.gov/webinars.html · IEP Overview p. 8 + Resources · *training (recorded webinar)*.

### TEA — TXCAN (Texas Complex Access Network)

- **Texas Complex Access Network (TXCAN)** → https://txcan.tea.texas.gov/ · Resources · *TEA-funded TA network portal* · Significant cognitive disability network.
- **TXCAN PLAAFP Resources** → https://txcan.tea.texas.gov/monthly-instructional-guides/september-checklist#writing-a-good-plaafp · PLAAFP p. 11 + Resources · *TA materials* · September instructional-guide PLAAFP section.
- **TXCAN IEP Quality and Rigor Rubric (April 2020 PDF)** → https://txcan.tea.texas.gov/sites/txcan.tea.texas.gov/files/2020-04/TXCAN_TOT_IEP_Rubric_FINAL-s.pdf · Goals p. 16 + Resources · *TA rubric* · IEP quality/rigor rubric.

### ESC18 — The Legal Framework (175+ deep-links; the regulation-by-regulation index TEA relies on)

- **The Legal Framework (landing)** → http://fw.esc18.net/Display/Webforms/ESC18-FW-Landingpage.aspx · Resources · *ESC framework portal* · Master entry point.
- **The Legal Framework Glossary** → http://framework.esc18.net/display/Webforms/ESC-FW-Glossary.aspx?DT=G&LID=en · Welcome Letter p. 3 · *ESC framework glossary*.
- **Legal Framework Glossary (O&M term anchor)** → http://framework.esc18.net/display/Webforms/ESC-FW-Glossary.aspx?DT=G&amp;amp%3Bamp%3BLID=en&amp;amp%3Bamp%3BO&O · Services p. 18 · *glossary deep-link* · Orientation and Mobility.
- **Legal Framework: ARD Committee Membership (FID=109)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=109&DT=G&LID=en · IEP Overview p. 8 + Resources · *ESC framework summary*.
- **Legal Framework: ARD Committee Membership (alt URL FID=109)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=109 · same.
- **Legal Framework: ARD Glossaries (FID=117)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Glossaries.aspx?FID=117&amp;amp%3Bamp%3BDT=G&amp;amp%3Bamp%3BLID=en · IEP Overview p. 5 · *glossary*.
- **Legal Framework: Transition Services (FID=117)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=117&amp;amp%3BDT=G&amp;amp%3BLID=en · Transition p. 30 + Resources · *ESC framework summary*.
- **Legal Framework: Transition Services – Transfer of Rights at Age of Majority (FID=146 age_of_majority)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=146&amp;amp%3BSearchTerm=age%2Bof%2Bmajority · Transfer of Rights p. 31 + Resources · *ESC framework summary*.
- **Legal Framework: Transition (FID=146, SearchTerm=89.1049 — age-of-majority anchor)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=146&SearchTerm=89.1049 · Transfer of Rights p. 30 · *ESC framework summary*.
- **Legal Framework: Least Restrictive Environment (FID=120)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=120&amp;amp%3Bamp%3BDT=G&amp;amp%3Bamp%3BLID=en · LRE p. 25 + Resources · *ESC framework summary*.
- **Legal Framework: Extended School Year Services (FID=130)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=130&SearchTerm=ESY · ESY Supplement p. 33 + Resources · *ESC framework summary*.
- **Legal Framework: Supplementary Aids and Services, Special Education, Related Services (FID=115)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=115 · Transportation Supplement p. 33 + Resources · *ESC framework summary*.
- **Legal Framework: Supplementary Aids and Services (FID=115 alt)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=115&amp;DT=G&amp;LID=en · Services p. 20 · *ESC framework summary*.
- **Legal Framework: State and Districtwide Assessments (FID=116)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=116 · Assessments p. 27 + Resources · *ESC framework summary*.
- **Legal Framework: Special Factors – Blind or Visually Impaired (FID=119)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=119 · VI Supplement p. 32 + Resources · *ESC framework summary*.
- **Legal Framework: Special Factors – Autism (FID=119 alt 1427)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=119&amp;amp%3B1427 · Autism Supplement p. 34 + Resources · *ESC framework summary*.
- **Legal Framework: Residential Placements (FID=147)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=147 · Residential Supplement p. 34 + Resources · *ESC framework summary*.
- **Legal Framework: Informed Consent (FID=190)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Summary.aspx?FID=190 · IEP Overview p. 7 · *ESC framework summary*.
- **Legal Framework: Discipline (Category #48)** → http://fw.esc18.net/Display/Webforms/ESC18-FW-Category.aspx#48 · BIP Supplement p. 35 + Resources · *ESC framework category index*.
- **Legal Framework: Amendment Without a Meeting (FID=132)** → http://fw.esc18.net/Display/Webforms/ESC18-FW-Summary.aspx?FID=132 · Amendment p. 37 + Resources · *ESC framework summary*.
- **Legal Framework Citation ID=231 (MUST … 11 strategies vicinity)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=231 · *ESC framework citation*.
- **Legal Framework Citation ID=246 (autism eleven strategies)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=246 · Autism Supplement p. 33 · *ESC framework citation*.
- **Legal Framework Citation ID=482 (must)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=482 · IEP Overview p. 4 · *ESC framework citation*.
- **Legal Framework Citation ID=3963 (must, regular ed teacher)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=3963 · IEP Overview p. 5 · *ESC framework citation*.
- **Legal Framework Citation ID=5258 (state law / model IEP)** → https://fw.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5258 · IEP Overview p. 4 · *ESC framework citation*.
- **Legal Framework Citation ID=5444 (must include instruction in braille)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5444 · VI Supplement p. 32 · *ESC framework citation*.
- **Legal Framework Citation ID=5495 (transition planning)** → http://framework.esc18.net/display/webforms/ESC18-FW-Citation.aspx?ID=5495 · Transition p. 29 · *ESC framework citation*.
- **Legal Framework Citation ID=5735 (CTE representative)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5735 · IEP Overview p. 6 · *ESC framework citation*.
- **Legal Framework Citation ID=5868 (participating)** → https://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5868 · ARD Documentation p. 35 · *ESC framework citation*.
- **Legal Framework Citation ID=5869 (agreed or disagreed)** → https://fw.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5869 · ARD Documentation p. 35 · *ESC framework citation*.
- **Legal Framework Citation ID=5870 (must include statement of disagreement)** → http://fw.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=5870 · ARD Documentation p. 35 · *ESC framework citation*.
- **Legal Framework Citation ID=6055 (must be)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=6055 · IEP Overview p. 6 · *ESC framework citation*.
- **Legal Framework Citation ID=6431 (no later than when student reaches age 14)** → http://framework.esc18.net/display/Webforms/ESC18-FW-Citation.aspx?ID=6431 · Transition p. 29 · *ESC framework citation* · TEC §29.0111 anchor.
- **Legal Framework Summary FID=132** → http://fw.esc18.net/Display/Webforms/ESC18-FW-Summary.aspx?FID=132 · Amendment p. 37 · already listed above.
- **Legal Framework: Model IEP Form (Document 1187)** → http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1187 · IEP Overview p. 4 · *ESC framework document*.
- **Legal Framework: Guidance for Model IEP Form (Document 1511)** → http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1511 · IEP Overview p. 4 · *ESC framework document*.

### ESC20 (Region 20)

- **Progress in the General Curriculum: Administrators Featured Resources (IEPs)** → https://projects.esc20.net/page/pgc.Administrators · IEP Overview p. 8 + Resources · *ESC region resource*.
- **Progress in the General Curriculum: Least Restrictive Environment** → https://projects.esc20.net/page/pgc.LRE · LRE p. 25 + Resources · *ESC region resource*.
- **Individual Education Plan (IEP) Annual Goal Development – Q&A (2017 PDF, version A)** → https://projects.esc20.net/upload/page/0194/docs/IEP_Q_and_A_2017.pdf · PLAAFP p. 11 + Resources · *ESC region Q&A*.
- **Individual Education Program (IEP) Annual Goal Development – Q&A (2017 PDF, version B)** → https://projects.esc20.net/upload/page/0096/docs/1%20Individualized_Education_Plan_IEP_Q_and_A_2017.pdf · PLAAFP p. 11 + Goals p. 13 + Resources · *ESC region Q&A*.
- **Least Restrictive Environment Q&A (2017 PDF)** → https://projects.esc20.net/upload/page/0102/docs/Least_Restrictive_%20Environment_LRE_Q_and_A_2017.pdf · LRE p. 25 + Resources · *ESC region Q&A*.
- **PLAAFP at a Glance Document (Region 20 / d493.edl.io PDF)** → https://4.files.edl.io/d493/01/04/20/191256-7d87a127-8c87-4618-b304-71e41720e596.pdf · PLAAFP p. 11 + Resources · *ESC region resource*.
- **TEA and ESC 20 IEP Goal Development in Texas (training session)** → https://txr20.escworks.net/catalog/session.aspx?session_id=59186 · PLAAFP p. 11 + Resources · *training catalog session*.

### ESC13 (Region 13)

- **ESC 13 Accommodation Central** → http://acentral.education/ · Services p. 21 + Resources · *ESC region resource*.
- **FBA and BIP Issues and Strategies Course (TSLAT-hosted via ESC13)** → https://ecampus.esc13.net/show_class_info.html?classid=37414 · BIP Supplement p. 35 + Resources · *training course*.

### ESC04 (Region 4)

- **Texas Behavior Support Initiative (TBSI) Modules** → https://www.escweb.net/tx_esc_04/search.aspx?&amp;SearchCriteria=TBSI%20training · BIP Supplement p. 35 + Resources · *training catalog*.

### Texas SPED-funded statewide leadership networks

- **Inclusion in Texas Network** → https://www.inclusionintexas.org/ · Resources · *TEA-funded TA network*.
- **Inclusion in Texas — Assistive Technology** → https://www.inclusionintexas.org/page/inc.AssistiveTechnology · AT p. 19 + Resources · *AT TA materials*.
- **Inclusion in Texas — Inclusion Resources** → https://www.inclusionintexas.org/page/inc.Inclusion%20Resources · Services p. 21 + Resources · *inclusion TA materials*.
- **Inclusion in Texas — Specially Designed Instruction: A Resource for Teachers (PDF)** → https://www.inclusionintexas.org/upload/page/0195/docs/SDI%20color%20corrected%20508.pdf · Services p. 17 + Resources · *SDI guide PDF*.
- **Texas Sensory Support Network (TXSSN)** → https://www.txssn.org/ · Resources · *TEA-funded sensory TA network*.
- **Texas Sensory Support Network — Services for the Blind and Visually Impaired** → https://www.slsbvitexas.org/ · VI Supplement p. 32 + Resources · *sensory TA*.
- **Texas Statewide Leadership for Autism Training (TSLAT)** → http://www.txautism.net/ · Autism Supplement p. 34 + Resources · *TEA-funded autism TA*.
- **Autism Supplement: Commissioner's Rule Related to Autism Guidance (TSLAT PDF, Feb 2015)** → http://www.txautism.net/assets/uploads/docs/Commissioners-Rule-Guidance-2.2015.pdf · Autism Supplement p. 34 + Resources · *Commissioner's Rule guidance*.
- **Texas Autism Resource Guide for Effective Teaching (TARGET)** → http://www.txautism.net/target · Autism Supplement p. 34 + Resources · *autism TA*.
- **Texas Autism Circuit** → http://autismcircuit.net/ · Autism Supplement p. 34 + Resources · *autism TA*.
- **Texas Autism Research and Resource Center (TARRC)** → https://tarrc.org/index.html · Resources p. 39 · *autism research center*.
- **Texas Council on Autism and Pervasive Developmental Disorders (PDD)** → https://hhs.texas.gov/about-hhs/leadership/advisory-committees/texas-autism-council · Resources · *state advisory council*.
- **Texas Transition Network (texastransition.org)** → https://www.texastransition.org/ · Transition p. 30 + Resources · *TEA-funded transition TA*.
- **Texas Transition — Transition Assessment** → https://www.texastransition.org/page/transition.educators · Transition p. 30 · *transition TA*.
- **SPEDTex — Parent's Guide to the Admission, Review, and Dismissal Process** → https://www.spedtex.org/index.cfm/educators-corner/parent-guide-to-ard-process/ · IEP Overview p. 8 · *parent guide*.
- **SPEDTex — Parent's Guide to the ARD Process (parent-resources URL)** → https://www.spedtex.org/index.cfm/parent-resources/parents-guide-to-the-ard-process/ · same as above (alt URL).

### Texas state schools

- **Texas School for the Blind and Visually Impaired (TSBVI)** → https://www.tsbvi.edu/ · VI Supplement p. 32 + TSBVI/TSD Supplement p. 34 + Resources · *state school*.
- **TSBVI Expanded Core Curriculum (ECC) Flyer** → https://www.tsbvi.edu/math/3973-ecc-flyer · VI Supplement p. 32 + Resources · *ECC reference*.
- **Texas School for the Deaf (TSD)** → https://www.tsd.state.tx.us/index.jsp · TSBVI/TSD Supplement p. 34 + Resources · *state school*.

### Texas state agencies — workforce, health, social services

- **Texas Health and Human Services (HHSC)** → https://hhs.texas.gov/ · Transition p. 30 + Transfer of Rights p. 31 + Resources · *state agency*.
- **HHSC Early Childhood Intervention Services** → https://hhs.texas.gov/services/disability/early-childhood-intervention-services · IEP Overview p. 4 · *ECI portal*.
- **Texas Workforce Commission** → https://twc.texas.gov/ · Transition p. 30 + VI Supplement p. 32 + Resources · *state agency*.
- **TWC Vocational Rehabilitation for Youth/Students** → https://twc.texas.gov/jobseekers/vocational-rehabilitation-youth-students · Transition · *VR services*.
- **Texas Department of State Health Services** → https://www.dshs.state.tx.us/ · Transfer of Rights p. 31 + Resources · *state agency*.
- **Community Resource Coordination Groups (CRCG) of Texas** → https://crcg.hhs.texas.gov/ · Residential Supplement p. 34 + Resources · *interagency coordination*.
- **211 State Services** → https://www.211texas.org/ · Transfer of Rights p. 31 + Resources · *211 social-services portal*.

### Federal Social Security Act

- **Social Security Act §1915 (Medicaid HCBS waivers)** → https://www.ssa.gov/OP_Home/ssact/title19/1915.htm · Transition p. 29 · *federal statute deep-link* · Waiver-program reference for transition agency referral.

### Academic / research / TA — non-Texas

- **IRIS Center — Overview of High-Quality IEPS** → https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q1/p01/#content · IEP Overview p. 8 + Resources · *academic TA module*.
- **IRIS Center — High-Quality PLAFFP Statements** → https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p06/#content · PLAAFP p. 11 + Resources · *academic TA module*.
- **IRIS Center — Assistive Technology Module** → https://iris.peabody.vanderbilt.edu/module/at/ · AT p. 19 + Resources · *academic TA module*.
- **National Technical Assistance Center on Transition** → https://transitionta.org/ · Transition p. 30 + Resources · *federal-funded TA center*.
- **CADRE — The Center for Appropriate Dispute Resolution in Special Education** → https://www.cadreworks.org/ · ARD Documentation p. 36 + Resources · *federal-funded TA center*.
- **CADRE — About** → https://www.cadreworks.org/about-us · ARD Documentation p. 36 · same as above.
- **OSEP Technical Assistance Document Supporting and Responding to Behavior (txbehaviorsupport.org PDF)** → https://www.txbehaviorsupport.org/Assets/osep-ebp-classroom-pbis-document-2015(1).pdf · BIP Supplement p. 35 + Resources · *OSEP TA document hosted on TX behavior-support site*.

### Email / contact

- **sped@tea.texas.gov** → mailto:sped@tea.texas.gov · Welcome Letter p. 3 · *TEA SPED division contact*.

### Note on URL drift

The guide is from July 2020. Many TEA URLs use the legacy WorkArea/index2.aspx pattern and the legacy ritter.tea.state.tx.us host. As of 2026, many of these legacy URLs may 301-redirect (good) or 404 (bad). Validating the link state is out of scope for this analytical pass; logged in [corpus-inventory.md](../../corpus-inventory.md) discovery log.

---

## Ambiguities and open questions

1. **TEC §29.0051 vs. TEA Model IEP Form scope.** The guide claims (p. 4): "STATE LAW provides that the written statement of a student's IEP is only required to include information in the model form." This makes the Model IEP Form a statutory floor for required IEP content. But the guide also lists many requirements that go beyond the Model IEP Form (e.g., specific Texas supplements, harmful-effects-narrative requirement). Open question: do those additional requirements *reduce* compliance risk if absent from the IEP, or do they live in 19 TAC §89.x and bind independently? Need to verify the §29.0051 primary text.
2. **§89.1085 anchor on TSBVI/TSD placement supplement.** The guide's "WILL BE PLACED AT" hyperlink (p. 34) targets `ritter.tea.state.tx.us/rules/tac/chapter089/ch089aa.html#89.1085`, which anchors to §89.1085 — the reevaluation rule, not placement. Likely a stale or incorrect anchor; the actual TSBVI/TSD-placement-supplement rule lives elsewhere in 19 TAC. Log as needing primary-source verification.
3. **"Severe or substantial regression" ESY standard.** The guide articulates ESY as "regression that cannot be recouped within a reasonable period" but doesn't quantify either word ("severe," "substantial," "reasonable"). 19 TAC §89.1065 is the Texas operative rule. Open question: how does TEA monitoring interpret these qualifiers? Need to read §89.1065 + recent SOAH ESY cases.
4. **AIP/IPI citation gap.** The guide states (p. 27) that AIP/IPI is required for SPED students who fail a state assessment and that the ARD committee develops and IEP-attaches it. The guide does not cite the underlying TEC section (likely TEC §28.0211 / §28.0213, but those are general-ed sections; the SPED-attached interaction is TEA-articulated). Need to trace the regulatory pathway that makes a general-ed AIP/IPI an IEP element for SPED students.
5. **Texas-specific 10-school-day recess.** The guide (p. 36) operationalizes a recess-on-disagreement workflow ("10 school days unless mutually agreed otherwise"). This is Texas-specific procedure; the federal floor (34 CFR §300.501) does not mandate this recess. Need to verify in 19 TAC §89.1050 (likely) or §89.1075 the exact 10-school-day language.
6. **TEA "ARD committee" vs. federal "IEP team" terminology — dual-role rule.** The guide says only two dual roles are permitted: evaluator + ARD member, and LPAC member + (non-LEA-rep) ARD member (p. 6). The federal rule at 34 CFR §300.321 does not enumerate dual roles; it merely lists required members. The Texas dual-role rule is therefore a TEA recommendation or a 19 TAC §89.1050 requirement; need primary-source verification.
7. **Spanish-vs-other-languages translation rule.** The guide's distinction (p. 36) between Spanish (required written or audio translation) and other languages (good-faith effort) appears to be Texas-specific. The federal rule at 34 CFR §300.503(c) and §300.322(e) requires native-language access without singling out Spanish. The 19 TAC §89.1050 rule is the candidate source. This is a stricter floor for Spanish than for other languages and may create equity ambiguity (e.g., for Vietnamese, Chinese, Arabic-speaking parents in Texas) — log as a Title VI / OCR risk surface.
8. **"Best practice" boundary on the four-component goal rubric.** The guide's measurable-annual-goal Best Practice Tip (p. 12) and the table on p. 13 articulate the four-component rubric (timeframe, conditions, behavior, criterion). The federal regulation at 34 CFR §300.320(a)(2) requires *measurable* annual goals without prescribing the four-component structure. Texas operationalizes the four components as standard. Open: is the four-component structure binding under 19 TAC §89.1055, or is it a TEA monitoring expectation? OBL-011 currently treats it as binding for Texas tenants; need primary-source confirmation.
9. **PLAAFP "evidence list" — is anything required or all illustrative?** The guide's PLAAFP data-source list (p. 10) is broad and unprioritized. The guide does not say "the PLAAFP MUST cite the FIE results" — only that the FIE is one of many appropriate inputs. Open: does a PLAAFP that ignores the FIE create a procedural violation? Likely yes, but the guide doesn't say so.
10. **Behavior-driven placement change vs. discipline procedures.** The guide's LRE/behavior section (pp. 24–25) articulates a behavior-based pathway to more restrictive placement that is *not* a discipline procedure (no manifestation determination, no IAES). This is distinct from §300.530 discipline. Open: does the ARD committee's "significantly impaired" determination need its own procedural safeguards (PWN, parent consent for placement change)? Almost certainly yes under §300.503, but the guide is silent.
11. **Transfer-of-rights timing — "no later than one year before."** The guide (p. 30) says the notice must come "no later than ONE YEAR BEFORE" the student reaches age of majority. Operationally, this means by the IEP-in-effect-on-or-before-the-17th-birthday. Open: how is "one year before" measured for students whose birthday falls during summer? Need to verify.
12. **AIP/IPI predetermination prohibition.** The guide (p. 27) states the AIP/IPI "cannot be predetermined pending receipt of results." This is a strong rule — the case-management system cannot expose a "draft AIP/IPI" surface for SPED students before STAAR results are in. Open: how does this interact with the "schools may draft components of the IEP before the ARD meeting" allowance (p. 5)? They may conflict.
13. **Supplement scoping — implicit "exists vs. doesn't exist" for supplements.** The Texas supplements are eligibility-triggered (autism → autism supplement, VI → VI supplement, ESY-needed → ESY supplement). The guide does not say "the autism supplement must be created and remain in the IEP indefinitely" — but TEA monitoring treats absence as a finding. Open: lifecycle of supplements when eligibility changes? Need to verify 19 TAC §89.1055 and Commissioner's Rule on Autism.
14. **"Significantly impaired" threshold in behavior-driven placement (p. 25).** Subjective. Likely interpreted differently district by district. Document as ambiguity for ADR-style decision support.

---

## Cross-references

This source relates to the following other sources in the corpus. Each relationship is tagged with kind: `cites`, `is-interpreted-by`, `companion`, `parallel`, or `supersedes-or-superseded-by`.

- **34 CFR Part 300 (IDEA Part B regulations)** — `is-interpreted-by`: this guide is TEA's interpretation of §§300.1, 300.5–6, 300.8, 300.30, 300.34, 300.39, 300.42, 300.43, 300.106, 300.107, 300.114–116, 300.160, 300.320(a)–(b), 300.321, 300.322, 300.324, 300.503. The guide hyperlinks to specific subsections on sites.ed.gov.
- **20 U.S.C. §1400 et seq. (IDEA Part B)** — `cites`: quoted at p. 4 ("emphasizes special education and related services designed to meet their unique needs…").
- **TEC §29.005 (IEP team and content)** — `cites`: anchor on "INCLUDED" (p. 34, BIP supplement).
- **TEC §29.0051 (Model IEP Form)** — `cites`: load-bearing for "what's required in an IEP" (p. 4). This is the *primary* Texas statute the guide rests on.
- **TEC §29.0111 (transition beginning at age 14)** — `cites`: indirect anchor via ESC18 Citation ID=6431 (p. 29).
- **TEC §30.002(c)(4) (visual impairment expanded core curriculum)** — `cites`: explicit citation at p. 31 with hyperlink.
- **Texas Estates Code Chapter 1357 (supported decision-making agreement)** — `cites`: hyperlinked at pp. 29 and 31.
- **19 TAC §89.1040 (eligibility criteria)** — `cites`: p. 8.
- **19 TAC §89.1050 (ARD committee composition and procedures)** — `cites` via the texreg.sos.state.tx.us deep-link at p. 36 (parent copy rule); the dual-role and 10-school-day recess rules also live here per inference.
- **19 TAC §89.1055 (content of IEP and special factors, including autism)** — `cites` via ESC18 Legal Framework Citation ID=246.
- **19 TAC §89.63 (instructional arrangements / funding codes)** — `cites` via legacy `ritter.tea.state.tx.us/rules/tac/chapter089/ch089d.html#89.63` (p. 23).
- **19 TAC §89.1065 (ESY)** — `parallel`: the guide articulates the "severe or substantial regression" standard but does not directly link to §89.1065.
- **TEA Technical Assistance: Child Find and Evaluation (June 2020)** — `companion`: this is the sibling TEA TA document that covers FIE/REED. Cross-referenced at pp. 7–8.
- **TEA Model IEP Form** — `companion`: the form this guide is the prose explanation of.
- **TEA Guidance for the Model IEP Form (Nov 2016)** — `companion`: the form's own companion document.
- **The Legal Framework (ESC18)** — `companion`: the regulation-by-regulation index that the guide hyperlinks into 175+ times for legal citations.
- **TXCAN IEP Quality and Rigor Rubric (April 2020)** — `parallel`: the TXCAN rubric operationalizes "what a high-quality IEP looks like"; this guide describes "what a compliant IEP contains."
- **IRIS Center IEP modules** — `parallel`: IRIS provides the pedagogy/teaching-of-IEP-development; this guide provides the Texas-legal frame.
- **OSEP Q&A on IEPs (2010)** — `cites`: federal sub-regulatory guidance on the IEP referenced at p. 5.
- **OSEP/USED Dear Colleague Letter on IEP Alignment with State Standards (Nov 2015)** — `cites`: federal sub-regulatory guidance referenced at p. 11.
- **OSERS Q&A on Transportation (Nov 2009)** — `cites`: federal sub-regulatory guidance referenced at p. 33.
- **OSERS Transition Guide (May 2017)** — `cites`: federal sub-regulatory guidance referenced at p. 30.
- **case-management.md (author synthesis)** — `parallel`: many of the obligations in case-management.md (OBL-007, OBL-009, OBL-010, OBL-013, OBL-014) draw on Texas-specific rules whose authoritative TEA interpretation lives in this guide.
- **goal-building.md (author synthesis)** — `parallel`: the four-component rubric in goal-building.md aligns with this guide's articulation at p. 13.

---

## Product implications (tentative)

The following are *judgments* about what this source means for the Texas SPED case-management system architecture. Tagged tentative; refined in synthesis later.

1. *Architectural note (tentative):* **The IEP data model is the Model IEP Form, not a re-imagined schema.** Under TEC §29.0051, the statutory IEP-content floor is what's in the TEA Model IEP Form. Designing our IEP schema as a re-derivation rather than as a Model-IEP-Form-conforming structure invites compliance drift. Architectural rule: model fields map 1:1 to Model IEP Form fields; additions are explicitly tagged as Texas-supplement or best-practice extensions.
2. *Architectural note (tentative):* **The ARD-composition validator is a first-class system component.** Required attendees are conditional on student attributes (English learner status, VI/HI flags, autism eligibility, age 14+ for transition, JJAEP context, CTE consideration). Dual-role constraints (only evaluator + member; only LPAC + non-LEA-rep) need explicit enforcement. This is not a presentation-layer concern; it's a data-model validator that runs on ARD-meeting save.
3. *Architectural note (tentative):* **Supplements are eligibility-triggered, not user-toggled.** Eight Texas supplements (transition, transfer-of-rights, VI, transportation, ESY, autism, residential, TSBVI/TSD, BIP) appear/disappear based on student attributes and ARD-committee decisions. The system should not require a case manager to "turn on" the autism supplement when autism is the qualifying eligibility — it should be required content driven by eligibility data.
4. *Architectural note (tentative):* **Harmful-effects analysis cannot be a checkbox.** TEA explicitly says (p. 24) that "the ARD committee reviewed potential harmful effects" is insufficient documentation. The harmful-effects field must require narrative or itemized analysis at IEP-save time. A pure boolean attestation is a monitoring liability.
5. *Architectural note (tentative):* **Service lines need 5 mandatory attributes, not 3.** Frequency, amount-of-time (minutes per session), beginning date, ending date, and location are all required per service (p. 19). Many incumbent systems collapse frequency × duration into a single "minutes per week" field; this is non-compliant. Architecture: service-spec table with explicit columns for each.
6. *Architectural note (tentative):* **Progress reporting is goal-scoped, not student-scoped, with a default cadence anchored to the district's general-ed report-card calendar.** The IEP specifies the cadence per goal (federal rule), defaulting to district report-card frequency (federal floor). The system needs report-card-calendar configuration per district and per-goal cadence override.
7. *Architectural note (tentative):* **Failure-to-progress triggers an interim ARD revision pathway, not just a notification.** The guide (p. 17) explicitly says the ARD committee "must meet and/or consider REVISING THE STUDENT'S IEP" on failure-to-progress. The system needs a progress-shortfall signal that elevates to an ARD-meeting-suggested workflow, not just a parent-facing progress-report annotation.
8. *Architectural note (tentative):* **The IEP amendment without an ARD meeting is a constrained-scope workflow distinct from full ARD.** Six fields are amendable without an ARD meeting (PLAAFP, goals/benchmarks, state assessments, progress measurement, accommodations, transportation); four are not (eligibility, placement, MDR, annual ARD). The system needs two distinct save-paths with different validation rules and different parent-notification artifacts.
9. *Architectural note (tentative):* **Spanish translation is required; other languages are good-faith. The system supports both flows by default.** Texas's two-tier rule (p. 36) means parent IEP delivery has a Spanish-required path (written or audio) and a generic native-language good-faith path. Architecture: language-detection on parent record + per-language delivery method selector + audio-with-interpreter alternative path.
10. *Architectural note (tentative):* **BIP distribution is a teacher-side workflow with acknowledgment tracking.** The BIP must be "provided to each teacher who has responsibility for educating the student" (p. 34). This is a distribution + acknowledgment surface distinct from parent IEP delivery. Architecture: BIP distribution roster derived from the student's class assignments, with per-teacher acknowledgment artifact and notification cadence.
11. *Architectural note (tentative):* **Transition planning needs a multi-year persistence layer separate from the annual IEP.** Courses of study are 4–6 year plans (p. 30) that are updated as the student progresses. The annual IEP references the courses-of-study artifact; the artifact itself persists past annual-IEP expiration. Architecture: separate `transition_plan` and `courses_of_study` tables linked to the student record, with annual-IEP snapshots referencing the then-current version.
12. *Architectural note (tentative):* **The 10-school-day ARD recess is a procedural state, not just a calendar entry.** When a parent disagrees and the meeting recesses, the ARD committee enters a 10-school-day window with required activities (consider alternatives, gather data, etc.). After 10 school days, if no agreement, the LEA implements its determined IEP. Architecture: `ard_meeting_state` enum with `recessed` value, deadline calculation, and reconvene-by-or-implement workflow.
13. *Architectural note (tentative):* **Autism supplement consideration must be recorded even when no strategy is selected.** Eleven strategies must be considered for autism eligibility; consideration is mandatory, inclusion is discretionary (p. 33). Architecture: per-strategy `considered: yes/no` + `included_in_iep: yes/no` columns; bulk-default to `considered: yes` is acceptable, but the record must exist.
14. *Architectural note (tentative):* **PEIMS instructional-arrangement code drives the Texas LRE field.** The 12 Texas instructional arrangements (p. 23) are bound to 19 TAC §89.63 funding codes. The case-management system's placement enum must use these codes (and validate against PEIMS submission requirements) because attendance and funding reporting depend on it. This is a single enumerated field, not a free-text placement description.
15. *Architectural note (tentative):* **AIP/IPI predetermination prohibition implies a state-assessment-result-driven workflow.** The system cannot pre-populate or expose an AIP/IPI draft for SPED students until state-assessment results are received. Architecture: AIP/IPI workflow blocked behind `state_assessment_result_received_at` timestamp; surface unlocks only after.

---

## Provenance and access metadata

- **PDF original URL (as referenced by user):** https://texasprojectfirst.org/wp-content/uploads/2022/12/FinalAccessibleIEPDevelopment-July-2020_website_locked-1.pdf
- **Date accessed:** 2026-05-11
- **Local PDF (encrypted):** `/tmp/texas-iep.pdf`
- **Local PDF (decrypted with qpdf):** `/tmp/texas-iep-decrypted.pdf`
- **Plain-text extraction:** `/tmp/texas-iep.txt` (`pdftotext -layout`, 1,845 lines)
- **HTML extraction with preserved hyperlinks:** `/tmp/texas-iep-html/index.html` (~209 KB; ~227 unique link-text-to-URL pairs; ~175 distinct external URLs)
- **URL-to-text map (working file):** `/tmp/iep-link-map.txt` (227 lines)
- **Unique URL list:** `/tmp/texas-iep-urls.txt` (211 entries, of which ~36 are intra-document `index.html#N` anchors and ~175 are external)
- **Analyst:** Claude (Opus 4.7 1M); first deep analytical pass; methodology per [methodology.md](../../methodology.md).
