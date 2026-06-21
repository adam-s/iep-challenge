# UDL, HLPs, and an IEP-Centered Teacher and District Support Model

## Executive summary

The strongest model is layered, not model-centric. Universal Design for Learning should operate as the universal lesson-design layer; High-Leverage Practices should define the daily teacher moves used to plan, teach, and intensify support; evidence-based interventions should guide what happens when students are not responding adequately; and the individualized education program should remain the individualized legal and instructional record tying together present levels, measurable goals, accommodations, specially designed instruction, and progress reporting. CAST defines UDL as a framework for designing meaningful, challenging learning opportunities through multiple means of engagement, representation, and action/expression, while the U.S. Department of Education and its Office of Special Education Programs place UDL, MTSS, PBIS, and collaboration inside a broader inclusive-practices agenda. IDEA separately requires the IEP to include PLAAFP, measurable annual goals, how progress will be measured and reported, and the special education, related services, supplementary aids and services, and accommodations the child will receive.

That architecture implies a product decision: this should be a rules-and-retrieval workflow system first, and an LLM system second. Deterministic logic should be used to match lesson demands, student needs, and district-approved supports. Structured data should be used to log what happened, connect evidence to goals, and estimate response to intervention. LLMs are appropriate for drafting teacher-facing language, translating structured data into parent-readable summaries, and generating progress-narrative drafts. They are a poor choice for making final decisions about eligibility, LRE, services, placement, or the final contents of the IEP, because IDEA assigns IEP development and revision to the IEP Team and requires the Team to consider evaluation results, strengths, parent concerns, academic/developmental/functional needs, and specified special factors.

For teachers, the minimum high-value workflow is simple: select the support used, record whether the student succeeded, rate struggle or support intensity, optionally capture a work sample, and let the system attach that event to the relevant lesson objective and IEP goal. For districts, the value is not autonomous recommendation. The value is stronger implementation fidelity, lower documentation burden, more timely progress reports, clearer communication to staff and families, and an auditable record that supports compliance, results monitoring, and continuous improvement.

Key official anchors for this model are the [CAST UDL Guidelines](https://udlguidelines.cast.org/), the [IDEA Part B regulations on the IEP (34 CFR §300.320)](https://sites.ed.gov/idea/regs/b/d/300.320), the [High-Leverage Practices site](https://highleveragepractices.org/), and the [IES What Works Clearinghouse Practice Guides](https://ies.ed.gov/ncee/wwc/practiceguides).

## Foundations in law, UDL, HLPs, and evidence

The official UDL sources are unusually clear. CAST describes the UDL Guidelines as concrete suggestions grounded in the principles of engagement, representation, and action/expression, updated to version 3.0 in July 2024, with an explicit emphasis on barriers rooted in bias and exclusion. The 2025 inclusive-practices guidance from the U.S. Department of Education says UDL should be a "fundamental concept" in inclusive educational practice, and describes inclusive practice as accessible, inclusive, and flexible, supported by differentiated instruction, interventions, and individualized accommodations. ESSA also incorporates UDL in several planning and assessment contexts.

IDEA gives the hard edges that a district product must respect. Section 300.320 requires PLAAFP, measurable annual goals, documented progress measurement and reporting cadence, services and supplementary aids and services, participation decisions, and assessment accommodations. Section 300.39 defines specially designed instruction as adapting content, methodology, or delivery to address disability-related needs and ensure access to the general curriculum. Section 300.324 requires the IEP Team to consider strengths, parent concerns, evaluation results, academic/developmental/functional needs, behavior, language, communication, Braille, and assistive technology. Section 300.114 keeps the default expectation on education with nondisabled peers to the maximum extent appropriate, with removal only when education in regular classes with supplementary aids and services cannot be achieved satisfactorily.

The official HLP frame complements UDL rather than replacing it. The current HLP site from the Council for Exceptional Children and the CEEDAR Center organizes HLPs into collaboration, data-driven planning, instruction in behavior and academics, and intensify/intervene as needed. The overview flyer still provides the clearest full list of 22 practices, including assessing strengths and needs, using data to adjust instruction, designing instruction toward a goal, adapting tasks and materials, teaching cognitive and metacognitive strategies, scaffolding, explicit instruction, flexible grouping, active engagement, assistive and instructional technology, intensive instruction, and support for generalization.

For evidence-based interventions, the best primary operational source is the practice-guide catalog from the Institute of Education Sciences. It includes foundational reading guidance for K–3, reading intervention guidance for grades 4–9, mathematics intervention guidance for elementary grades, and a 2024 guide on teacher-delivered behavioral interventions in K–5. These are not IEP documents; they are evidence-grounded intervention libraries that can populate the district-approved support catalog used by the product.

| Layer | Primary purpose | Typical default scope | Product implication |
|---|---|---|---|
| UDL | Reduce predictable barriers before individualized retrofits | lesson, task, unit, classroom | Build lesson-demand parsing and a universal support menu |
| HLPs | Define high-frequency teacher practices for planning, teaching, feedback, assessment, and intensification | teacher move during planning and delivery | Encode as recommendation and coaching patterns |
| Evidence-based interventions / DBI | Intensify and individualize when progress is insufficient | targeted or intensive support cycle | Escalate based on progress data and fidelity |
| IEP | Define the individualized commitments the district is legally and instructionally bound to deliver | student | Treat as source of truth for goals, services, accommodations, and reporting |

This comparison is a synthesis of the official UDL, IDEA, HLP, and IES guidance: UDL is the design framework, HLPs are the teacher-practice framework, evidence-based interventions are the escalation library, and the IEP is the individualized record that binds all of them to a specific student.

## Mapping UDL, HLPs, and interventions to IEP components

The most useful way to fold UDL into an IEP-focused support model is to keep the boundaries clean. UDL should influence how lessons are designed and how options are surfaced. HLPs should influence how teachers act during instruction. Evidence-based interventions should populate the support library for intensification. The IEP should remain the place where individualized commitments are documented, monitored, and revised. That separation prevents a common failure mode: treating UDL as if it replaces accommodations or SDI. It does not. It reduces barriers at the universal layer, while accommodations and SDI remain individualized obligations under IDEA.

| IEP component | What the component must do | UDL / HLP / intervention mapping | Product behavior |
|---|---|---|---|
| PLAAFP | Describe current academic and functional performance and how disability affects progress in general education | Use UDL to characterize barrier types; use HLP assessment/data practices to summarize strengths, needs, and current supports | Store current levels, recent trend data, lesson-access barriers, successful supports |
| Annual goals | State measurable academic and functional goals tied to disability-related need and progress in general curriculum | Use HLP goal-setting/design; where appropriate, align to grade-level standards using standards-based IEP practice | Link each goal to domain, standard, baseline, target, measure, reporting cadence |
| Accommodations and supplementary aids/services | Specify individualized access supports and assessment accommodations | UDL informs likely access options; IDEA requires individualized documentation; AT may be required | Recommend only approved supports; distinguish universal option, classroom support, accommodation, AT |
| Specially designed instruction | Adapt content, methodology, or delivery to address unique needs and ensure access to general curriculum | HLPs map directly here: explicit instruction, scaffolds, flexible grouping, assistive tech, intensive instruction | Log the actual instructional adaptation delivered, by whom, when, and in what setting |
| Progress monitoring | Define how progress will be measured and when reports will be provided | Use objective, frequent, graphed data; intensify through DBI when slope is inadequate | Auto-build goal-level trendlines, reporting reminders, and draft narratives from structured data |

The mapping above is supported directly by IDEA's IEP-content rules and SDI definition, the special-factor requirements in IEP development, standards-based IEP guidance from the Virginia Department of Education, and the UDL/HLP/evidence-based intervention sources already cited.

The evidence-based intervention layer maps cleanly to common IEP domains. For early literacy, the official K–3 reading guide emphasizes academic language, phonological awareness, decoding/word work, and daily connected text. For older struggling readers, the grades 4–9 guide emphasizes evidence-based reading intervention delivery. For math, the elementary guide emphasizes systematic instruction, mathematical language, representations, number lines, and explicit word-problem instruction. For behavior, the 2024 guide emphasizes clear expectations, reminders, positive acknowledgement, instructional choice, opportunity to respond, self-monitoring, and behavior ratings. Those intervention moves align tightly with HLPs such as explicit instruction, scaffolding, active engagement, feedback, and intensive instruction, and they should be selectable from a district-approved library rather than invented ad hoc by an LLM.

## Decision model, key signals, and deterministic rules

A useful support engine should reason over signals that already exist in teacher workflow and IEP workflow, not over abstract latent embeddings alone. The highest-value signals are the lesson objective and task demands; the student's current PLAAFP and goals; the special factors IDEA requires teams to consider; recent progress data; and prior support-response history. That is enough to produce deterministic recommendations that are explainable to teachers and defensible to districts.

| Signal family | Example features to detect | Why it changes recommendations |
|---|---|---|
| Standards and lesson target | grade-level standard, lesson objective, success criterion | Prevents supports from drifting away from the instructional target |
| Representation demands | text density, vocabulary load, notation/symbol load, visual complexity, audio dependence | Drives UDL representation options and possible accommodations |
| Action and expression demands | writing length, keyboarding demand, oral response demand, manipulatives, motor output | Identifies output bottlenecks versus true concept deficits |
| Engagement and executive function demands | sustained attention time, transitions, group work, novelty, frustration tolerance | Drives pacing, chunking, prompts, break structures, and self-monitoring |
| Behavior and participation | task avoidance, disruption, off-task rate, replacement behavior use | Triggers PBIS-aligned supports and, if persistent, review for FBA/BIP needs |
| Communication and access | language needs, communication mode, Braille, hearing/vision, AAC, AT flags | Captures special factors IDEA already requires teams to consider |
| Current performance and trend | baseline, recent mastery, progress slope, fidelity history | Determines whether to continue, adapt, or intensify support |
| Setting and staffing | co-taught/general education setting, group size, provider, time of day | Connects support choice to LRE and implementation feasibility |

These signal families are not arbitrary. They are grounded in IDEA's required IEP elements and special factors, CAST's barrier-oriented UDL structure, frequent objective progress monitoring, and state standards-based IEP guidance.

A small, explainable decision tree is sufficient for the first version. The rules below are intentionally narrow and auditable.

| Trigger | Deterministic recommendation | Escalation rule |
|---|---|---|
| Lesson is text-heavy or symbol-heavy and profile shows decoding, language, visual, or notation-access barriers | Offer multiple representations, vocabulary/symbol clarification, read-aloud or text-to-speech, alternate display, manipulatives, or Braille/AAC as applicable | If the same access barrier recurs across lessons, flag for IEP-team review of accommodation/AT fit |
| Student understands concepts orally but struggles with written/motor output | Offer alternative expression mode, speech-to-text, word prediction, graphic organizer, reduced copying burden, or response format change | If concept mastery improves only when output is changed, preserve data as evidence for SDI/accommodation review |
| Behavior impedes learning or participation | Prompt explicit expectations, reminders, behavior-specific praise, choices, opportunities to respond, self-monitoring, break routine | If repeated across sessions, prompt review of positive behavioral supports and whether FBA/BIP work is needed |
| Progress slope is flat despite support and fidelity is adequate | Intensify with explicit instruction, smaller group, more time, scaffolded practice, more cumulative review, more frequent feedback | After a defined number of low-response data points, flag for DBI-style adaptation and team discussion |
| A non-IEP support is used repeatedly and appears effective | Save as draft recommendation, not as an active legal entitlement | Require human approval before it becomes an accommodation, SAS, or SDI commitment |

The key point is governance. The system should recommend only from district-approved support objects, should show the teacher why the recommendation appeared, and should never silently convert a recurring support into a legal IEP commitment. IDEA still requires human team judgment and revision of the IEP when expected progress is lacking.

### Decision flow

```mermaid
flowchart TD
    A[Lesson objective and task demands] --> C{Barrier or mismatch detected?}
    B[Student profile and active IEP lookup] --> C
    C -->|No| D[Teach with universal lesson options]
    C -->|Yes| E[Match approved UDL and HLP-aligned supports]
    E --> F[Teacher one-tap action during instruction]
    F --> G[Session log and evidence capture]
    G --> H[Goal-linked progress update]
    H --> I{Adequate response over time?}
    I -->|Yes| J[Continue or fade support as appropriate]
    I -->|No| K[Intensify support and flag team review]
    J --> L[Draft summary for teacher and family]
    K --> L
```

This flow operationalizes lesson design, individualized matching, implementation, logging, and progress review while preserving the IEP Team's role in formal revisions.

## Product architecture, data schema, and teacher workflow

A district-ready system should be built as a structured system of record with an assistive-generation layer on top. The source of truth is not the prompt. The source of truth is the normalized student, goal, lesson, session, and evidence data joined to district policy and approved support libraries.

| Function | Best mechanism | Why |
|---|---|---|
| Policy and legal retrieval | deterministic retrieval plus configurable rules | Policies and regulations require traceability and version control |
| Lesson-to-support matching | deterministic rules or small decision trees | Recommendations must be explainable and auditable |
| Compliance checks | structured logic | Missing progress-report cadence, missing accommodation field, or vague frequency text are rule problems |
| Teacher-facing explanations, parent summaries, progress-narrative drafts | LLM fed only approved structured inputs and retrieved sources | This is language synthesis, not entitlement logic |
| OCR and work-sample normalization | OCR / vision with human verification | Useful for evidence capture, but extracted text must remain reviewable |
| Response-to-intervention prediction after enough history | tabular supervised model, potentially XGBoost-class | Session logs, progress measures, and support history are structured tabular signals |
| Eligibility, placement, final services, final IEP wording | human IEP Team | IDEA makes these team decisions, not software decisions |

That boundary is the right one pedagogically and legally. Objective numerical progress data, graphed and used for instructional decisions, are the right substrate for intervention analytics; teacher- and parent-facing natural language is where generation helps most.

The minimum schema can stay small.

| Entity | Core fields | Notes |
|---|---|---|
| `student` | student_id, grade, school, minimum necessary demographics, disability category snapshot, language/communication profile, sensory/motor/AT flags, current placement/LRE snapshot, family communication preferences | Keep only minimum necessary PII |
| `iep_goal` | goal_id, student_id, domain, linked standard/objective, baseline, target, measure type, reporting cadence, service/support linkage, start/end dates | One row per measurable annual goal |
| `lesson` | lesson_id, teacher, date, subject, objective, materials, modality demands, assessment type, planned UDL options | Captures demand context, not just content area |
| `session_log` | session_id, lesson_id, student_id, supports delivered, provider, duration/minutes, outcome code, struggle rating, engagement/behavior rating, teacher note, fidelity note | This is the operational heart of the system |
| `accommodations` | accommodation_id, student_id, type, condition/trigger, frequency, setting, owner/provider, AT flag, source (IEP, 504, universal) | Avoid vague "as needed" without trigger rules |
| `evidence_sample` | evidence_id, session_id, artifact type, storage pointer/hash, extracted text, human-verified flag, linked goal, retention tag | Preserve original artifact plus normalized extract |

These are the minimum objects needed to meet IEP-content requirements, support daily service logging, tie evidence to goals, and preserve family access to records maintained on the district's behalf. In practice, districts should also add `support_catalog`, `policy_rule`, and `audit_log` tables.

The teacher interaction model should be deliberately low-friction. One support strip should show district-approved supports relevant to the lesson and student, each with single-tap states such as delivered, modified, or not used. A second strip should capture outcome in one tap: independent, with prompt, or not yet. A third should capture struggle or support intensity on a short scale. A single camera action should capture student work, run OCR, and attach the artifact to the session and relevant goal, while preserving the original image and a human-verification step for extracted text. The system should also produce a staff-facing "day at a glance" view that shows where during the school day goals, SDI, related services, and supplementary aids/services will be implemented.

## Privacy, FERPA guardrails, and district reporting

The privacy baseline is straightforward but non-negotiable. FERPA protects the privacy of parents and students in education records, and IDEA Part B adds specific confidentiality requirements for personally identifiable information collected or maintained under IDEA. If a district uses outside software or AI services under the FERPA school-official exception, the provider must perform an institutional function the district would otherwise use employees for, be under the district's direct control regarding the use and maintenance of records, use records only for authorized purposes, and not redisclose PII except as permitted.

Operationally, that means the product should collect the minimum amount of PII needed for the task, prohibit marketing and targeted advertising use of student data, document security controls and breach procedures, preserve direct district control over terms and data handling, support parent access to records, and include a retention-and-destruction plan with a defined timeline and method. The official vendor guidance also recommends transparency about data elements shared and their uses. For analytics beyond operational use, use properly de-identified data and contractually prohibit downstream re-identification attempts.

A district audit trail should record, at minimum, the recommendation shown, the structured reason it was shown, what the teacher actually delivered, whether the teacher overrode the suggestion, the linked goal, the linked evidence sample, and any family-facing narrative created from the event stream. That is not simply good engineering. It is what allows a district to show that services and supports were communicated to implementing staff within a reasonable time, that progress-report obligations were met, and that the district has a defensible record when state monitoring or complaint activity occurs.

District reporting and accountability should be designed around both compliance and results. IDEA's monitoring framework requires states to make determinations about LEA performance and publicly report LEA performance on State Performance Plan targets. The primary focus of monitoring includes improving educational results and functional outcomes, not just paperwork completion. A district-facing dashboard should therefore combine compliance indicators, such as on-time progress reports and completeness of service logging, with outcome indicators, such as slopes toward goal attainment and rates of response to support intensification.

## Evaluation metrics and pilot design

The right pilot is a pragmatic implementation-and-outcomes pilot, not a "can the chatbot write something nice" pilot. The product's core claims are that it improves support fidelity, reduces teacher paperwork friction, strengthens progress reporting, and increases the quality and traceability of instructional data for students with IEPs. Because IDEA and DBI both depend on ongoing, objective, decision-useful progress monitoring, the pilot should be long enough to generate real trend data rather than anecdote.

A practical first pilot would involve one semester, roughly 12 to 16 weeks, across 6 to 10 schools, 20 to 40 teachers, and approximately 150 to 300 students with active IEP goals. If randomization is feasible, use a staggered rollout or cluster assignment by grade team or school. If not, use a matched pre/post design with comparison classrooms and an implementation-fidelity lens. These numbers are proposed implementation heuristics, not legal thresholds.

| Metric family | Primary measure | Why it matters |
|---|---|---|
| Implementation fidelity | percent of sessions with support delivery logged same day | Determines whether the workflow is actually usable |
| Compliance support | percent of goals with on-time progress reports; percent of required fields complete | Tests administrative value, not just classroom value |
| Teacher burden | median documentation time per session; teacher usability/satisfaction score | Directly addresses likely adoption barrier |
| Recommendation usefulness | acceptance rate of suggested supports; override rate with coded reasons | Distinguishes helpful rules from noisy rules |
| Student response | percent of goals on-track; slope toward goal; change in independent task completion | Measures instructional usefulness |
| Family communication | readability and timeliness of family-facing summaries; parent satisfaction | Tests whether synthesis helps, not confuses |
| Governance and privacy | privacy incidents, audit-log completeness, retention/destruction compliance | Tests district readiness |

A reasonable proposed success bar for a first pilot would be no material privacy incidents, at least 85 percent same-day session logging among active users, at least 90 percent on-time progress reports for pilot goals, a meaningful reduction in documentation time, and evidence that teachers find the support suggestions more often helpful than distracting. Student-outcome expectations should be modest in a first semester; the main student-facing signal to watch is whether the system improves the district's ability to detect inadequate response earlier and intensify supports more systematically. That is where structured logic and later tabular ML can add real value.

## Assumptions and limitations

This report assumes a K–12 public-school context under IDEA Part B and FERPA, not a 504-only workflow, higher education disability services, or a Medicaid-billing-first product. It also assumes the district, not the model vendor, controls the approved support catalog, the policy library, and the final record. Those assumptions matter because state implementation details vary. The Virginia Department of Education explicitly frames standards-based IEPs around grade-level content standards and links PLAAFP and goals to those standards; the Washington Office of Superintendent of Public Instruction explicitly recommends an "Education Day-at-a-Glance" to communicate where goals, SDI, related services, and supplementary aids/services are implemented; and the Utah State Board of Education warns that vague accommodation language such as "as needed" can create unilateral implementation decisions unless the triggering situations are specified.

Open questions remain because the request does not specify the state, the IEP authoring system already in use, the SIS/LMS integrations, the district's approved accommodation taxonomy, or whether OCR and image processing must occur on-device versus in a district-controlled cloud. Those choices do not change the core conclusion. They change configuration, procurement, privacy architecture, and the exact rule library.

The highest-confidence conclusion is this: a teacher/district support model for IEP implementation should be built as a district-governed system of structured records, deterministic matching, evidence capture, and progress analytics, with UDL at the lesson layer, HLPs at the teacher-practice layer, evidence-based interventions at the intensification layer, and LLMs restricted to bounded language-synthesis tasks. That model is more aligned with IDEA, more auditable for districts, and more likely to help teachers in real classrooms than an agent-first or prompt-first design.

## Sources

### UDL (CAST)

- [CAST UDL Guidelines (home)](https://udlguidelines.cast.org/)
- [About the Guidelines 3.0 update (CAST)](https://udlguidelines.cast.org/more/about-guidelines-3-0/)
- [UDL Guidelines downloads (CAST)](https://udlguidelines.cast.org/more/downloads/)
- [About Universal Design for Learning (CAST)](https://www.cast.org/what-we-do/universal-design-for-learning/)

### IDEA statute and regulations

- [34 CFR §300.320 – Definition of individualized education program](https://sites.ed.gov/idea/regs/b/d/300.320)
- [34 CFR §300.321 – IEP Team](https://sites.ed.gov/idea/regs/b/d/300.321)
- [34 CFR §300.323 – When IEPs must be in effect](https://sites.ed.gov/idea/regs/b/d/300.323)
- [34 CFR §300.324 – Development, review, and revision of IEP (eCFR)](https://www.ecfr.gov/current/title-34/subtitle-B/chapter-III/part-300/subpart-D/subject-group-ECFR7501aba42a83252/section-300.324)
- [34 CFR §300.39 – Special education](https://www.ecfr.gov/current/title-34/section-300.39)
- [34 CFR §300.114 – LRE requirements](https://sites.ed.gov/idea/regs/b/b/300.114)
- [34 CFR §300.600 – State monitoring and enforcement](https://www.ecfr.gov/current/title-34/section-300.600)
- [34 CFR §300.602 – State use of targets and reporting](https://www.ecfr.gov/current/title-34/subtitle-B/chapter-III/part-300/subpart-F/subject-group-ECFR76957f34acb3422/section-300.602)
- [34 CFR §300.610 – Confidentiality](https://sites.ed.gov/idea/regs/b/f/300.610)
- [20 U.S.C. §1412 – State eligibility](https://www.law.cornell.edu/uscode/text/20/1412)

### U.S. Department of Education / OSEP / OSERS guidance

- [Building and Sustaining Inclusive Educational Practices (Jan 2025 guidance, PDF)](https://www.ed.gov/media/document/inclusive-practices-guidance-109436.pdf)
- [OSEP Dear Colleague Letter on Inclusive Educational Practices (Jan 17, 2025)](https://sites.ed.gov/idea/idea-files/dear-colleague-letter-on-building-and-sustaining-inclusive-educational-practices/)
- [OSEP Policy Letter to Frumkin (Sep 24, 2021) – IEP access timelines (PDF)](https://sites.ed.gov/idea/files/policy-letter-09-24-2021-to-frumkin.pdf)
- [OSEP Policy Letter to McAndrews and Ramirez (Sep 5, 2024) – SDI on the IEP](https://sites.ed.gov/idea/idea-files/policy-letter-september-5-2024-to-mcandrews-and-ramirez/)
- [OSEP Dear Colleague Letter on Assistive Technology (Jan 22, 2024)](https://sites.ed.gov/idea/idea-files/dear-colleague-letter-assistive-technology-jan-22-2024/)
- [OSEP – State Monitoring and Support / Results-Driven Accountability](https://sites.ed.gov/idea/osep/state-monitoring-and-support/)
- [Office of Special Education Programs (OSEP) overview](https://www.ed.gov/about/ed-offices/osers/osep)
- [U.S. Department of Education AI Guidance / Toolkit](https://www.ed.gov/teaching-and-administration/supporting-teaching/educational-technology/artificial-intelligence)

### FERPA and student privacy

- [FERPA – Protecting Student Privacy (U.S. Department of Education)](https://studentprivacy.ed.gov/ferpa)
- [Protecting Student Privacy – Vendor FAQ (PDF)](https://studentprivacy.ed.gov/sites/default/files/resource_document/file/Vendor%20FAQ.pdf)
- [Protecting Student Privacy While Using Online Educational Services](https://studentprivacy.ed.gov/resources/protecting-student-privacy-while-using-online-educational-services-requirements-and-best)
- [34 CFR §99.31 – Conditions for disclosure without consent](https://www.ecfr.gov/current/title-34/subtitle-A/part-99/subpart-D/section-99.31)

### High-Leverage Practices (HLPs)

- [High-Leverage Practices (HLP) home – CEC and CEEDAR](https://highleveragepractices.org/)
- [HLP Overview Flyer – list of 22 practices (PDF)](https://highleveragepractices.org/sites/default/files/2020-10/Final_HLPLeadership%20Guide.pdf)
- [HLPs in Special Education (CEEDAR Center)](https://ceedar.education.ufl.edu/portfolio/high-leverage-practices-for-students-with-disabilities/)

### Evidence-based interventions (IES What Works Clearinghouse)

- [WWC Practice Guides catalog](https://ies.ed.gov/ncee/wwc/practiceguides)
- [Foundational Skills to Support Reading for Understanding in K–3](https://ies.ed.gov/ncee/wwc/PracticeGuide/21)
- [Providing Reading Interventions for Students in Grades 4–9](https://ies.ed.gov/ncee/wwc/PracticeGuide/29)
- [Assisting Students Struggling with Mathematics: Intervention in the Elementary Grades](https://ies.ed.gov/ncee/wwc/PracticeGuide/26)
- [Teacher-Delivered Behavioral Interventions in Grades K–5 (2024)](https://ies.ed.gov/ncee/wwc/PracticeGuide/30)
- [Using Student Achievement Data to Support Instructional Decision Making](https://ies.ed.gov/ncee/wwc/PracticeGuide/12)

### Progress monitoring and DBI

- [National Center on Intensive Intervention (NCII)](https://intensiveintervention.org/)
- [NCII – Data-Based Individualization](https://intensiveintervention.org/data-based-individualization)
- [NCII – Student Intervention Implementation Log](https://intensiveintervention.org/resource/student-intervention-implementation-log)
- [IRIS Center – Progress Monitoring (Vanderbilt)](https://iris.peabody.vanderbilt.edu/module/pmr/)
- [PROGRESS Center – IEP Tip Sheet: Measuring Progress Toward Annual Goals](https://promotingprogress.org/resources/iep-tip-sheet-measuring-progress)

### State implementation guidance

- [Virginia Department of Education – Standards-Based IEP](https://www.doe.virginia.gov/programs-services/special-education/technical-assistance-professional-development/e-learning/standards-based-iep)
- [Washington OSPI – Step 3: Education Day-at-a-Glance](https://ospi.k12.wa.us/student-success/support-programs/comprehensive-inclusive-education/step-3-education-day-glance)
- [Washington OSPI – Comprehensive Inclusive Education in Washington](https://ospi.k12.wa.us/student-success/support-programs/comprehensive-inclusive-education)
- [Utah State Board of Education – IEP Reflective Framework: Accommodations and Modifications (2022)](https://schools.utah.gov/specialeducation/programs/iepreflectiveframework)
- [Louisiana Department of Education – Special Education Playbook](https://doe.louisiana.gov/special-education-playbook)

### Supreme Court / FAPE standard

- [Endrew F. v. Douglas County School District RE-1 (Supreme Court opinion, PDF)](https://www.supremecourt.gov/opinions/16pdf/15-827_0pm1.pdf)

### PBIS and behavior

- [Center on PBIS – What is PBIS?](https://www.pbis.org/pbis/what-is-pbis)
- [Center on PBIS – Students with Disabilities](https://www.pbis.org/topics/students-with-disabilities)

### IRIS Center modules (Vanderbilt – Peabody)

- [IRIS – High-Quality IEPs](https://iris.peabody.vanderbilt.edu/module/iep01/)
- [IRIS – Monitoring & Reporting Student Progress](https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/)
- [IRIS – High-Leverage Practices](https://iris.peabody.vanderbilt.edu/iris-resource-locator/?term=high-leverage+practices)

### ESSA and UDL

- [ESSA – Sec. 8002 Definitions (includes UDL definition)](https://www.everystudentsucceedsact.org/title-viii-general-provisions/sec-8002-definitions)
