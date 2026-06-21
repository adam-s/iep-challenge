# 19 Texas Administrative Code Chapter 89, Subchapter AA

## Metadata

- **Publisher:** Texas Education Agency (rule-promulgating agency)
- **Title:** 19 TAC Chapter 89, Subchapter AA — Commissioner's Rules Concerning Special Education Services
- **Citation:** 19 TAC §§ 89.1001–89.1197
- **Authority level:** **4** — state administrative code (per [methodology.md](../../methodology.md#source-authority-hierarchy))
- **Access date:** 2026-05-11
- **URL (canonical):** https://tea.texas.gov/about-tea/laws-and-rules/texas-administrative-code/19-tac-chapter-89
- **URL (PDF retrieved):** https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf
- **PDF cached at:** [19tac-ch89-subchapter-aa.pdf](./19tac-ch89-subchapter-aa.pdf) (682 KB, 70 pages)
- **Effective version:** April 2026 Update (per page footers)

## Access pathway

Prior retrieval attempts failed via texreg.sos.state.tx.us (legacy portal, returned redirect notices), the modernized texas-sos.appianportalsgov.com (dynamic interface not WebFetch-traversable), and paywalled databases (casetext.com, westlaw.com). The pathway that succeeded — discovered after the user pointed at the TEA hosting page directly — is a **single consolidated PDF that TEA itself publishes** at the URL above. The PDF is text-extractable via the Read tool's PDF mode. This is the operative, current-in-effect compilation TEA distributes to school districts.

## Summary

Subchapter AA is the operative Texas Commissioner's Rule for special education services. It operationalizes Texas Education Code Chapter 29 and selectively expands on federal 34 CFR Part 300. The subchapter is organized into seven Divisions:

| Division | Scope | Sections |
| --- | --- | --- |
| 1. General Provisions | Scope; instructional arrangements | §89.1001, §89.1005 |
| 2. Clarification of Federal/State Provisions | The bulk of operative IEP, ARD, and procedural rules | §89.1011–§89.1096 |
| 3. Memoranda of Understanding | Inter-agency MOUs | §89.1100, §89.1115 |
| 4. Special Education Funding | ADA, allowable expenditures, grants | §89.1121–§89.1127 |
| 5. Personnel Qualifications | Certification and endorsement | §89.1131 |
| 6. Regional ESC Programs | ESC leadership | §89.1141 |
| 7. Dispute Resolution | Hearings, mediation, complaints, IEP facilitation | §89.1150–§89.1197 |

Most case-management-relevant rules sit in Division 2. Below is section-by-section extraction of the operative text for every obligation the prototype touches.

## Section-by-section analysis

### §89.1011 — Full Individual and Initial Evaluation

**Anchors:** OBL-001 (FIIE 45 school days), OBL-002 (post-FIE ARD 30 calendar days), OBL-006 (REED), AMB-012 (PWN "reasonable time").

**Operative text — initial referral response (b):**

> "If a parent submits a written request to a school district's director of special education services or to a district administrative employee, such as a campus principal, for an FIIE of a student, the school district must, not later than the 15th school day after the date the district receives the request:
> (1) provide the parent with prior written notice of its proposal to conduct an evaluation consistent with 34 Code of Federal Regulations (CFR), §300.503; a copy of the procedural safeguards notice required by 34 CFR, §300.504; a copy of the Overview of Special Education for Parents form created by the Texas Education Agency (TEA); and an opportunity to give written consent for the evaluation; or
> (2) provide the parent with prior written notice of its refusal to conduct an evaluation consistent with 34 CFR, §300.503; a copy of the Overview of Special Education for Parents form created by TEA; and a copy of the procedural safeguards notice required by 34 CFR, §300.504."

**This resolves AMB-012** ("reasonable time" for PWN delivery in response to a parental FIIE request). The Texas operative answer is **15 school days** post-request.

**Operative text — FIIE report deadline (d):**

> "(d) Except as otherwise provided in this section, a written report of an FIIE of a student must be completed as follows:
> (1) not later than the 45th school day following the date on which the school district receives written consent for the evaluation from the student's parent, **except that if a student has been absent from school during that period on three or more school days, that period must be extended by a number of school days equal to the number of school days during that period on which the student has been absent**; or
> (2) for students under five years of age by September 1 of the school year and not enrolled in public school and for students enrolled in a private or home school setting, not later than the 45th school day following the date on which the school district receives written consent for the evaluation from the student's parent."

**Critical reconciliation finding.** The current prototype implementation in [src/lib/deadlines/timelines.ts `TIMELINE_OBL_001_FIIE`](../../../../prototypes/iep-case-management/src/lib/deadlines/timelines.ts) extends by `fiieAbsenceDays - 3` when `fiieAbsenceDays > 3`. The primary text says: extend by `fiieAbsenceDays` (the *full count*) when absences ≥ 3. **The trigger is 3+ absences; the extension is the full absence count.** Fix the calculator and the test.

**Operative text — summer rollover (e):**

> "(e) Notwithstanding the timelines in subsections (d) and (g) of this section, if the school district received the written consent for the evaluation from the student's parent:
> (1) at least 35 but less than 45 school days before the last instructional day of the school year, the written report of an FIIE of a student must be provided to the student's parent not later than June 30 of that year;
> (2) at least 35 but less than 45 school days before the last instructional day of the school year but the student was absent three or more school days between the time that the school district received written consent and the last instructional day of the school year, the timeline in subsection (d)(1) of this section applies to the date the written report of the FIIE must be completed; or
> (3) less than 35 school days before the last day of the school year, the timeline in subsection (d)(1) of this section applies to the date the written report of the FIIE must be completed."

**Operative text — post-FIE ARD (g):**

> "(g) The admission, review, and dismissal (ARD) committee must make its decisions regarding a student's initial eligibility determination and, if appropriate, individualized education program (IEP) and placement within 30 calendar days from the date of the completion of the written FIIE report. If the 30th day falls during the summer and school is not in session, the ARD committee must meet not later than the 15th school day of the following school year to finalize decisions concerning the student's initial eligibility determination, and, if appropriate, IEP and placement. If the 30th day falls during the summer and school is not in session but an FIIE report indicates that the student would need extended school year services during that summer, the ARD committee must meet as expeditiously as possible after completion of the report."

**This is OBL-002 — verified.** Texas operative rule is **30 calendar days post-FIE** with two summer carve-outs.

**Operative text — FIIE report to parent before ARD (h):**

> "(h) A copy of the written FIIE report must be provided to the parent as soon as possible after completion of the report but no later than five school days prior to the initial ARD committee meeting..."

**Operative text — "school day" definition (i):**

> "(i) For purposes of subsections (b), (d), (e), and (g) of this section, school day does not include a day that falls after the last instructional day of the spring school term and before the first instructional day of the subsequent fall school term. In the case of a school that operates under a school year calendar without spring and fall terms, a school day does not include a day that falls after the last instructional day of one school year and before the first instructional day of the subsequent school year."

This is the operative school-day definition the deadline calculator's district-calendar module already encodes.

### §89.1035 — Age Ranges for Student Eligibility

**Operative text:**

> "(a) Pursuant to state and federal law, services provided in accordance with this subchapter must be available to all eligible students ages 3-21. Services will be made available to eligible students on their third birthday. Graduation pursuant to §89.1070(b)(1) of this title (relating to Graduation Requirements) or meeting maximum age eligibility terminates a student's eligibility to receive services in accordance with this subchapter. An eligible student receiving special education services who is 21 years of age on September 1 of a school year will be eligible for services through the end of that school year or until graduation with a diploma pursuant to §89.1070 of this title, whichever comes first."

### §89.1040 — Eligibility Criteria

**Operative text — eligibility definitions (c):**

§89.1040(c) enumerates 14 disability categories, each tied to 34 CFR §300.8(c). Categories (1) Autism, (2) Deaf-blindness, (3) Deaf or hard of hearing, (4) Emotional disability, (5) Intellectual disability, (6) Multiple disabilities, (7) Orthopedic impairment, (8) Other health impairment, (9) Specific learning disability (with detailed criteria for dyslexia/dysgraphia consideration at (c)(9)(G)), (10) Speech impairment, (11) Traumatic brain injury, (12) Visual impairment, (13) Developmental delay (ages 3-9, optional district adoption), and (14) Noncategorical (being phased out — must not be used after 2025-2026 school year per (d)(3)).

**Autism evaluation requirement at (c)(1):**

> "...The team's written report of evaluation must include specific recommendations for communication, social interaction, and positive behavioral interventions and strategies."

This evaluation requirement ties to the §89.1055(g) autism IEP-content rule (the 11-strategy consideration).

### §89.1045 — (RESERVED / not present in this Subchapter)

**Reconciliation note.** Prior workspace materials cited "§89.1045" as the source of the 5-school-day ARD notice rule. **§89.1045 does not appear in the current compilation.** The 5-school-day ARD-notice obligation actually lives at §89.1050(d) and §89.1075(h) (see below). The OBL-007 citation should be updated.

### §89.1047 — Procedures for Special Education Decision-Making for Students in Foster Care

**Anchors:** OBL-010 (parent participation), surrogate appointment validators in [src/lib/legal-party/](../../../../prototypes/iep-case-management/src/lib/legal-party/).

**Operative text — foster-parent training (a)(1):**

> "For a foster parent to serve as a student's parent, a school district must ensure that the foster parent has received training described in subsection (c)(1) of this section. The foster parent must complete the training program before the student's next scheduled admission, review, and dismissal (ARD) committee meeting, but not later than the 90th day after the foster parent begins acting as the parent for the purpose of making special education decisions."

**Operative text — notice of foster-parent denial (b):**

> "(b) If a school district denies a foster parent the right to serve as a parent, the school district must provide the foster parent with written notice of such denial within seven calendar days after the date on which the decision is made."

**Operative text — surrogate selection conflict (d):**

> "(d) A surrogate parent appointed by a school district may not be an employee of the Texas Education Agency, the school district, or any other agency involved in the education or care of the child and may not have any interest that conflicts with the interests of the child. Each school district or shared services arrangement must develop and implement procedures for conducting an analysis of whether a potential surrogate parent has an interest that conflicts with the interests of his or her child. Issues concerning quality of care of the child do not constitute a conflict of interest. Concerns regarding quality of care of the child should be communicated, and may be statutorily required to be reported, to TDFPS."

**This anchors and operates the §300.519(d)(2) selection-criteria validator in the legal-party module.**

### §89.1049 — Parental Rights Regarding Adult Students

**Anchors:** OBL-018 (transfer of rights), AMB-015 (Texas age-of-majority + supported decision-making).

**Operative text — transfer-of-rights IEP content (a):**

> "(a) In accordance with 34 Code of Federal Regulations (CFR), §300.320(c) and §300.520, and Texas Education Code (TEC), §29.017, **beginning at least one year before a student reaches 18 years of age**, the student's individualized education program (IEP) must include a statement that the student has been informed that, unless the student's parent or other individual has been granted guardianship of the student under the Probate Code, Chapter XIII, Guardianship, all rights granted to the parent under the Individuals with Disabilities Education Act (IDEA), Part B, other than the right to receive any notice required under IDEA, Part B, will transfer to the student upon reaching age 18. The IEP must also state that the student has been provided information and resources regarding guardianship, alternatives to guardianship, including a supported decision-making agreement under Texas Estates Code, Chapter 1357, and other supports and services that may enable the student to live independently. After the student reaches the age of 18, except as provided by subsection (b) of this section, the school district shall provide any notice required under IDEA, Part B, to both the adult student and the parent."

**This is OBL-018 — verified. It also resolves AMB-015**: the Texas-specific rule is that the IEP must include reference to **Texas Estates Code, Chapter 1357 supported decision-making agreements** as an alternative to guardianship. Post-18 notice goes to *both* the adult student AND the parent.

**Operative text — written transfer-of-rights notice content (c):**

> "(c) In accordance with 34 CFR, §300.520(a)(3), a school district must notify in writing the adult student and parent of the transfer of parental rights, as described in subsections (a) and (b) of this section, at the time the student reaches the age of 18. This notification is separate and distinct from the requirement that the student's IEP include a statement relating to the transfer of parental rights beginning at least one year before the student reaches the age of 18. This notification is not required to contain the elements of notice referenced in 34 CFR, §300.503, but must include a statement that parental rights have transferred to the adult student. The notice must also include information and resources regarding guardianship, alternatives to guardianship, including a supported decision-making agreement under Texas Estates Code, Chapter 1357, and other supports and services that may enable the student to live independently, and must provide contact information for the parties to use in obtaining additional information."

**Operative text — parent-notice scope post-18 (d):**

> "(d) A notice under IDEA, Part B, which is required to be given to an adult student and parent does not create a right for the parent to consent to or participate in the proposal or refusal to which the notice relates. For example, a notice of an admission, review, and dismissal committee meeting does not constitute invitation to, or create a right for, the parent to attend the meeting. However, in accordance with 34 CFR, §300.321(a)(6), the adult student or the school district may invite individuals who have knowledge or special expertise regarding the student, including the parent."

### §89.1050 — The Admission, Review, and Dismissal Committee

**Anchors:** OBL-007 (5-school-day ARD notice), OBL-037/038 (signature + agreement), AMB-012 (operationalizes PWN "reasonable time"). The 10-school-day recess is **not here**; it lives in §89.1055(p).

**Operative text — ARD as IEP team (a):**

> "(a) Each school district must establish an admission, review, and dismissal (ARD) committee for each eligible student with a disability and for each student for whom a full individual and initial evaluation is conducted pursuant to §89.1011 of this title (relating to Full Individual and Initial Evaluation). The ARD committee is the individualized education program (IEP) team defined in federal law and regulations, including, specifically, 34 Code of Federal Regulations (CFR), §300.321..."

**Operative text — membership (c)(1):**

> "(c) ARD committee membership.
> (1) ARD committees must include the following:
> (A) the parents, as defined by 34 CFR, §300.30, of the student;
> (B) not less than one general education teacher of the student (if the student is, or may be, participating in the general education environment) who must, to the extent practicable, be a teacher who is responsible for implementing a portion of the student's IEP;
> (C) not less than one special education teacher of the student, or where appropriate, not less than one special education provider of the student;
> (D) a representative of the school district who:
>   (i) is qualified to provide, or supervise the provision of, specially designed instruction to meet the unique needs of students with disabilities;
>   (ii) is knowledgeable about the general education curriculum; and
>   (iii) is knowledgeable about the availability of resources of the school district;
> (E) an individual who can interpret the instructional implications of evaluation results, who may be a member of the committee described in subparagraphs (B)-(D) and (F) of this paragraph;
> (F) at the discretion of the parent or the school district, other individuals who have knowledge or special expertise regarding the student, including related services personnel, as appropriate;
> (G) whenever appropriate, the student with a disability;
> (H) to the extent appropriate, with the consent of the parents or a student who has reached the age of majority, a representative of any participating agency that is likely to be responsible for providing or paying for transition services;
> (I) a representative from career and technical education (CTE), preferably the teacher, when considering initial or continued placement of a student in CTE; and
> (J) a professional staff member who is on the language proficiency assessment committee who may be a member of the committee described in subparagraphs (B) and (C) of this paragraph, if the student is identified as emergent bilingual."

**Operative text — additional members for sensory disabilities (c)(3):**

> "(3) If the student is:
> (A) a student with a suspected or documented visual impairment, the ARD committee must include a teacher who is certified in the education of students with visual impairments;
> (B) a student who is suspected or documented to be deaf or hard of hearing, the ARD committee must include a teacher who is certified in the education of students who are deaf or hard of hearing;
> (C) a student with suspected or documented deaf-blindness, the ARD committee must include a teacher who is certified in the education of students with visual impairments and a teacher who is certified in the education of students who are deaf or hard of hearing; or
> (D) a student who is suspected or identified with dyslexia, when determining initial or continued eligibility, the ARD committee must include a professional who meets the requirements of TEC, §29.0031(b), and §74.28 of this title..."

**Operative text — attendance excusal (c)(4):**

> "(4) An ARD committee member is not required to attend an ARD committee meeting if the conditions of either 34 CFR, §300.321(e)(1), regarding attendance, or 34 CFR, §300.321(e)(2), regarding excusal, have been met."

This anchors the prototype's `recordingGate` excusal-with-agreement-on-file branch.

**Operative text — meeting notice (d):**

> "(d) The school district must take steps to ensure that one or both parents are present at each ARD committee meeting or are afforded the opportunity to participate, including notifying the parents of the meeting early enough to ensure that they will have an opportunity to attend and scheduling the meeting at a mutually agreed upon time and place. Additionally, a school district must allow parents who cannot attend an ARD committee meeting to participate in the meeting through other methods such as through telephone calls or video conferencing. **The school district must provide the parents with written notice of the ARD committee meeting that meets the requirements in 34 CFR, §300.322, at least five school days before the meeting unless the parents agree to a shorter timeframe.**"

**This is OBL-007 — verified. 5 school days minimum ARD notice.** It also resolves AMB-012 ("reasonable time" for written notice in the ARD context — operationalized as 5 school days).

**Operative text — parent-initiated ARD (e):**

> "(e) Upon receipt of a written request for an ARD committee meeting from a parent, the school district must:
> (1) schedule and convene a meeting in accordance with the procedures in subsection (d) of this section; or
> (2) within five school days, provide the parent with written notice explaining why the district refuses to convene a meeting."

**Operative text — native-language notice (f):**

> "(f) The school district must provide the parent with a written notice required under subsection (d) or (e)(2) of this section in the parent's native language, unless it is clearly not feasible to do so. If the parent's native language is not a written language, the school district must take steps to ensure that the notice is translated orally or by other means to the parent in his or her native language or other mode of communication so that the parent understands the content of the notice."

**Operative text — PWN 5-school-day lead time (g):**

> "(g) Whenever a school district proposes or refuses to initiate or change the identification, evaluation, or educational placement of a student or the provision of a free appropriate public education to the student, the school district must provide prior written notice as required in 34 CFR, §300.503, including providing the notice in the parent's native language or other mode of communication. This notice must be provided to the parent at least five school days before the school district proposes or refuses the action unless the parent agrees to a shorter timeframe."

### §89.1052 — Discretionary Placements in JJAEP

Anchors discipline + due-process rules for expelled SPED students. Five-school-day JJAEP-administrator notice rule.

### §89.1053 — Procedures for Use of Restraint and Time-Out

**Anchors:** OBL-061 (restraint event documentation), prototype's discipline-machine restraint sub-event.

**Operative text — emergency definition + restraint limitations (b)–(c):**

> "(b) Definitions.
> (1) Emergency means a situation in which a student's behavior poses a threat of:
>   (A) imminent, serious physical harm to the student or others; or
>   (B) imminent, serious property destruction.
> (2) Restraint means the use of physical force or a mechanical device to significantly restrict the free movement of all or a portion of the student's body.
> (3) Time-out means a behavior management technique in which, to provide a student with an opportunity to regain self-control, the student is separated from other students for a limited period in a setting:
>   (A) that is not locked; and
>   (B) from which the exit is not physically blocked by furniture, a closed door held shut from the outside, or another inanimate object.
> (c) Use of restraint. A school employee, volunteer, or independent contractor may use restraint only in an emergency as defined in subsection (b) of this section and with the following limitations.
> (1) Restraint must be limited to the use of such reasonable force as is necessary to address the emergency.
> (2) Restraint must be discontinued at the point at which the emergency no longer exists.
> (3) Restraint must be implemented in such a way as to protect the health and safety of the student and others.
> (4) Restraint must not deprive the student of basic human necessities."

**Operative text — notification timing (e)(1)–(3):**

> "(e) Documentation and notification on use of restraint. In a case in which restraint is used, school employees, volunteers, or independent contractors must implement the following documentation requirements.
> (1) On the day restraint is utilized, the campus administrator or designee must be notified verbally or in writing regarding the use of restraint.
> (2) **On the day restraint is utilized, a good faith effort must be made to verbally notify the parent(s) regarding the use of restraint.**
> (3) **Written notification of the use of restraint must be placed in the mail or otherwise provided to the parent within one school day of the use of restraint.**"

**Critical reconciliation finding.** The prototype's [restraint sub-event](../../../../prototypes/iep-case-management/src/lib/machines/discipline.ts) currently models a single `parentNotifiedAt` field. The primary text actually requires **two separate notifications**: (1) verbal good-faith effort same day + (2) written notification within one school day. Both must be tracked. Fix the discipline schema or context shape, and the documentation requirements in (e)(5)(A)–(K) must be the audit-log payload structure.

**Operative text — required documentation contents (e)(5):**

The 11 documentation items: (A) student name, (B) administrator name, (C) date + start/end time, (D) location, (E) nature of restraint, (F) preceding activity description, (G) prompting behavior, (H) de-escalation efforts attempted + alternatives, (I) post-restraint observation, (J) parent contact info, (K) BIP follow-up status.

### §89.1055 — Individualized Education Program

**Anchors:** OBL-019 (10-school-day ARD recess), OBL-021 (Spanish-mandatory IEP translation), OBL-025 (autism 11 strategies), OBL-037/038 (signature + agreement), R1 (4-component goal), R5 (prompt level — partial). Closes AMB-005.

**Operative text — measurable annual goal components (b):**

> "(b) To be considered a measurable annual goal under 34 CFR, §300.320(a)(2), a goal must include the components of a timeframe, condition, behavior, and criterion. While at least one measurable annual goal is required, the number of annual goals will be determined by the ARD committee after examination of the student's present levels of academic achievement and functional performance and areas of need.
> (1) Annual goals are also required in the following circumstances:
>   (i) when the content of a subject/course is modified, whether the content is taught in a general or special education setting, in order to address how the content is modified; and
>   (ii) when a student is removed from the general education setting for a scheduled period of time but the content of the subject/course is not modified (e.g., a student who is progressing on enrolled grade level curriculum but requires a more restrictive environment for a period of time due to behavioral concerns).
> (2) Short-term objectives/benchmarks, used as intermediary steps or milestones toward accomplishing an annual goal, may be included in a measurable annual goal. Short-term objectives/benchmarks:
>   (i) must be included in an annual goal if the ARD committee has determined that a student will not participate in the general state assessment; and
>   (ii) regardless of whether the objectives/benchmarks are related to a student not participating the general state assessment, cannot be used as the criterion to indicate mastery of the annual goal."

**R1 4-component goal structure — verified.** Timeframe, Condition, Behavior, Criterion are the operative Texas-IEP components.

**Operative text — autism 11 strategies (g):**

> "(g) For students with autism eligible under §89.1040(c)(1) of this title (relating to Eligibility Criteria), the strategies described in this subsection must be considered, at least annually based on peer-reviewed, research-based educational programming practices to the extent practicable and, when needed, addressed in the IEP:
> (1) extended educational programming (for example: extended day and/or extended school year services that consider the duration of programs/settings based on data collected related to behavior, social skills, communication, academics, and self-help skills);
> (2) daily schedules reflecting minimal unstructured time and active engagement in learning activities...;
> (3) in-home and community-based training or viable alternatives that assist the student with acquisition of social, behavioral, communication, and self-help skills...;
> (4) positive behavior support strategies based on relevant information, for example:
>   (A) antecedent manipulation, replacement behaviors, reinforcement strategies, and data-based decisions; and
>   (B) a behavioral intervention plan developed from a functional behavioral assessment...;
> (5) beginning at any age, consistent with subsection (l) of this section, futures planning for integrated learning, training, living, work, community, and educational environments...;
> (6) parent/family training and support, provided by qualified personnel with experience in autism...;
> (7) suitable staff-to-student ratio appropriate to identified activities...;
> (8) communication interventions, including language forms and functions that enhance effective communication across settings (for example: augmentative, incidental, and naturalistic teaching);
> (9) social skills supports and strategies based on social skills assessment/curriculum and provided across settings (e.g., peer-based instruction and intervention, video modeling, social narratives, and role playing);
> (10) professional educator/staff support (for example: training provided to personnel who work with the student to assure the correct implementation of techniques and strategies described in the IEP); and
> (11) teaching strategies based on peer reviewed, research-based practices for students with autism (for example: those associated with discrete-trial training, visual supports, applied behavior analysis, structured learning, augmentative communication, or social skills training)."

**This is OBL-025 verified, and AMB-005 closed.** All 11 strategies are explicit and named. The "consideration" duty is per-strategy at least annually; if not needed, §89.1055(h) requires a statement to that effect + the basis.

**Operative text — non-applicability statement (h):**

> "(h) If the ARD committee determines that services are not needed in one or more of the areas specified in subsection (g) of this section, the IEP must include a statement to that effect and the basis upon which the determination was made."

**Operative text — transition planning at age 14 (k)–(l):**

> "(k) Not later than the first IEP to be in effect when the student turns 14 years of age, the ARD committee must consider and, if appropriate, address the following issues in the IEP:
> (1) appropriate student involvement in the student's transition to life outside the public school system;
> (2) appropriate involvement in the student's transition by the student's parents and other persons invited to participate by:
>   (A) the student's parents; or
>   (B) the school district in which the student is enrolled;
> (3) appropriate postsecondary education options, including preparation for postsecondary-level coursework;
> (4) an appropriate functional vocational evaluation;
> (5) appropriate circumstances for facilitating a referral of a student or the student's parents to a governmental agency for services or public benefits, including a referral to a governmental agency to place the student on a waiting list for public benefits available to the student such as a waiver program established under the Social Security Act (42 U.S.C. Section 1396n(c)), §1915(c); and
> (6) the use and availability of appropriate:
>   (A) supplementary aids, services, curricula, and other opportunities to assist the student in developing decision-making skills; and
>   (B) supports and services to foster the student's independence and self-determination, including a supported decision-making agreement under Texas Estates Code, Chapter 1357.
> (l) Beginning not later than the first IEP to be in effect when the student turns 14 years of age, or younger if determined appropriate by the ARD committee, the IEP must include:
> (1) appropriate measurable postsecondary goals based upon age-appropriate transition assessments related to training, education, employment, and, where appropriate, independent living skills; and
> (2) the transition services, including courses of study, needed to assist the student in reaching the postsecondary goals."

**AMB-009 partial resolution.** §89.1055(k) lists 6 categories (with (6) having two sub-items). TEC §29.011 may further detail; the issue count diverges from the operative §89.1055 list because (k) and (l) together address the federal §300.320(b) plus Texas-specific elements. The current AMB-009 question ("9 vs 10 transition issues") appears to conflate categories vs sub-items.

**Operative text — adult-student IEP additions at 18 (n):**

> "(n) Beginning not later than the first IEP to be in effect when the student turns 18 years of age (see §89.1049 of this title... for notice requirement of transfer of rights), the ARD committee must consider and, if appropriate, address the following issues in the student's IEP:
> (1) involvement in the student's transition and future by the student's parents and other persons, if the parent or other person:
>   (A) is invited to participate by the student or the school district in which the student is enrolled; or
>   (B) has the student's consent to participate pursuant to a supported decision-making agreement under Texas Estates Code, Chapter 1357; and
> (2) the availability of age-appropriate instructional environments, including community settings or environments that prepare the student for postsecondary education or training, competitive integrated employment, or independent living, in coordination with the student's transition goals and objectives."

**Operative text — annual review duty for (k), (l), (n) issues (o):**

> "(o) A student's ARD committee shall review at least annually the issues described in subsections (k), (l), and (n) of this section and, if necessary, update the portions of the student's IEP that address those issues."

**Operative text — 10-school-day ARD recess (p):**

> "(p) All members of the ARD committee must have the opportunity to participate in a collaborative manner in developing the IEP. The school district must take all reasonable actions necessary to ensure that the parent understands the proceedings of the ARD committee meeting, including arranging for an interpreter for parents who are deaf or hard of hearing or whose native language is a language other than English. A decision of the ARD committee concerning required elements of the IEP must be made by mutual agreement if possible. The ARD committee may agree to an annual IEP or an IEP of shorter duration.
> (1) **When mutual agreement about all required elements of the IEP is not achieved, the parent who disagrees must be offered a single opportunity to recess and reconvene the ARD committee meeting. The period of time for reconvening the ARD committee meeting must not exceed ten school days, unless the parties mutually agree otherwise.** The ARD committee must schedule the reconvened meeting at a mutually agreed upon time and place. **The opportunity to recess and reconvene is not required when the student's presence on the campus presents a danger of physical harm to the student or others or when the student has committed an expellable offense or an offense that may lead to a placement in a disciplinary alternative education program.** The requirements of this subsection do not prohibit the ARD committee from recessing an ARD committee meeting for reasons other than the failure to reach mutual agreement about all required elements of an IEP.
> (2) During the recess, the ARD committee members must consider alternatives, gather additional data, prepare further documentation, and/or obtain additional resource persons who may assist in enabling the ARD committee to reach mutual agreement.
> (3) If a recess is implemented as provided in paragraph (1) of this subsection and the ARD committee still cannot reach mutual agreement, the school district must implement the IEP that it has determined to be appropriate for the student.
> (4) Each member of the ARD committee who disagrees with the IEP developed by the ARD committee is entitled to include a statement of disagreement in the IEP."

**This is OBL-019 — verified. 10-school-day recess, single opportunity, no recess available in danger/expulsion situations.** The ARD lifecycle xstate machine [src/lib/machines/ard-lifecycle.ts](../../../../prototypes/iep-case-management/src/lib/machines/ard-lifecycle.ts) correctly implements the recess timer and the "single opportunity" rule; verify the danger/expulsion carve-out is also encoded.

**Operative text — IEP written statement requirements (q):**

> "(q) The written statement of the IEP must document the decisions of the ARD committee with respect to issues discussed at each ARD committee meeting. The written statement must also include:
> (1) the date of the meeting;
> (2) the name, position, and signature of each member participating in the meeting; and
> (3) an indication of whether the child's parents, the adult student, if applicable, and the administrator agreed or disagreed with the decisions of the ARD committee."

**This is OBL-037 + OBL-038 — verified.** Per-attendee signature + per-attendee agree/disagree posture are operative; the `recordingGate` check in the ARD machine correctly enforces this.

**Operative text — Spanish/native-language IEP (r):**

> "(r) If the student's parent is unable to speak English and the parent's native language is Spanish, the school district must provide a written copy or audio recording of the student's IEP translated into Spanish. If the student's parent is unable to speak English and the parent's native language is a language other than Spanish, the school district must make a good faith effort to provide a written copy or audio recording of the student's IEP translated into the parent's native language.
> (1) For purposes of this subsection, a written copy of the student's IEP translated into Spanish or the parent's native language means that all of the text in the student's IEP in English is accurately translated into the target language in written form. The IEP translated into the target language must be a comparable rendition of the IEP in English and not a partial translation or summary of the IEP in English.
> (2) For purposes of this subsection, an audio recording of the student's IEP translated into Spanish or the parent's native language means that all of the content in the student's IEP in English is orally translated into the target language and recorded with an audio device. A school district is not prohibited from providing the parent with an audio recording of an ARD committee meeting at which the parent was assisted by an interpreter as long as the audio recording provided to the parent contains an oral translation into the target language of all of the content in the student's IEP in English.
> (3) If a parent's native language is not a written language, the school district must take steps to ensure that the student's IEP is translated orally or by other means to the parent in his or her native language or other mode of communication.
> (4) Under 34 CFR, §300.322(f), a school district must give a parent a written copy of the student's IEP at no cost to the parent. A school district meets this requirement by providing a parent with a written copy of the student's IEP in English or by providing a parent with a written translation of the student's IEP in the parent's native language in accordance with paragraph (1) of this subsection."

**This is OBL-021 — verified.** Spanish is mandatory (written copy OR audio recording); other languages get good-faith effort.

**Operative text — transfer student (s):**

§89.1055(s) governs in-state and out-of-state transfers, with a 20-school-day window for the new district to adopt-or-develop a new IEP after verification.

### §89.1056 — Transfer of Assistive Technology Devices

Procedural rules for ATD transfers under TEC §30.0015.

### §89.1065 — Extended School Year Services

**Operative text — ESY scope:**

> "Extended school year (ESY) services are defined as individualized instructional programs beyond the regular school year for eligible students with disabilities."

ARD-determined; no categorical exclusion; loss-of-critical-skill standard. Period of recoupment must not exceed 8 weeks.

### §89.1070 — Graduation Requirements

**Operative text — graduation pathways (b):**

§89.1070(b)(1) covers state-standards mastery + Foundation High School Program + EOC assessments;
(b)(2) covers cases where ARD determines satisfactory EOC performance not required;
(b)(3) covers Foundation HSP with modified curriculum + (A) full-time employment OR (B) demonstrated employability OR (C) access to other public-entity services.

**Summary of academic achievement & functional performance (g)–(h):** must be provided prior to exit, including postsecondary-goal recommendations.

**Post-graduation services (k):** ARD must reconsider services upon request if student remains age-eligible.

### §89.1075 — General Program Requirements and Local District Procedures

**Anchors:** OBL-027 (teacher access to IEP), OBL-028 (teacher informed of responsibilities), OBL-014 (PWN content), transition designee role.

**Operative text — teacher knowledge (d):**

> "(d) Each school district must ensure that each teacher who provides instruction to a student with disabilities:
> (1) has access to relevant sections of the student's current IEP;
> (2) is informed of the teacher's specific responsibilities related to implementation of the IEP, such as goals and objectives, and of needed accommodations, modifications, and supports for the student; and
> (3) has an opportunity to request assistance regarding implementation of the student's IEP."

**This is OBL-027 + OBL-028 — verified.** Maps to the prototype's `MUST_BE_INFORMED_OF` edge predicate and the `IEP distribution acknowledgment` workflow.

**Operative text — PWN 5-school-day rule (h):**

> "(h) Whenever a school district proposes or refuses to initiate or change the identification, evaluation, or educational placement of a student or the provision of a free appropriate public education to the student, the school district must provide prior written notice as required in 34 CFR, §300.503, including providing the notice in the parent's native language or other mode of communication. This notice must be provided to the parent at least five school days before the school district proposes or refuses the action unless the parent agrees to a shorter timeframe."

**Operative text — transition designee (i):**

> "(i) The transition and employment designee required of each school district or shared services arrangement by TEC, §29.011, must complete the required training as developed by the commissioner of education and provide information about transition requirements and coordination among parents, students, and appropriate state agencies to ensure that school staff can communicate and collaborate effectively."

**This confirms the `transition_designee` value in `roleTypeEnum`.**

### §89.1085 — Referral for the Texas School for the Blind and Visually Impaired and the Texas School for the Deaf Services

**Reconciliation note.** The original obligations.md cited §89.1085 as the source of the **triennial reevaluation** rule (OBL-005). The actual §89.1085 governs **TSBVI/TSD placement** — not reevaluation. The triennial reeval rule lives **only in federal 34 CFR §300.303**, not in Texas-specific admin code. OBL-005's citation should be updated to drop the 19 TAC §89.1085 reference.

### §89.1092 — Contracting for Nonpublic Residential Placements

ARD-determined residential FAPE placement; 30-calendar-day TEA notification; approval procedures.

### §89.1094 — Contracting for Nonpublic or Non-District Operated Day Placements

ARD-determined day FAPE placement; similar approval procedures.

### §89.1096 — Services for Students Placed by Parents in Private Schools

Procedures for parentally-placed private-school students with disabilities.

### §89.1131 — Personnel Qualifications

Certification, endorsement, and licensing requirements for SPED, related-service, and paraprofessional personnel. Interpreter for deaf students must be certified (Registry of Interpreters for the Deaf or Texas Board for Evaluation of Interpreters).

### Division 7 (§89.1150 – §89.1197) — Dispute Resolution

Anchors due-process hearings, mediation, complaints, and IEP facilitation. Key timelines:
- §89.1151(c): 2-year statute of limitations for due-process hearing requests (post-September 2022)
- §89.1183(a): resolution meeting within 15 calendar days
- §89.1185(l): hearing-officer final decision within 45 calendar days post-resolution period
- §89.1191(1): expedited due-process hearing within 20 school days of request
- §89.1195(e)(4): TEA has 60 calendar days for complaint investigation

## Obligations promoted to verified-against-primary

The following obligations are promoted from `extracted` (or partially verified) to **verified-against-primary** with the operative quote pinpoint citations above:

| OBL | §-pinpoint | Status before | Status after |
| --- | --- | --- | --- |
| OBL-001 | §89.1011(d)(1) | extracted | verified-against-primary |
| OBL-002 | §89.1011(g) | extracted | verified-against-primary |
| OBL-007 | §89.1050(d) | extracted (cited §89.1045 — incorrect) | verified-against-primary |
| OBL-010 | §89.1050(d) | partially verified | verified-against-primary |
| OBL-014 | §89.1050(g) / §89.1075(h) | verified-federal | verified-against-primary (state) |
| OBL-018 | §89.1049 + §89.1055(n) | extracted | verified-against-primary |
| OBL-019 | §89.1055(p) (NOT §89.1050) | extracted | verified-against-primary |
| OBL-021 | §89.1055(r) | extracted | verified-against-primary |
| OBL-025 | §89.1055(g) | verified (parenthetical pending) | verified-against-primary |
| OBL-027 | §89.1075(d)(1) | extracted | verified-against-primary |
| OBL-028 | §89.1075(d)(2) | extracted | verified-against-primary |
| OBL-037 | §89.1055(q)(2) | extracted | verified-against-primary |
| OBL-038 | §89.1055(q)(3) | extracted | verified-against-primary |
| OBL-061 | §89.1053(e)(1)-(5) | extracted | verified-against-primary |

## Ambiguities resolved

- **AMB-005** (autism supplement scope): closed. §89.1055(g) lists 11 specific strategies; subsection (h) requires statement-of-not-needed if any not addressed.
- **AMB-009** (transition issue count): partially resolved. §89.1055(k) has 6 categories (some with sub-items); §89.1055(l) adds 2 more; total operative items ≈ 8 once (k)(6) sub-items are counted separately. Reconcile against TEC §29.011 in TEC-Ch29 source note for the full picture.
- **AMB-012** ("reasonable time" for PWN/ARD notice): closed. Operationalized as **5 school days** per §89.1050(d), (g) and §89.1075(h). For parental FIIE request, **15 school days** per §89.1011(b).
- **AMB-015** (Texas age-of-majority + supported decision-making): closed. §89.1049(a) and §89.1055(k)(6)(B), (n)(1)(B) explicitly reference **Texas Estates Code Chapter 1357** as the supported-decision-making framework. Post-18 notice goes to both adult student and parent per §89.1049(a) and (c).

## Reconciliation findings for the prototype

These are primary-text-vs-implementation deltas the iep-case-management prototype must fix per the user's fix-as-we-go directive:

1. **FIIE absence-extension formula bug.** [src/lib/deadlines/timelines.ts `TIMELINE_OBL_001_FIIE`](../../../../prototypes/iep-case-management/src/lib/deadlines/timelines.ts) currently extends by `absences - 3` when absences > 3. The primary text (§89.1011(d)(1)) extends by the **full absence count** when absences ≥ 3. Update the calculator and the test fixture.

2. **OBL-007 citation update.** The prototype's deadline catalog cites `pending 19 TAC §89.1045`. The correct citation is **§89.1050(d)** and **§89.1075(h)**. §89.1045 does not exist.

3. **OBL-019 citation update.** The prototype's deadline catalog cites `pending 19 TAC §89.1050`. The correct citation is **§89.1055(p)(1)**. The 10-school-day recess is in the IEP section, not the ARD section.

4. **Restraint notification — two-event split.** [src/lib/machines/discipline.ts](../../../../prototypes/iep-case-management/src/lib/machines/discipline.ts) records a single `parentNotifiedAt` for restraint events. §89.1053(e)(2)–(3) requires **two** distinct events: (a) good-faith verbal notification same day, and (b) written notification within one school day. Restructure the restraint sub-event to capture both.

5. **OBL-005 citation correction.** Triennial reevaluation is grounded only in **federal 34 CFR §300.303**. The Texas-specific anchor (§89.1085) cited in the original obligation document points to a different rule (TSBVI/TSD referral). Update the obligation tuple to drop the 19 TAC §89.1085 reference.

6. **ARD recess danger/expulsion carve-out.** §89.1055(p)(1) excludes the recess opportunity "when the student's presence on the campus presents a danger of physical harm... or when the student has committed an expellable offense." Verify the ARD lifecycle machine encodes this; if not, add a guard.

7. **Recordkeeping (e)(5) audit shape.** The 11-item restraint-documentation requirement at §89.1053(e)(5) should match the discipline machine's `restraintEvents[]` metadata schema. Surface missing fields as validator errors at write-time.

## Status fields the workspace controls

- **corpus-inventory.md:** flip the entry for "19 TAC §89 Subchapter AA" from `located` to `noted-against-primary` with this analytical note as the artifact.
- **obligations.md:** flip the OBL statuses per the table above and add `§-pinpoint:` lines to the citation fields.
- **ambiguity-resolution-log.md:** add AMB-005, AMB-009 (partial), AMB-012, AMB-015 resolutions with this note as the resolution source.

## What this note does NOT cover

- §89.1011's interplay with TEC §29.004 (already verified separately in [tec-ch29.md](../texas-statute/tec-ch29.md))
- Restraint reporting/aggregation (covered in §89.1053(k) but operationally lives in TEA data system, not the per-student record)
- Funding mechanics (§89.1121–§89.1127) — out of scope for this prototype
- Personnel qualifications (§89.1131) — affects HR, not case management
- Dispute resolution (Division 7) — affects compliance-officer workflow, not the per-student IEP record
