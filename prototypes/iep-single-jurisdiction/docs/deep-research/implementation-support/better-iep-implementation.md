# Helping Teachers and Districts Through Better IEP Implementation

## The most important conclusion

Your core instinct is strong: a standalone MCP server is a plausible **challenge artifact**, but it is not the deepest statement of the special education problem. The challenge repo asks entrants to expose a lesson and an IEP to a model and generate teacher-ready instructional modifications. But under IDEA, an IEP is not just prompt material. It is the operational document that must specify:

- present levels
- measurable annual goals
- progress measurement
- special education and related services
- supplementary aids and services
- assessment accommodations
- placement/LRE implications
- the frequency, location, and duration of services

A public roadmap in this space also starts with **progress monitoring**, then expands across the rest of the surface:

1. progress monitoring
2. IEP development
3. accommodations and supports
4. content differentiation
5. team collaboration
6. compliance

That combination strongly suggests the durable product opportunity is not "generate modifications" alone, but **help teachers implement the IEP and help districts prove that implementation and progress monitoring actually happened**.

That framing also matches how the federal system now thinks about special education oversight. The Office of Special Education Programs (OSEP) says Results Driven Accountability shifts the balance from a system focused primarily on compliance to one that puts more emphasis on results. Meanwhile, the U.S. Government Accountability Office found that districts consistently reported the following as major obstacles to serving students with disabilities well:

- personnel shortages
- limited time for professional development
- parent-communication challenges
- weak collaboration between general and special education staff

In other words, the real buyer problem is not just "Can an LLM suggest something smart?" It is "Can teachers act on the IEP every day, and can the district see whether that is working?"

## What an IEP is operationally

Under regulations published by the U.S. Department of Education, an IEP must include:

1. the child's present levels of academic achievement and functional performance
2. measurable annual goals
3. how progress toward those goals will be measured and reported
4. the special education and related services to be provided
5. supplementary aids and services
6. program modifications or supports for school personnel
7. any explanation of removal from the regular class
8. assessment accommodations or alternate-assessment justification
9. the projected beginning date plus frequency, location, and duration of services

For older students it must also include transition planning. That is why an IEP is best understood as a **working specification** for a student's school experience, not as a static legal PDF.

IDEA also defines "special education" as specially designed instruction to meet a child's unique needs, and defines specially designed instruction as adapting the **content, methodology, or delivery** of instruction so the child can access the general curriculum. That matters for product design. The system is not merely choosing from a bag of generic classroom tricks. It is helping educators decide, for a specific lesson and a specific student:

- **what must change**
- **how it must change**
- **why that change follows from the student's documented needs**

The IEP is also a team instrument, not a solo teacher artifact. IDEA requires participation from:

- parents
- at least one regular education teacher if the child participates or may participate in general education
- at least one special education teacher or provider
- a public-agency representative who understands both the general curriculum and available resources
- others with relevant expertise when appropriate

That team structure is one reason your "chain of command" intuition is useful:

1. federal law sets the floor
2. states operationalize it through forms and guidance
3. districts add systems and workflows
4. classroom staff finally implement the plan

The software that actually helps will therefore have to work across roles, not just for one special educator.

Least Restrictive Environment is another decisive constraint. IDEA requires that, to the maximum extent appropriate, students with disabilities be educated with nondisabled peers, and that removal occurs only when education in regular classes with supplementary aids and services cannot be achieved satisfactorily. OSEP's recent inclusive-practices guidance similarly emphasizes:

- accessible, flexible learning environments
- differentiated instruction
- individualized accommodations
- family collaboration
- high-quality professional development for personnel

A strong product should therefore default toward **supporting access in the general education setting first**, not toward making removal or separate workflows the center of gravity.

## Where teachers and districts break down

The system strain is real. The National Center for Education Statistics (NCES) reports that 7.5 million students ages 3–21 were served under IDEA in 2022–23, up from 6.4 million in 2012–13, and 15 percent of public school students were served under IDEA in 2022–23. NCES also reports that of the school-age students served under IDEA in fall 2022, 95 percent were enrolled in regular schools, which means implementation pressure lands heavily in ordinary school and classroom routines, not only in separate special education settings.

At the same time, staffing and capacity are tight. GAO found personnel shortages were a key obstacle in every state, district, and organization it visited, and reported that in the 2021–22 school year only 20 percent of public-school students with disabilities attended a school that had all four of the following:

- a social worker
- a school psychologist
- a school nurse
- a counselor

NCES's 2024–25 hiring release says special education remained among the hardest teaching vacancies to fill: only 77 percent of special education vacancies were filled with fully certified teachers before the school year began, and among schools with vacancies, special education was one of the most difficult positions to staff across elementary, middle, and high school levels.

The workload problem is not just headcount; it is also role ambiguity and coordination burden. A 2025 technical working group convened by the Institute of Education Sciences noted that special educators often occupy multiple roles, their responsibilities are not always well understood by other school staff, and the education system too often treats students with disabilities as the sole responsibility of special educators rather than a shared obligation. The same group highlighted:

- burdensome workloads
- weak collegial and leadership support
- the need for shared planning and collaboration opportunities between general and special educators

That fits your own intuition that the problem is not primarily "give the model more functions," but "reduce confusion, surface the right guidance, and make responsibility executable in daily classroom life."

Districts also have a visibility problem. GAO concluded that school- and district-level data gaps make it harder for the federal government to assess how special education resources are distributed, even though research suggests resources are often distributed unequally within districts. If districts struggle to see staffing, service delivery, and resource use clearly, then a district-grade tool has to do more than write good prose. It must generate usable, auditable data about:

- accommodations delivered
- service patterns
- progress signals
- resource needs

## What good implementation looks like

Good implementation starts with **instructional alignment**, not with paperwork alone. OSEP's FAPE guidance states that IEPs should be aligned with state academic content standards for the grade in which the child is enrolled. Virginia's standards-based IEP guidance is described as technical assistance for educators and parents, and Virginia's IEP pages define specially designed instruction in exactly the terms that matter here: adapting content, methodology, or delivery to address the student's needs. Louisiana's Special Education Playbook, as summarized in official state sources, centers three high-leverage priorities for students with disabilities:

1. high-quality core instruction
2. extra time to learn
3. content-strong educators delivering instruction and intervention

Those sources all point in the same direction: the right product should help teachers adapt **real grade-level lessons**, not generate detached "special ed strategies" in the abstract.

The pedagogical frameworks also support your idea that the work can begin with structured decision support. The High-Leverage Practices (HLPs) developed by the Council for Exceptional Children and CEEDAR are organized into four domains:

1. collaboration
2. data-driven planning
3. instruction in behavior and academics
4. intensifying/intervening as needed

CAST's UDL Guidelines, updated in 2024, are similarly practical:

- multiple means of engagement, representation, and action and expression
- accessible materials and assistive technologies
- support for monitoring progress
- challenge to exclusionary practices

These are not infinite possibilities. They are a bounded, evidence-informed design space that software can encode much earlier than it can support mature predictive modeling.

The most operationally important lesson from the state guidance is **specificity**. North Carolina's IEP road map says the IEP should include clear descriptions for accommodations and warns against vague phrases like "as needed" or "at student discretion," instead describing what will be routinely provided in the educational program. Utah's accommodations framework makes the same point even more bluntly: if "as needed" is used, the team should specify the situations in which a support is provided, and teams should prefer frequencies that are less open to interpretation, such as "daily." Utah also says instructional accommodations should be identified first, with assessment accommodations following instruction rather than driving it. This is a very strong argument against a loose chat-style system that emits generalized advice. The useful product is a translator from IEP language into **specific, contextual, repeatable teacher actions**.

Progress monitoring is the other non-negotiable. The IRIS Center explains that IEP teams must specify how progress toward each annual goal will be measured and when reports will be provided, and it recommends systems that:

1. collect **objective numerical data frequently**
2. graph those data
3. analyze them
4. use them to make instructional decisions

Its guidance also stresses that measurement tools should:

- directly match the target behavior or skill in the goal
- be feasible in context
- support timely instructional changes when the student is not making appropriate progress

This is exactly why your instinct about record keeping is so important: if the product does not create clean, goal-linked evidence, it solves only the prettiest part of the problem.

## What product shape fits the problem

For teachers, the right unit of work is not the annual IEP meeting. It is the **next lesson**, **next task**, or **next moment of support**. The teacher needs a short daily brief that answers:

- what this lesson demands
- which documented accommodations or specially designed instruction changes matter here
- what assistive technology or supports must be present
- what a usable modified task looks like
- what tiny amount of evidence should be captured afterward

Because IDEA requires progress measurement, and because states warn against vague accommodation language, the app that genuinely helps is likely a lightweight workflow tool:

1. **before class** — surface the supports
2. **during class** — let the teacher tap what was used
3. **after class** — capture success, struggle, and perhaps a work sample or note tied to a specific goal

That model fits both classroom reality and the legal structure of the IEP.

For districts, the required layer is broader. They need:

- role-based access
- privacy controls
- an audit trail of accommodations and services
- clear ownership of progress-monitoring data
- deadline and review support
- reporting that can satisfy both instructional and compliance needs

FERPA remains the baseline privacy framework for student education records and personally identifiable information, and districts are accountable in a federal environment that increasingly emphasizes results as well as compliance. That makes "system of record plus guidance layer" a much more plausible district purchase than "LLM assistant alone." A public roadmap in this space reflects this logic almost perfectly:

1. progress monitoring
2. IEP development
3. accommodations/supports
4. collaboration
5. compliance/security

Technically, this points to a hybrid architecture rather than a pure model-centric one. The foundation should be a structured IEP schema containing:

- present levels
- goals
- baselines
- measurement method
- reporting cadence
- services
- accommodations
- settings
- frequency
- responsible staff
- assistive technology
- lesson-linked implementation notes

On top of that, a lesson layer should extract:

- standards
- task demands
- modality
- likely barriers
- acceptable assessment options

A deterministic or retrieval-based matching layer can then map task demands to documented supports and evidence-based frameworks, while an LLM converts the result into teacher-ready language, parent-facing explanations, or draft progress narratives. I would treat OCR and work-sample capture as supportive evidence collection, not as the core product thesis. Your mention of XGBoost is directionally right in one sense: predictive modeling should come **after** the system has clean, structured, privacy-safe, goal-linked implementation data. Before that, explainable matching and workflow support are likely higher leverage and easier for districts to trust. That is an inference from the legal specificity of IEPs, the need for objective progress data, and the visibility problems districts already face.

## What this means for the challenge

If your goal is to produce the strongest submission, the most compelling position is not "MCP is wrong." It is "MCP is the thin interface for a more important internal model of IEP implementation." The repo explicitly evaluates entries on:

- output quality
- architecture decisions
- domain understanding

So the strongest answer is probably a system that uses the model where language synthesis is genuinely useful, but grounds the model in a structured representation of the IEP, the lesson, the student's documented needs, and the available instructional moves. In practical terms, that means your server should not just expose raw documents. It should expose:

- normalized student goals
- accommodations
- present levels
- lesson demands
- support mappings
- an output format that a teacher could use without rewriting

I would also sharpen one part of your current thesis: do not understate the value of the LLM. The public challenge is explicitly about helping Claude reason over curriculum plus IEP, and the broader market is moving toward AI-powered progress reporting and recommendations. The deeper takeaway is not "LLMs are secondary," but "LLMs are strongest when downstream of structured educational logic." In this domain, the model is best used to synthesize and communicate, while the system around it handles:

- specificity
- retrieval
- policy constraints
- evidence capture
- privacy
- auditability

That is a much stronger story both pedagogically and commercially than either "just prompt it" or "just build a classifier."

## Open questions and limitations

Some state pages referenced, especially full Louisiana and Virginia materials, were partially inaccessible through the browsing tool, so claims tied to those sources rely on official search snippets rather than full-page review. The repo's sample lesson and sample IEP files also were not directly retrievable through the browser, so this report is strongest on the law, implementation model, teacher/district pain points, and product architecture, and weaker on the exact contents of the challenge sample documents.

## Sources

### Primary citations

1. **Challenge repository** — original brief and sample IEP/lesson (read-only reference, kept in the challenge fixture directory at the repo root).
2. **OSEP — Results Driven Accountability.** U.S. Department of Education, Office of Special Education Programs. <https://www.ed.gov/about/ed-offices/osers/osep/office-of-special-education-programs-results-driven-accountability>
3. **34 CFR §300.320 — Definition of individualized education program.** IDEA regulations. <https://sites.ed.gov/idea/regs/b/d/300.320>
4. **34 CFR §300.39 — Special education.** IDEA regulations. <https://sites.ed.gov/idea/regs/b/a/300.39>
5. **34 CFR §300.321 — IEP Team.** IDEA regulations. <https://sites.ed.gov/idea/regs/b/d/300.321>
6. **34 CFR §300.114 — LRE requirements.** IDEA regulations. <https://sites.ed.gov/idea/regs/b/b/300.114>
7. **NCES — Students with Disabilities (Condition of Education).** National Center for Education Statistics. <https://nces.ed.gov/programs/coe/indicator/cgg/students-with-disabilities>
8. **GAO-24-106264 — Special Education report.** U.S. Government Accountability Office. <https://www.gao.gov/products/gao-24-106264>
9. **IES/NCSER — Special Education Teacher Workforce (Jan 2025 technical working group).** Institute of Education Sciences. <https://ies.ed.gov/ncser/2025/01/special-education-teacher-workforce>
10. **OSEP Dear Colleague Letter on Free and Appropriate Public Education (FAPE).** <https://sites.ed.gov/idea/idea-files/osep-dear-colleague-letter-on-free-and-appropriate-public-education-fape/>
11. **High-Leverage Practices (HLPs).** Council for Exceptional Children & CEEDAR Center. <https://highleveragepractices.org/>
12. **IEP Road Map (2026).** ECAC Parent Center (North Carolina). <https://www.ecac-parentcenter.org/wp-content/uploads/IEP-Road-Map-2026-17-x-11-in.pdf>
13. **IRIS Center — IEP Module, Progress Monitoring (Q3, p.09).** Vanderbilt Peabody. <https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/>
14. **FERPA — Family Educational Rights and Privacy Act.** Student Privacy Policy Office, U.S. Department of Education. <https://studentprivacy.ed.gov/ferpa>

### Additional sources scanned

#### U.S. Department of Education / OSEP / IDEA regulations
- About IDEA — Individuals with Disabilities Education Act. <https://sites.ed.gov/idea/>
- Sec. 300.323 When IEPs must be in effect. <https://sites.ed.gov/idea/regs/b/d/300.323>
- Sec. 300.324(a)(2) — Special factors in IEP development. <https://sites.ed.gov/idea/regs/b/d/300.324>
- Sec. 300.600 State monitoring and enforcement. <https://sites.ed.gov/idea/regs/b/f/300.600>
- Sec. 300.602 State use of targets and reporting. <https://sites.ed.gov/idea/regs/b/f/300.602>
- Sec. 300.610 Confidentiality. <https://sites.ed.gov/idea/regs/b/f/300.610>
- OSEP Dear Colleague Letter on Building and Sustaining Inclusive Educational Practices (Jan 17, 2025).
- OSEP Dear Colleague Letter on Assistive Technology (Jan 22, 2024).
- OSEP Dear Colleague Letter on Speech and Language Services (Oct 24, 2023).
- OSEP Dear Colleague Letter on Preschool Inclusion (updated Oct 24, 2023).
- OSEP Policy Letter to Tymeson (April 7, 2022; July 30, 2024).
- OSEP Policy Letter to McAndrews and Ramirez (Sept 5, 2024) on specially designed instruction.
- OSEP Policy Letter to Daniel Frumkin (Sept 24, 2021) on IEP access.
- 2024 / 2025 Determination Letters on State Implementation of IDEA.
- Return to School Roadmap: IEP Development.
- Positive, Proactive Approaches to Supporting Children with Disabilities (July 19, 2022).
- Questions and Answers: Addressing the Needs of Children with Disabilities.
- Q&A on Provision of Services under IDEA Part B (Sept 28, 2020).
- Secretary Cardona Letter on Restraints and Seclusion (Jan 8, 2025).
- Transition Guide to Postsecondary Education and Employment.
- Ensuring a High-Quality Education for Highly Mobile Children (Nov 10, 2022).
- Dear Colleague Letter on IDEA Services in Head Start (Oct 5, 2022).
- A History of the Individuals With Disabilities Education Act (Feb 16, 2024).
- Assistive Technology Devices and Services for Children with Disabilities (Jan 29, 2024).
- ARRA Guidance on Assistive Technology (Sept 9, 2009).
- IEP Q&A document (June 2010).

#### NCES / Federal data
- NCES 2024–25 hiring release on special education vacancies.
- NCES Condition of Education — students with disabilities enrollment data (95% in regular schools, fall 2022).

#### State guidance
- **North Carolina** — IEP Road Map (ECAC). <https://www.ecac-parentcenter.org/wp-content/uploads/IEP-Road-Map-2026-17-x-11-in.pdf>
- **Washington (OSPI)** — Sample IEP E; Comprehensive Inclusive Education in Washington; "Every Minute Counts: Calculating IEP Services" (Nov 18, 2024); Step 1: Collaborative Conversations; Step 2: Creating an Inclusive IEP; Step 3: Education Day-at-a-Glance; Eligibility for Special Education; 504 Plans webinar; WIDA Accessibility and Accommodations Manual 2023–2024.
- **California (CDE)** — Resources on IEPs for Students with Disabilities; Related Services under IDEA; FERPA Summary Page; Annual Performance Report Measures; Inclusion Works! (2nd Edition); Rightful Presence and Inclusive Early Education (Feb 13, 2025); Syllabus of Guidance on Behavior-Related Issues; Artificial Intelligence guidance; OSEP Verification Visit; State Administration 2025.
- **Utah** — Accommodations framework (instructional first, then assessment).
- **Virginia** — Standards-based IEP guidance; specially designed instruction definitions.
- **Louisiana** — Special Education Playbook; Division of Diverse Learners' Leadership Collaborative.
- **California (uesf.org)** — Special Education in California overview.
- **Colorado (CDE)** — Practical Ideas for Evaluating Special Education Teachers.

#### Pedagogical frameworks
- CAST — UDL Guidelines 3.0 (2024).
- Council for Exceptional Children / CEEDAR — High-Leverage Practices.

#### Parent / advocacy / resource hubs
- Parent Center Hub — IDEA overview; Measuring and Reporting Student Progress; Endrew F. Q&A; Results Driven Accountability; Supports, Modifications, and Accommodations for Students; Supplementary Aids and Services; Key Definitions in IDEA — LRE; Key Definitions in Part B — Special Education; Special Factors in IEP Development; The Short-and-Sweet IEP Overview; IDEA & FERPA 101 for Parent Centers (May 21, 2019); Brief for Parent Centers on FAPE; Stakeholder Guide to ESSA — Academic Assessments; USED/OSEP Guidance Archives; Scheduling the IEP Meeting and Notifying Parents; Specifying Related Services in the IEP.
- ECTA Center — IDEA overview.
- NCLD — IDEA; Every Student Succeeds Act (ESSA).
- Promoting Progress — National Trends in SEA Guidance; IEP Tip Sheet: Measuring Progress Toward Annual Goals; Endrew F. video; IEP Tip Sheet: An Overview of the IEP; SDI Delivery Adaptations; Student Intervention Implementation Log.

#### Industry / practitioner sources
- SLP Now — Special Education IEP Compliance: A Guide for District Leaders (Feb 3, 2025).
- AbleSpace — IEP Progress Report: A Complete Guide for Teachers (Jan 3, 2025).
- OpenEducat — AI Tools for Special Education Teachers.
- NASET — Special Education Teaching Resources.
- Public Consulting Group — Using Data from Special Education (Meller, 2012).

#### Reference / dictionary entries (incidental)
- Merriam-Webster definitions of "IDEA," "special," "national," "what," "institute," "reflective," "behavior," "teaching," "progress," "higher," "practice."
- Cambridge Dictionary equivalents.
