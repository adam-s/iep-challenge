# Definitions Glossary

Every regulatory definition surfaced from the corpus, with the operative source citation. When sources define a term differently, the higher-authority definition is the canonical entry; lower-authority variants are recorded below it.

This file is the single source of truth for term meaning in this research workspace. ADRs and synthesis notes link here rather than redefining terms inline.

## Schema

Each entry:

```text
## Term

**Canonical definition (highest authority):**
> Verbatim quote with citation.

**Source:** statute/regulation/admin code/guidance with locator.

**Variants:**
- Lower-authority source: how it defines the term (only when meaningfully different).

**Architectural note:** how the product uses this term, if it differs from the regulatory shape.
```

## Index

_(populated as definitions are extracted during cluster analyses)_

---

## Entries

### Source: TEA Model IEP Form + Guidance for the IEP Model Form (November 2022)

First entries from the A.1 Texas IEP spine cluster. Each entry below is anchored either to the form itself or its companion Guidance; the operative source citation points to the underlying primary statute / regulation / administrative code where the form / Guidance is the articulation of, not the source of, the definition.

## Annual goal area

**Canonical definition (TEA — Guidance for the IEP Model Form, p. 4):**
> "The annual goal area is a general area of need that results from the student's disability. The goal area is an academic content area, a functional skill area, or a related service area."

**Source:** TEA description (not directly in federal/state law). Derivative of 34 CFR §300.320(a)(1)–(2); 19 TAC §89.1055(b).

**Architectural note:** the case-management system distinguishes academic, functional, and related-service goal areas. Academic goals trigger TEKS-linkage validation; functional goals do not.

## Measurable annual goal

**Canonical definition (TEA — Guidance for the IEP Model Form, p. 6):**
> "The measurable annual goal is a statement based on the needs identified in the student's present levels of academic achievement and functional performance (PLAAFP). The measurable annual goal describes what a student with a disability can reasonably be expected to accomplish in the special education program within a twelve-month period. It is a skill and/or knowledge that can be measured and mastered based on given criteria. The academic annual goal is related to the Texas Essential Knowledge and Skills (TEKS) at the student's enrolled grade level."

**Source:** 34 CFR §300.320(a)(2)(i); 19 TAC §89.1055(b). TEA's articulation of the federal "measurable annual goal" requirement, layered with the Texas-specific TEKS-linkage rule for academic goals.

**Variants:**
- The four-component rubric (timeframe, conditions, behavior, criterion) appears in TEA, *Technical Assistance: IEP Development* (July 2020), p. 13. The Model Form itself does not enforce the four-component structure; it requires "measurable annual goal(s)" without specifying composition.

**Architectural note:** OBL-011. The authoring UI scaffolds the four components; the persisted goal is a single narrative statement on Section IV.

## Benchmarks or short-term objectives

**Canonical definition (TEA — Guidance for the IEP Model Form, p. 8):**
> "Benchmarks or short-term objectives are the intermediate steps of progress toward mastering the annual goal. They provide a means to monitor a student's progress toward reaching the related annual goal."

**Source:** 34 CFR §300.320(a)(2)(ii); 19 TAC §89.1055(b).

**Architectural note:** required for alternate-assessment students (STAAR Alt-2 in Texas); optional for others. OBL-012, OBL-034.

## Special education

**Canonical definition (TEA — Guidance, p. 9, restating federal definition):**
> "Special education means specially designed instruction, at no cost to the parent, to meet the unique needs of the student with a disability, including instruction conducted in the classroom, in the home, in hospitals and institutions, and in other settings, as well as physical education."

**Source:** 34 CFR §300.39.

## Specially designed instruction

**Canonical definition (TEA — Guidance, p. 9):**
> "The term specially-designed instruction means adapting the content, delivery of instruction addressing the unique needs of the student, and/or ensuring access of the student to the general education curriculum."

**Source:** 34 CFR §300.39(b)(3).

## Related services

**Canonical definition (TEA — Guidance, p. 9):**
> "Related services mean transportation and such developmental, corrective, and other supportive services that are required to assist the student to benefit from special education."

**Source:** 34 CFR §300.34.

**Variants:** federal regulation lists specific related-service types; Texas Guidance (p. 10) enumerates 17 types and notes "*In Texas, speech-language therapy is an instructional service that can be a stand-alone service as well as a supportive service."

## Supplementary aids and services

**Canonical definition (TEA — Guidance, p. 10):**
> "Supplementary aids and services are aids, services, and other supports provided in regular education classes, other education-related settings, and in extracurricular and nonacademic settings, for the teacher and the student to enable the student with disabilities to be educated with nondisabled students to the maximum extent appropriate in the least restrictive environment."

**Source:** 34 CFR §300.42.

## Assistive technology device

**Canonical definition (TEA — Guidance, p. 10, restating federal definition):**
> "An assistive technology device means any item, piece of equipment, or product system, whether acquired commercially off the shelf, modified or customized, used to increase, maintain, or improve the functional capabilities of a student with a disability."

**Source:** 34 CFR §300.5.

## Assistive technology service

**Canonical definition (TEA — Guidance, p. 10):**
> "An assistive technology service means any service that directly assists a student with a disability in the selection, acquisition, or use of any assistive technology device."

**Source:** 34 CFR §300.6.

## Accommodation

**Canonical definition (TEA — Guidance, p. 11):**
> "An accommodation allows a student to complete the same assignment or test as other students, but with a change in the timing, formatting, setting, scheduling, response and/or presentation. It reduces or eliminates the effects of a student's disability. It does not change what the test or assignment measures in any significant way."

**Source:** TEA description; aligns with the four-category federal accommodation taxonomy (presentation, response, setting, timing/scheduling).

## Modification

**Canonical definition (TEA — Guidance, p. 11):**
> "A modification is an adjustment to an assignment or a test that changes the standard or what the test or assignment measures. It is a practice or procedure that changes the nature of the task or target skill."

**Source:** TEA description.

**Architectural note:** the same physical support can be either an accommodation or a modification depending on whether it changes what is being measured. Cannot be statically tagged on the support itself.

## Program modifications

**Canonical definition (TEA — Guidance, p. 11):**
> "Program modifications include changes to what is taught to the student or what is expected of the student."

**Source:** TEA description.

## Supports for personnel

**Canonical definition (TEA — Guidance, p. 11):**
> "Supports for personnel assist education providers in meeting the unique needs of the student that help the student be successful."

**Source:** TEA description.

## Service criteria — Frequency / Amount of Time / Beginning-Ending Date / Location

**Canonical definition (TEA — Guidance, p. 11; Model Form Section VII):**
> "For each special education and related service to be provided to the student, the following is to be included in the IEP:
> - Frequency—how often the service is to be provided;
> - Amount of time—the minutes per session for the service;
> - Beginning/ending date—the starting and ending dates of the specific service; and
> - Location of service—the setting (i.e., general education or special education) where the service is to be provided."

**Source:** 34 CFR §300.320(a)(7); 19 TAC §89.1075(e).

**Architectural note:** OBL-023, OBL-033. Five-column service-spec — Type / Frequency / Amount of Time / Beginning-Ending Date / Location — is non-negotiable.

## Instructional arrangements / settings (Texas)

**Canonical definition (TEA — Guidance, p. 17 — 11-value enumeration):**
> "Instructional arrangements/settings options include the following:
> - Mainstream;
> - Homebound;
> - Hospital Class;
> - Speech Therapy;
> - Resource room/services;
> - Self-contained, mild, moderate or severe, regular campus;
> - Off-home campus;
> - Nonpublic day school;
> - Vocational adjustment class/program;
> - Residential care and treatment facility; or
> - State school for persons with intellectual disabilities."

**Source:** 19 TAC §89.1005 (per Model Form Section XII). Possibly distinct from 19 TAC §89.63 cited in the IEP Development TA — see AMB-003.

**Architectural note:** placement is an enum bound to the 11-value list; this enum drives PEIMS funding-arrangement codes for state submission.

## ARD committee member signature (semantics)

**Canonical definition (TEA — Guidance for the IEP Model Form, p. 19):**
> "The ARD committee member's signature merely denotes attendance and does not signify that the person agrees with the individualized education program (IEP). Section XIV addresses agreement or disagreement with an ARD committee's decisions, and Section XV provides the opportunity for a written statement of the basis of the disagreement."

**Source:** TEC §29.005(b-1)(2); 34 CFR §300.321.

**Architectural note:** OBL-035. Signature is attendance, never agreement. The agreement record is captured separately in Section XIV. The system MUST NOT auto-derive agreement from signature.

## Indication of agreement or disagreement — operative rule

**Canonical (TEA — Guidance for the IEP Model Form, p. 20):**
> "Majority vote may not determine the individualized education program (IEP)."

**Source:** TEC §29.005(b-1)(3); 19 TAC §89.1050.

## Transition services

**Canonical definition (TEA — Guidance, p. 24):**
> "Transition services are a coordinated set of activities for the student with a disability that are designed as a results-oriented process focused on improving academic and functional achievement to facilitate movement from school to post-school activities. These services are based on the individual needs of the student, taking into account strengths, preferences, and interests including instruction, related services, community experiences, the development of employment and other post-school adult living objectives, and, if appropriate, acquisition of daily living skills and the provision of a functional vocational evaluation."

**Source:** 34 CFR §300.43; TEC §29.011.

## Measurable postsecondary goals (Training / Education / Employment / Independent Living)

**Canonical (TEA — Guidance, p. 26):**
> "Measurable postsecondary goals are based on age-appropriate transition assessments, interest inventories, other evaluation data, and/or student/parent information that articulate what the student would like to achieve after high school taking into account the student's strengths, preferences, and interests. These goals outline a career pathway that will help guide the student to a preferred career, additional training, and/or education."

**Source:** 34 CFR §300.320(b)(1).

**Architectural note:** OBL-031. Required in 4 typed domains (training, education, employment, independent living [where appropriate]).

## Courses of study

**Canonical (TEA — Guidance, p. 26):**
> "Courses of study are a multi-year description of coursework from the student's current to anticipated exit year that is designed to help achieve the student's desired post-school goals. The courses of study may be a four- to six-year plan, which may need to be updated as the student progresses."

**Source:** 34 CFR §300.320(b)(2).

**Architectural note:** multi-year entity that persists past annual-IEP expiration; the annual IEP references the then-current version.

## Transfer of rights at age of majority

**Canonical (TEA — Guidance, p. 27):**
> "Beginning not later than one year before the student reaches the age of 18, the admission, review, and dismissal (ARD) committee must document that the student was informed of the transfer of rights under the Individuals with Disabilities Education Act (IDEA) that will take place when the student turns 18."

**Source:** 34 CFR §300.320(c); 19 TAC §89.1049(a); TEC §29.005.

## Expanded Core Curriculum (ECC) — Texas Model IEP Form 9-area enumeration

**Canonical (TEA Model IEP Form Section XIX):**
ECC includes:
1. Compensatory skills (such as braille and concept development)
2. Orientation and mobility
3. Social interaction skills
4. Career planning
5. Assistive technology, including optical devices
6. Independent living skills
7. Recreation and leisure enjoyment
8. Self-determination
9. Sensory efficiency

**Source:** TEC §30.002(c)(4), (e); 19 TAC §89.1055(d).

**Variants:** the TEA *Technical Assistance: IEP Development* (July 2020), p. 32, listed 10 areas, separating "Career Education" from "Career Planning." The Model Form lists only "Career Planning." See AMB-004.

## Braille determination (TEC §30.002(f))

**Canonical (TEC §30.002(f) verbatim, via Model Form Section XIX):**
> "In the development of the individualized education program for a student with a visual impairment, the IEP must include instruction in braille and the use of braille unless the student's admission, review, and dismissal committee determines and documents that braille is not an appropriate literacy medium for the student."

**Source:** TEC §30.002(f).

**Architectural note:** braille is *presumed*; the exception requires evaluation-grounded documentation. OBL-026.

## Transportation (as a related service)

**Canonical (TEA — Guidance, p. 31, restating federal definition):**
> "Travel to and from school and between schools; Travel in and around school buildings; and Specialized equipment (such as special or adapted buses, lifts, and ramps), if required to provide transportation for a child with a disability."

**Source:** 34 CFR §300.34(c)(16).

## Extended School Year (ESY) services

**Canonical (TEA — Guidance, p. 32):**
> "ESY services are special education and related services provided beyond the regular school year. An ARD committee considers ESY services for a student who has exhibited, or who reasonably may be expected to exhibit, severe or substantial regression that cannot be recouped within a reasonable period of time."

**Source:** 34 CFR §300.106; 19 TAC §89.1055(c); 19 TAC §89.1065.

## Autism supplement — 11 strategies

**Canonical (TEA Model IEP Form Section XXII; Guidance pp. 36–38):**
The ARD committee must consider 11 strategies; each is a Texas-specific consideration requirement for autism-eligible students. Strategies enumerated with sub-citations 19 TAC §89.1055(e)(1) through (e)(11):
1. Extended Educational Programming
2. Daily Schedules Reflecting Minimal Unstructured Time
3. In-Home and Community-Based Training
4. Positive Behavior Support Strategies
5. Futures Planning
6. Parent/Family Training
7. Staff-to-Student Ratio
8. Communication Interventions
9. Social Skills Supports and Strategies
10. Professional Educator and Staff Support
11. Teaching Strategies

**Source:** 19 TAC §89.1055(e)(1)–(11), §89.1055(f). The Commissioner's Rule on Autism.

**Variants:** form title includes "or Other Pervasive Developmental Disorder (PDD)" — see AMB-005.

**Architectural note:** OBL-025. Consideration is mandatory for all 11; inclusion is discretionary. Absence of consideration record on an autism-eligible student is a finding.

## Behavior improvement plan / Behavioral intervention plan (BIP)

**Canonical (TEA Model IEP Form Section XXV):**
> "If the ARD committee determines that a behavior improvement plan or a behavioral intervention plan is appropriate for the student, that plan must be included as part of the student's IEP."

**Source:** TEC §29.005(g); 19 TAC §89.1055(g).

**Architectural note:** Texas recognizes both terms. The BIP is its own entity with required distribution to each teacher responsible for educating the student (OBL-028).

## Supplemental Accelerated Instruction (HB 4545)

**Canonical (TEA Model IEP Form Section XXVI; Guidance p. 43):**
> "The ARD committee, serving as the accelerated learning committee, must document decisions regarding supplemental accelerated instruction in writing included in the ARD deliberations or as a supplemental attachment to the student's individualized education program, and a copy must be provided to the student's parent or guardian in accordance with TEC, §28.0211(f-1)."

**Source:** TEC §28.0211, §28.0211(f-1); 19 TAC §104.1001(f)(5). HB 4545, 87th Legislature (2021).

**Architectural note:** OBL-032. The ARD committee serves in dual role as the Accelerated Learning Committee for SPED students. Replaces or supplements the older AIP/IPI regime — see AMB-006.

## Supported decision-making agreement

**Canonical:** referenced in TEA Model IEP Form Sections XVII (transition for students ≥18) and XVIII (transfer of rights). Operative source is Texas Estates Code Chapter 1357.

**Source:** Texas Estates Code Ch. 1357 (Supported Decision-Making Agreement Act, 84th Legislature, eff. Sept 1, 2015).
