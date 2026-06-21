# Corpus Inventory

The full known source list, organized by authority layer per [methodology.md](methodology.md#source-authority-hierarchy). Status values:

- `unknown` — referenced somewhere but not yet located
- `located` — URL or copy found
- `fetched` — local copy obtained
- `analyzed` — per-source note in [sources/](sources/) complete
- `superseded` — replaced by a newer version

This inventory will grow. Sources discovered while analyzing other sources are added to the appropriate layer.

---

## Layer 1: Federal statute

### IDEA Part B — Individuals with Disabilities Education Act

- **20 U.S.C. §§ 1400–1419** — IDEA Part B, the operative statute for school-age special education.
- URL: https://sites.ed.gov/idea/statute-chapter-33
- Type: statute
- Status: `located`
- Relevance: high — foundational

### Section 504 of the Rehabilitation Act of 1973

- **29 U.S.C. § 794** — non-discrimination based on disability for entities receiving federal funds (which includes every public school).
- URL: https://www.dol.gov/agencies/oasam/centers-offices/civil-rights-center/statutes/section-504-rehabilitation-act-of-1973
- Type: statute
- Status: `located`
- Relevance: high — 504-only students sit in the same caseload

### Americans with Disabilities Act Title II

- **42 U.S.C. §§ 12131–12165** — public-entity non-discrimination, including school districts.
- URL: https://www.ada.gov/law-and-regs/ada/
- Type: statute
- Status: `located`
- Relevance: medium — primarily relevant via the 2024 DOJ Title II accessibility rule (Layer 2 below)

### FERPA — Family Educational Rights and Privacy Act

- **20 U.S.C. § 1232g** — student-records privacy.
- URL: https://www2.ed.gov/policy/gen/guid/fpco/ferpa/index.html
- Type: statute
- Status: `located`
- Relevance: high — student data, audit trail, parent access

### ESSA — Every Student Succeeds Act (relevant SWD provisions)

- **20 U.S.C. § 6311 et seq.** (Title I accountability)
- Relevance to case management: SWD subgroup accountability, 1.0% cap on alternate-assessment participation
- URL: https://www2.ed.gov/policy/elsec/leg/essa/index.html
- Type: statute
- Status: `located`
- Relevance: medium

### McKinney-Vento Homeless Assistance Act (SWD intersection)

- **42 U.S.C. § 11431 et seq.** — applies to enrolled students with disabilities who are homeless
- URL: https://nche.ed.gov/legislation/mckinney-vento/
- Type: statute
- Status: `located`
- Relevance: low-to-medium — affects records-transfer timeline and surrogate parent assignment

---

## Layer 2: Federal regulations

### 34 CFR Part 300 — IDEA Part B regulations

- **The implementing regulations for IDEA.** The most-cited body of rules for school-age SPED.
- URL: https://www.ecfr.gov/current/title-34/subtitle-B/chapter-III/part-300
- IDEA.gov-curated index: https://sites.ed.gov/idea/regs/b/
- Type: regulation
- Status: `located`
- Relevance: high — foundational

Key subparts:

- Subpart A — General (300.1–300.45) — definitions
- Subpart B — State Eligibility (300.100–300.199)
- Subpart C — Local Educational Agency Eligibility (300.200–300.230)
- Subpart D — Evaluations, Eligibility Determinations, IEPs, Educational Placements (300.300–300.328) — **core for case management**
- Subpart E — Procedural Safeguards (300.500–300.537) — consent, PWN, due process
- Subpart F — Monitoring, Enforcement, Confidentiality (300.600–300.628)
- Subpart G — Authorization, Allotment, Use of Funds (300.700–300.756)
- Subpart H — Preschool Grants for Children with Disabilities (300.800–300.818)

Specific sections we'll deep-dive (analytical notes pending):

| Section | Topic |
| --- | --- |
| 300.8 | Child with a disability — eligibility categories |
| 300.30 | Parent definition |
| 300.34 | Related services |
| 300.39 | Special education definition |
| 300.43 | Transition services |
| 300.114 | LRE provisions |
| 300.300 | Parental consent |
| 300.301–300.311 | Evaluations and reevaluations |
| 300.320 | Definition of IEP (content) |
| 300.321 | IEP team |
| 300.322 | Parent participation |
| 300.323 | When IEPs must be in effect |
| 300.324 | Development, review, revision of IEP |
| 300.347 | Surrogate parents |
| 300.500–300.502 | General responsibility, opportunity to examine records, IEE |
| 300.503 | Prior Written Notice (PWN) |
| 300.504 | Procedural safeguards notice |
| 300.505–300.518 | Mediation, due process, complaint procedures, stay-put |
| 300.530–300.537 | Discipline |

### 34 CFR Part 99 — FERPA regulations

- URL: https://www.ecfr.gov/current/title-34/subtitle-A/part-99
- Type: regulation
- Status: `located`
- Relevance: high — records of disclosure (§99.32), parent access rights, directory information

### 34 CFR Part 104 — Section 504 regulations

- URL: https://www.ecfr.gov/current/title-34/subtitle-B/chapter-I/part-104
- Type: regulation
- Status: `located`
- Relevance: high — 504 student handling

### 28 CFR Part 35 — ADA Title II regulations (DOJ)

- **2024 final rule** on web and mobile accessibility: requires WCAG 2.1 AA for state/local government entities including schools.
- URL: https://www.ada.gov/law-and-regs/regulations/title-ii-2010-regulations/
- 2024 rule: https://www.ada.gov/law-and-regs/regulations/title-ii-final-rule/
- Type: regulation
- Status: `located`
- Relevance: high — accessibility floor for the product itself

---

## Layer 3: Federal sub-regulatory guidance

### OSEP — Office of Special Education Programs

- Policy letters: https://sites.ed.gov/idea/policy/
- Dear Colleague letters: various dates; key ones include the 2017 letter post-Endrew F. clarifying the appropriate-progress standard
- Q&A documents:
  - Q&A on Endrew F. (2017)
  - Q&A on Serving Children with Disabilities Placed by Their Parents in Private Schools
  - Q&A on RTI / MTSS and Specific Learning Disabilities
  - Others — see https://sites.ed.gov/idea/topic-areas/
- Status: `located`
- Relevance: high — courts give OSEP guidance significant weight

### IDEA.gov regulations index

- URL: https://sites.ed.gov/idea/regs/b/
- Type: navigational
- Status: `located`
- Relevance: high — single-source organized view of Part B regs by subpart

### OSEP State Performance Plan / Annual Performance Report (SPP/APR)

- Indicator framework that drives state monitoring; many TEA monitoring activities map to SPP indicators
- URL: https://sites.ed.gov/idea/data/state-level-data-files/
- Status: `located`
- Relevance: medium — defines what TEA monitors against

### OCR — Office for Civil Rights

- Resolution agreements and Dear Colleague letters under Section 504 and Title II
- URL: https://www2.ed.gov/about/offices/list/ocr/
- Status: `located`
- Relevance: medium — surfaces patterns of district failure

---

## Layer 4: Texas statute

### Texas Education Code Chapter 29 — Educational Programs

- Subchapter A: Special Education Program (§§ 29.001–29.022)
- §29.001 — statewide design for SPED
- §29.003 — eligibility for SPED services
- §29.004 — FIIE timeline (45 school days; codified in statute, not just rule)
- §29.005 — IEP team and content
- §29.010 — compliance, monitoring, sanctions
- §29.011 — transition planning
- §29.0111 — beginning at age 14
- §29.013 — nonpublic placement
- §29.018 — bilingual special education
- URL: https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm
- Status: `located`
- Relevance: high — Texas-specific timelines and structure

### Texas Education Code Chapter 30 — State and Regional Educational Services for Children with Disabilities

- TSBVI, TSD, regional day school programs, etc.
- URL: https://statutes.capitol.texas.gov/Docs/ED/htm/ED.30.htm
- Status: `located`
- Relevance: low-to-medium — narrow population

### Texas Education Code Chapter 38 — Health and Safety (relevant sections)

- §38.0151 — concussion management (intersects with SPED for some students)
- §38.003 — dyslexia screening (intersects with SLD eligibility)
- URL: https://statutes.capitol.texas.gov/Docs/ED/htm/ED.38.htm
- Status: `located`
- Relevance: medium

---

## Layer 5: Texas administrative code

### 19 TAC Chapter 89 — Adaptations for Special Populations

- Subchapter AA — Commissioner's Rules Concerning Special Education Services (§§ 89.1001–89.1197) — **the core Texas SPED rule set**
- Subchapter BB — Commissioner's Rules Concerning Discipline — **DOES NOT EXIST in current 19 TAC §89.** Subchapter BB is actually "State Plan for Educating Emergent Bilingual Students" per TEA's 2026-05-11 directory. Discipline rules are embedded within Subchapter AA (§89.1052 JJAEP, §89.1053 restraint).
- Canonical URL: <https://tea.texas.gov/about-tea/laws-and-rules/texas-administrative-code/19-tac-chapter-89>
- PDF (cached): [sources/texas-admin-code/19tac-ch89-subchapter-aa.pdf](sources/texas-admin-code/19tac-ch89-subchapter-aa.pdf) (682 KB, 70 pages, April 2026 Update)
- Status: **`noted-against-primary`** (2026-05-11) — see [sources/texas-admin-code/19tac-ch89-subchapter-aa.md](sources/texas-admin-code/19tac-ch89-subchapter-aa.md) for verbatim per-section extraction.
- Relevance: high — Texas-specific operating rules

Section deep-dive index (operative text retrieved 2026-05-11):

| Section | Topic | Status |
| --- | --- | --- |
| 89.1001 | Scope and Applicability | extracted |
| 89.1005 | Instructional Arrangements and Settings | extracted (anchor for AMB-003) |
| 89.1011 | Full Individual and Initial Evaluation (FIIE) — 45-school-day timeline + 30-cal-day post-FIE ARD | **verified-against-primary** (anchors OBL-001, OBL-002) |
| 89.1035 | Age Ranges for Student Eligibility | extracted |
| 89.1040 | Eligibility Criteria (14 categories incl. dyslexia/dysgraphia in (c)(9)) | extracted |
| 89.1047 | Foster-care + surrogate-parent procedures | **verified-against-primary** (anchors §300.519 selection validators) |
| 89.1049 | Parental Rights Regarding Adult Students | **verified-against-primary** (anchors OBL-018, AMB-015) |
| 89.1050 | ARD Committee composition + 5-school-day notice + PWN lead time | **verified-against-primary** (anchors OBL-007, OBL-014, AMB-012) |
| 89.1052 | Discretionary Placements in JJAEP | extracted |
| 89.1053 | Procedures for Use of Restraint and Time-Out | **verified-against-primary** (anchors OBL-061) |
| 89.1055 | Content of the IEP — measurable annual goals + autism 11 strategies + 10-school-day recess + Spanish translation + IEP signature/agreement requirements | **verified-against-primary** (anchors OBL-019, OBL-021, OBL-025, OBL-037, OBL-038; closes AMB-005, AMB-010) |
| 89.1056 | Transfer of Assistive Technology Devices | extracted |
| 89.1065 | Extended School Year Services (ESY) | extracted |
| 89.1070 | Graduation Requirements | extracted |
| 89.1075 | General Program Requirements (teacher knowledge of IEP; 5-school-day PWN; transition designee) | **verified-against-primary** (anchors OBL-028) |
| 89.1076 | TEA Interventions and Sanctions | extracted |
| 89.1080 | Regional Day School Program for the Deaf | extracted |
| 89.1085 | Referral for TSBVI/TSD Services (NOT reevaluation, contra original obligations.md) | extracted |
| 89.1090 | Transportation for TSBVI/TSD-placed students | extracted |
| 89.1092 | Contracting for Nonpublic Residential Placements | extracted |
| 89.1094 | Contracting for Nonpublic / Non-District Operated Day Placements | extracted |
| 89.1096 | Services for Students Placed by Parents in Private Schools | extracted |
| 89.1100, 89.1115 | Inter-agency MOUs (Division 3) | extracted |
| 89.1121–89.1127 | SPED funding (Division 4) | extracted |
| 89.1131 | Personnel Qualifications | extracted |
| 89.1141 | ESC Regional SPED Leadership | extracted |
| 89.1150–89.1197 | Dispute Resolution (Division 7) | extracted |

### 19 TAC Chapter 101 — Assessment

- STAAR, STAAR Alt-2 administration rules
- URL: https://texreg.sos.state.tx.us/public/readtac$ext.ViewTAC?tac_view=5&ti=19&pt=2&ch=101
- Status: `located`
- Relevance: medium — assessment context for SWD

### 19 TAC Chapter 102 — Educational Programs

- URL: https://texreg.sos.state.tx.us/public/readtac$ext.ViewTAC?tac_view=5&ti=19&pt=2&ch=102
- Status: `located`
- Relevance: low

---

## Layer 6: TEA technical assistance and educator guidance

### TEA — Texas Education Agency

- Special Education home: https://tea.texas.gov/academics/special-student-populations/special-education

#### Currently in scope for analysis

| Source | URL | Status |
| --- | --- | --- |
| **IEP Development Technical Assistance Guide (July 2020)** | https://texasprojectfirst.org/wp-content/uploads/2022/12/FinalAccessibleIEPDevelopment-July-2020_website_locked-1.pdf | **in progress — first deep-pass** |
| ARD Committee Requirements (TAA Letter) | https://tea.texas.gov/about-tea/news-and-multimedia/correspondence/taa-letters/admission-review-and-dismissal-ard-committee-requirements | `located` |
| Review of Existing Evaluation Data FAQ | https://teadev.tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/state-guidance/review-of-existing-evaluation-data-frequently-asked-questions | `located` |
| Goals, Accommodations, and Modifications (PDF, 2020-10) | https://tea.texas.gov/academics/special-student-populations/special-education/goals-accommodations-and-modifications-final-10-20-20-pdfaccessible.pdf | `located` |
| STAAR Alternate 2 Educator Guide (2025–2026) | https://tea.texas.gov/student-assessment/test-administration/staar-alt2-educator-guide.pdf | `located` |
| TEA Dyslexia Handbook | URL TBD — verify current edition | `unknown` |
| TEA Significant Cognitive Disability Guidance | URL TBD | `unknown` |
| TEA Special Education Monitoring Indicators / SPP-APR | URL TBD | `unknown` |
| TEA TAA Letters archive | https://tea.texas.gov/about-tea/news-and-multimedia/correspondence/taa-letters | `located` |
| TEA Special Education Director correspondence | URL TBD | `unknown` |

---

## Layer 7: Texas SPED Support (TEA-funded TA network)

- Portal: https://spedsupport.tea.texas.gov/

| Source | URL | Status |
| --- | --- | --- |
| FIIE Timeline and FAQ | https://spedsupport.tea.texas.gov/resource-library/special-education-full-and-individual-initial-evaluation-fiie-timeline-and | `located` |
| IEP Overview (TA Guide) | https://spedsupport.tea.texas.gov/resource-library/ta-guide-iep-development/iep-overview | `located` |
| Show Me — Data Collection | https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection | `located` |
| Show Me — Trial-by-Trial Recording | https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection-trial-trial-recording | `located` |
| Show Me — A-B-C Recording | https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection-b-c-recording | `located` |
| Show Me — Duration Recording | https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection-duration-recording | `located` |
| Show Me — Frequency Recording | https://spedsupport.tea.texas.gov/resource-library/data-collection-and-progress-monitoring/data-collection-frequency-recording | `located` |
| Show Me — Task Analysis | https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection-task-analysis | `located` |
| TIER Progress Monitoring Tool | https://spedsupport.tea.texas.gov/resource-library/data-collection-and-progress-monitoring/tier-progress-monitoring-tool | `located` |
| Mathematics Progress Monitoring Measures | https://spedsupport.tea.texas.gov/resource-library/data-collection-and-progress-monitoring/mathematics-progress-monitoring-measures | `located` |
| Q&A IEP Measurable Annual Goals (PDF) | https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf | `located` |
| Standards-Based IEP Process Training (2025–2026) | https://spedsupport.tea.texas.gov/learning-library/new-special-education-teacher-toolkit/standards-based-individualized-education | `located` |
| IEP Quality and Rigor Rubric (PDF) | https://spedsupport.tea.texas.gov/sites/default/files/2023-07/iep_quality_and_rigor_rubric.pdf | `located` |
| Writing Appropriate Measurable Postsecondary Goals | https://spedsupport.tea.texas.gov/learning-library/writing-appropriate-measurable-postsecondary-goals | `located` |
| New Special Education Teacher Toolkit (Q&A — IEP) | https://spedsupport.tea.texas.gov/resource-library/new-special-education-teacher-toolkit/question-and-answer-individualized-education | `located` |

---

## Layer 8: ESC region materials

### ESC18 Special Education Framework (the heavyweight)

- A regulation-by-regulation index of Texas SPED rules; deep linking from TEA guidance
- Landing: http://fw.esc18.net/Display/Webforms/ESC18-FW-Landingpage.aspx
- Each rule has its own Citation, Summary, and Glossary pages keyed by ID
- Status: `located` — 175 distinct URLs referenced from the TEA IEP Development PDF
- Relevance: high — provides the citation backbone for every TEA recommendation

### Region 1 ESC

- Four Elements (timeframe, conditions, behavior, criterion) PDF: https://apps.esc1.net/ProfessionalDevelopment/uploads/WKDocs/55585/16%20FourElements.pdf
- Status: `located`

### Region 4, Region 10, Region 13, Region 20 SPED resources

- URL TBD per region
- Status: `unknown`
- Relevance: medium — regional variation in monitoring practice

---

## Layer 9: Court precedent

### U.S. Supreme Court — IDEA cases

| Case | Year | Holding | Status |
| --- | --- | --- | --- |
| Board of Education v. Rowley | 1982 | Two-part FAPE inquiry: procedural compliance + reasonably calculated to enable educational benefit (rejected "maximum potential") | **`noted-against-primary`** — see [scotus-fape-cases.md](sources/court-precedent/scotus-fape-cases.md) |
| Honig v. Doe | 1988 | Stay-put during discipline + 10-school-day removal baseline + rejection of unilateral exclusion | **`noted-against-primary`** — see [scotus-fape-cases.md](sources/court-precedent/scotus-fape-cases.md) |
| Cedar Rapids v. Garret F. | 1999 | Continuous nursing as a related service | `unknown` (deferred — not load-bearing for v1) |
| Schaffer v. Weast | 2005 | Burden of proof in due process | `unknown` (deferred) |
| Forest Grove v. T.A. | 2009 | Private-placement reimbursement | `unknown` (deferred) |
| Endrew F. v. Douglas County | 2017 | "Reasonably calculated to enable progress appropriate in light of the child's circumstances" — supersedes Rowley's "more than de minimis" floor | **`noted-against-primary`** — see [scotus-fape-cases.md](sources/court-precedent/scotus-fape-cases.md) |
| Fry v. Napoleon | 2017 | IDEA exhaustion under ADA/§504 | `unknown` (deferred) |
| Perez v. Sturgis | 2023 | IDEA exhaustion + ADA damages | `unknown` (deferred) |
| Acheson Hotels v. Laufer | 2023 | Standing (tangential) | n/a |

### 5th Circuit (Texas jurisdiction)

- Cypress-Fairbanks ISD v. Michael F. (1997) — 4-factor Texas test for FAPE, partially superseded by Endrew F.
- Lewisville ISD v. R.S. — pertinent (case TBD on exact citation)
- Houston ISD cases — multiple
- Status: `unknown` — verify citations

---

## Layer 10: Texas SOAH hearing decisions and TEA monitoring

- SOAH special education due-process hearings: https://www.soah.texas.gov/
- TEA state complaint resolutions: URL TBD
- OCR Texas data: https://www2.ed.gov/about/offices/list/ocr/data.html
- Status: `located` — sample for patterns

---

## Layer 11: Parent advocacy

| Source | URL | Status |
| --- | --- | --- |
| Texas Project First | https://texasprojectfirst.org/ | `located` |
| Texas Project First — Goals & Objectives | https://texasprojectfirst.org/goals-objectives/ | `located` |
| Texas Project First — Reevaluation | https://texasprojectfirst.org/reevaluation/ | `located` |
| Partners Resource Network (Texas PTI) | https://prntexas.org/ | `located` |
| PRN — Evaluation and IEP Timelines | https://prntexas.org/evaluation-and-iep-timelines/ | `located` |
| Disability Rights Texas | https://disabilityrightstx.org/ | `located` |
| The Arc of Texas | https://thearcoftexas.org/ | `located` |
| Accessible Education TX — Critical Timelines | https://www.accessible-educationtx.com/post/critical-timelines-every-parent-should-know | `located` |

---

## Layer 12: Academic / research

| Source | URL | Status |
| --- | --- | --- |
| IRIS Center (Vanderbilt Peabody) | https://iris.peabody.vanderbilt.edu/ | `located` |
| IRIS — Challenging, Ambitious, Measurable Annual Goals | https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p07/ | `located` |
| What Works Clearinghouse (WWC) Practice Guides | https://ies.ed.gov/ncee/wwc/PracticeGuides | `located` |
| National Center on Intensive Intervention (NCII) | https://intensiveintervention.org/ | `located` |
| National Center on Educational Outcomes (NCEO) | https://nceo.info/ | `located` |
| PROGRESS Center | https://promotingprogress.org/ | `located` |
| Center on PBIS | https://www.pbis.org/ | `located` |

---

## Layer 13: Competitive products

| Product | Vendor | URL | Status |
| --- | --- | --- | --- |
| Frontline IEP | Frontline Education | https://www.frontlineeducation.com/ | `located` |
| SuccessEd | SuccessEd | https://successed.com/ | `located` |
| GoalView | Public Consulting Group | URL TBD | `unknown` |
| Edupoint Synergy SE | Edupoint | https://www.edupoint.com/Products/Synergy-Education-Platform/Special-Education | `located` |
| PowerSchool Special Programs | PowerSchool | URL TBD | `unknown` |
| Embrace IEP | Embrace | URL TBD | `unknown` |
| SpEd Forms | SpEd Forms | URL TBD | `unknown` |
| TEAMS (legacy TEA tool) | TEA | URL TBD | `unknown` |

For each: surface-area analysis (what they cover), gaps, Texas-specific support, pricing model, customer concentration.

---

## Layer 14: Practitioner voice

- TCASE — Texas Council of Administrators of Special Education: https://www.tcase.org/
- TASEA — Texas Association of Special Education Administrators: URL TBD
- National Association of Special Education Teachers: https://www.naset.org/
- Established SPED practitioner blogs and Reddit threads: r/specialed, r/Teachers, r/TexasTeachers
- Status: `unknown` — sample over time, not exhaustive

---

## Layer 15: Internal prior art

These are not external sources, but they're part of the corpus this research must engage with:

| Source | Path | Type |
| --- | --- | --- |
| Case Management spec | [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md) | author synthesis — starting point |
| Goal Building spec | [temp/texas-funcational-product/goal-building.md](../../temp/texas-funcational-product/goal-building.md) | author synthesis — starting point |
| iep-rights-graph README | [prototypes/iep-rights-graph/README.md](../../prototypes/iep-rights-graph/README.md) | implementation context |
| iep-case-management README | [prototypes/iep-case-management/README.md](../../prototypes/iep-case-management/README.md) | implementation context |
| iep-resource-chat | [prototypes/iep-resource-chat/](../../prototypes/iep-resource-chat/) | citation-first chat agent — future runtime |
| iep-capture-mobile | [prototypes/iep-capture-mobile/](../../prototypes/iep-capture-mobile/) | capture-surface prototype |

---

## Discovery log

When a downstream resource surfaces from analyzing a source, log it here briefly before integrating into the appropriate layer above.

### 2026-05-11 — surfaced from TEA, *Technical Assistance: IEP Development* (July 2020)

One-line per resource: URL · short description · candidate layer.

**Federal — IDEA / OSEP / OSERS / USED (Layer 2 or 3)**

- https://sites.ed.gov/idea/regs/b/a/300.1/a · 34 CFR §300.1(a) deep-link (IDEA Part B purpose) · Layer 2
- https://sites.ed.gov/idea/regs/b/a/300.30 · 34 CFR §300.30 (parent definition) deep-link · Layer 2
- https://sites.ed.gov/idea/regs/b/a/300.34/c/16 · 34 CFR §300.34(c)(16) (transportation as related service) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.106 · 34 CFR §300.106 (ESY) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.107 · 34 CFR §300.107 (nonacademic/extracurricular) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.114 · 34 CFR §300.114 (LRE) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.115 · 34 CFR §300.115 (continuum of placements) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.115/b/2 · 34 CFR §300.115(b)(2) (supplementary services) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.116/d · 34 CFR §300.116(d) (harmful effects) · Layer 2
- https://sites.ed.gov/idea/regs/b/b/300.160 · 34 CFR §300.160 (assessment participation) · Layer 2
- https://sites.ed.gov/idea/regs/b/d/300.320/a/3 · 34 CFR §300.320(a)(3) (progress reporting) · Layer 2
- https://sites.ed.gov/idea/regs/b/d/300.320/b · 34 CFR §300.320(b) (federal transition + transfer of rights) · Layer 2
- https://sites.ed.gov/idea/regs/b/d/300.324/a · 34 CFR §300.324(a) (IEP-team must-consider) · Layer 2
- https://sites.ed.gov/idea/regs/b/d/300.324/a/4 · 34 CFR §300.324(a)(4) (amendment without meeting) · Layer 2
- https://sites.ed.gov/idea/regs/b/d/300.324/b/1/ii · 34 CFR §300.324(b)(1)(ii) (IEP-revision triggers) · Layer 2
- https://sites.ed.gov/idea/files/policy_speced_guid_idea_iep-qa-2010.pdf · OSEP Q&A on IEPs/Reevaluations (2010) · Layer 3
- https://sites.ed.gov/idea/files/OMB_08-0101_Transportation-11-4-09_FINAL.pdf · OSERS Transportation Q&A (Nov 2009) · Layer 3
- https://www2.ed.gov/about/offices/list/osers/transition/products/postsecondary-transition-guide-may-2017.pdf · OSERS Transition Guide (May 2017) · Layer 3
- https://www2.ed.gov/policy/speced/guid/idea/memosdcltrs/guidance-on-fape-11-17-2015.pdf · OSEP DCL on IEP Alignment with State Standards (Nov 2015) · Layer 3
- https://www2.ed.gov/policy/speced/guid/idea/memosdcltrs/preschoollre22912.pdf · OSEP Preschool LRE DCL (Feb 2012) · Layer 3
- https://www2.ed.gov/parents/needs/speced/iepguide/index.html · USED *A Guide to the Individualized Education Program* (parent-facing) · Layer 3
- https://www2.ed.gov/policy/gen/guid/school-discipline/index.html · USED School Climate and Discipline guidance · Layer 3
- https://www.txbehaviorsupport.org/Assets/osep-ebp-classroom-pbis-document-2015(1).pdf · OSEP *Supporting and Responding to Behavior* TA document (hosted on TX behavior-support site) · Layer 3
- https://www.ssa.gov/OP_Home/ssact/title19/1915.htm · Social Security Act §1915 (Medicaid HCBS waivers — transition cross-reference) · Layer 1 (federal statute, adjacent)

**Texas statute (Layer 4)**

- https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm#29.005 · TEC §29.005 (IEP team and content) deep-link · Layer 4
- https://statutes.capitol.texas.gov/Docs/ED/htm/ED.29.htm#29.0051 · TEC §29.0051 (Model IEP Form) deep-link · Layer 4
- https://statutes.capitol.texas.gov/SOTWDocs/ED/htm/ED.30.htm · TEC Ch. 30 (state and regional services) · Layer 4 — already in inventory; this is the SOTW (statutes-of-the-week?) variant URL
- https://statutes.capitol.texas.gov/Docs/ES/htm/ES.1357.htm · Texas Estates Code Ch. 1357 (Supported Decision-Making Agreement Act) · Layer 4 (new statute outside Education Code but in-scope for transition)

**Texas administrative code (Layer 5)**

- https://texreg.sos.state.tx.us/public/readtac$ext.TacPage?...&ch=89&rl=1050 · 19 TAC §89.1050 deep-link (parent copy of IEP rule) · Layer 5 — confirms §89.1050 as primary source for OBL-021
- http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089aa.html#89.1085 · 19 TAC §89.1085 (reevaluation rule) deep-link (legacy host; TEA's anchor likely stale or mistyped for TSBVI/TSD placement) · Layer 5
- http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089d.html · 19 TAC Chapter 89 Subchapter D (legacy host) · Layer 5
- http://ritter.tea.state.tx.us/rules/tac/chapter089/ch089d.html#89.63 · 19 TAC §89.63 (instructional arrangements / funding codes) · Layer 5

**TEA technical assistance and forms (Layer 6) — additions and confirmations**

- https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/iep-model-form · TEA IEP Model Form portal (already named in inventory) · Layer 6
- https://fw.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1511 · TEA IEP Model Form Guidance (Nov 2016, hosted on ESC18 Legal Framework) · Layer 6
- http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1187 · TEA Model IEP Form document (hosted on ESC18 Legal Framework) · Layer 6
- https://tea.texas.gov/sites/default/files/Technical%20Assistance%20-%20Child%20Find%20and%20Evaluation%20-%20June%202020%20Revised%28v5%29.pdf · TEA *Technical Assistance: Child Find and Evaluation* (June 2020) — companion to the IEP Development TA · Layer 6
- https://tea.texas.gov/sites/default/files/Model%20Form%20Notice%20of%20Transfer%20of%20Rights%20and%20Resources_April%202019.pdf · TEA Notice of Transfer of Rights Model Form (April 2019) · Layer 6
- https://tea.texas.gov/sites/default/files/RelatedServicesQADocument.pdf · TEA Related Services for Students with Disabilities Q&A · Layer 6
- https://tea.texas.gov/sites/default/files/SE%20Dispute%20Resolution%20Handbook%20March%202017.pdf · TEA Special Education Dispute Resolution Handbook (March 2017) · Layer 6
- https://tea.texas.gov/sites/default/files/Texas%20Assessment%20Program%20FAQs%2004.04.18.pdf · TEA Texas Assessment Program FAQ (April 2018) · Layer 6
- https://tea.texas.gov/sites/default/files/English%20Learner%20-%20LPAC%20FAQ%2011-08-2019.pdf · TEA English Learner FAQ — LPAC (Nov 2019) · Layer 6
- https://tea.texas.gov/sites/default/files/2018_STAAR-Alt2_Part_Req_FORWEB.pdf · TEA STAAR Alternate 2 Participation Requirements (2018) · Layer 6
- https://tea.texas.gov/sites/default/files/AcceleratedInstructionandInterventionProgramsofInstruction.pdf · TEA Accelerated Instruction and Intensive Programs of Instruction guidance · Layer 6
- https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/state-guidance/secondary-transition-guidance · TEA Secondary Transition Guidance · Layer 6
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/State_Guidance/Graduation_Guidance/ · TEA Graduation Guidance (legacy URL pattern) · Layer 6
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education/Dispute_Resolution · TEA Special Education Dispute Resolution Processes portal · Layer 6
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Nonpublic_Placement_Notification_and_Application · TEA Nonpublic Placement Notification and Application · Layer 6
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Extended_School_Year_Services_for_Students_with_Disabilities/ · TEA ESY services portal · Layer 6 (refines existing inventory entry)
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/State_Guidance/Discipline_and_School_Removals/ · TEA Discipline and School Removals portal · Layer 6
- https://tea.texas.gov/Academics/Special_Student_Populations/Special_Education_SPED/Programs_and_Services/Sensory_Impairments/Sensory_Impairments/ · TEA Sensory Impairments portal · Layer 6
- https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/sensory-impairments/assistive-technology · TEA Assistive Technology page · Layer 6
- https://tea.texas.gov/index2.aspx?id=2147496923 · TEA Guidance Related to ARD Committee and LPAC Collaboration (legacy URL) · Layer 6
- https://tea.texas.gov/student-assessment/testing/student-assessment-overview · TEA Student Assessment portal · Layer 6
- https://tea.texas.gov/student-assessment/testing/student-assessment-overview/accommodation-resources · TEA Student Assessment Accommodation Resources · Layer 6
- https://tea.texas.gov/student-assessment/testing/student-assessment-overview/accommodation-resources/language-proficiency-assessment-committee-resources · TEA LPAC Decision-Making Process for the Texas Assessment Program · Layer 6
- https://tea.texas.gov/student-assessment/testing/staar-alternate/staar-alternate-2-resources · TEA STAAR Alternate 2 Resources · Layer 6
- https://tea.texas.gov/student-assessment/testing/student-assessment-overview/student-success-initiative · TEA Student Success Initiative · Layer 6
- https://tea.texas.gov/student-assessment/testing/telpas/telpas-resources · TEA TELPAS Resources · Layer 6
- https://tea.texas.gov/finance-and-grants/financial-compliance/student-attendance-accounting-handbook · TEA Student Attendance Accounting Handbook (SAAH — instructional-arrangement funding source) · Layer 6
- https://tea.texas.gov/academics/college-career-and-military-prep/career-and-technical-education · TEA Career and Technical Education portal · Layer 6
- https://tea.texas.gov/academics/curriculum-standards/teks/texas-essential-knowledge-and-skills · TEA TEKS portal · Layer 6
- https://tea.texas.gov/academics/early-childhood-education/texas-prekindergarten-guidelines · TEA Texas Prekindergarten Guidelines · Layer 6
- https://tea.texas.gov/academics/special-student-populations/bilingual-esl-education · TEA Bilingual and ESL Education Programs · Layer 6
- https://tea.texas.gov/academics/graduation-information/state-graduation-requirements · TEA State Graduation Requirements · Layer 6
- https://tea.texas.gov/student-assessment/monitoring-and-interventions/program-monitoring-and-interventions/nonpublic-school-monitoring-and-guidance-resources-for-special-education · TEA Special Education in Nonpublic Schools / Approved Process for Private Facilities · Layer 6

**Texas SPED Support / TEA-funded statewide leadership networks (Layer 7) — additions**

- https://childfindtx.tea.texas.gov/ · Child Find, Evaluation, and ARD Supports Network portal · Layer 7
- https://childfindtx.tea.texas.gov/webinars.html · Child Find / Evaluation / ARD Supports Network webinars (incl. ARD 101) · Layer 7
- https://txcan.tea.texas.gov/ · Texas Complex Access Network (TXCAN) portal · Layer 7
- https://txcan.tea.texas.gov/monthly-instructional-guides/september-checklist#writing-a-good-plaafp · TXCAN PLAAFP resource (in monthly instructional guide) · Layer 7
- https://txcan.tea.texas.gov/sites/txcan.tea.texas.gov/files/2020-04/TXCAN_TOT_IEP_Rubric_FINAL-s.pdf · TXCAN IEP Quality and Rigor Rubric (April 2020) — likely an earlier or parallel version of the SPED Support rubric already in inventory · Layer 7
- https://www.inclusionintexas.org/ · Inclusion in Texas Network (TEA-funded statewide inclusion TA) · Layer 7
- https://www.inclusionintexas.org/page/inc.AssistiveTechnology · Inclusion in Texas — Assistive Technology resources · Layer 7
- https://www.inclusionintexas.org/page/inc.Inclusion%20Resources · Inclusion in Texas — Inclusion Resources · Layer 7
- https://www.inclusionintexas.org/upload/page/0195/docs/SDI%20color%20corrected%20508.pdf · Inclusion in Texas — *Specially Designed Instruction: A Resource for Teachers* (508-accessible) · Layer 7
- https://www.txssn.org/ · Texas Sensory Support Network (TXSSN) — sensory leadership TA · Layer 7
- https://www.slsbvitexas.org/ · Texas Sensory Support — Services for the Blind and Visually Impaired · Layer 7
- http://www.txautism.net/ · Texas Statewide Leadership for Autism Training (TSLAT) · Layer 7
- http://www.txautism.net/target · TSLAT TARGET (Texas Autism Resource Guide for Effective Teaching) · Layer 7
- http://www.txautism.net/assets/uploads/docs/Commissioners-Rule-Guidance-2.2015.pdf · TSLAT *Commissioner's Rule Related to Autism Guidance* (Feb 2015) — primary-source-adjacent guidance for the 11-strategy autism supplement · Layer 7
- http://autismcircuit.net/ · Texas Autism Circuit · Layer 7
- https://www.texastransition.org/ · Texas Transition Network · Layer 7
- https://www.texastransition.org/page/transition.educators · Texas Transition — educator/transition-assessment resources · Layer 7
- https://www.spedtex.org/index.cfm/educators-corner/parent-guide-to-ard-process/ · SPEDTex Parent's Guide to the ARD Process (educators-corner URL) · Layer 7
- https://www.spedtex.org/index.cfm/parent-resources/parents-guide-to-the-ard-process/ · SPEDTex Parent's Guide to the ARD Process (parent-resources URL) · Layer 7

**ESC region materials (Layer 8) — additions**

- http://fw.esc18.net/Display/Webforms/ESC18-FW-Landingpage.aspx · ESC18 Legal Framework landing page · Layer 8 (already in inventory; confirming)
- http://framework.esc18.net/display/Webforms/ESC-FW-Glossary.aspx?DT=G&LID=en · ESC18 Legal Framework Glossary · Layer 8
- Multiple ESC18 Legal Framework Citation IDs deep-linked from the TEA guide (231, 246, 482, 3963, 5258, 5444, 5495, 5735, 5868, 5869, 5870, 6055, 6431) and Summary FIDs (109, 115, 116, 117, 119, 120, 130, 132, 146, 147, 190) — Layer 8 (these are deep-links into the Legal Framework rather than standalone resources; capture under the ESC18 entry already in inventory)
- https://projects.esc20.net/page/pgc.Administrators · ESC20 *Progress in the General Curriculum: Administrators Featured Resources (IEPs)* · Layer 8
- https://projects.esc20.net/page/pgc.LRE · ESC20 *Progress in the General Curriculum: Least Restrictive Environment* · Layer 8
- https://projects.esc20.net/upload/page/0194/docs/IEP_Q_and_A_2017.pdf · ESC20 IEP Annual Goal Development Q&A (2017) — version A · Layer 8
- https://projects.esc20.net/upload/page/0096/docs/1%20Individualized_Education_Plan_IEP_Q_and_A_2017.pdf · ESC20 IEP Annual Goal Development Q&A (2017) — version B · Layer 8
- https://projects.esc20.net/upload/page/0102/docs/Least_Restrictive_%20Environment_LRE_Q_and_A_2017.pdf · ESC20 LRE Q&A (2017) · Layer 8
- https://4.files.edl.io/d493/01/04/20/191256-7d87a127-8c87-4618-b304-71e41720e596.pdf · ESC20 *PLAAFP at a Glance* document · Layer 8
- https://txr20.escworks.net/catalog/session.aspx?session_id=59186 · TEA/ESC20 *IEP Goal Development in Texas* training session · Layer 8
- http://acentral.education/ · ESC13 Accommodation Central · Layer 8
- https://ecampus.esc13.net/show_class_info.html?classid=37414 · ESC13 *FBA and BIP Issues and Strategies Course* (TSLAT-affiliated) · Layer 8
- https://www.escweb.net/tx_esc_04/search.aspx?&SearchCriteria=TBSI%20training · ESC4 Texas Behavior Support Initiative (TBSI) modules search · Layer 8

**Federal-funded and academic TA centers (Layer 3 or 12)**

- https://transitionta.org/ · National Technical Assistance Center on Transition (OSEP-funded) · Layer 3
- https://www.cadreworks.org/ · CADRE — Center for Appropriate Dispute Resolution in Special Education (OSEP-funded) · Layer 3
- https://www.cadreworks.org/about-us · CADRE About · Layer 3
- https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q1/p01/ · IRIS Center IEP Module — Overview of High-Quality IEPs (specific page) · Layer 12 (academic; IRIS already in inventory)
- https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p06/ · IRIS Center IEP Module — High-Quality PLAAFP Statements (specific page; "PLAFFP" misspelling in TEA guide) · Layer 12

**Texas state schools and agencies (Layer 4/state-agency-adjacent)**

- https://www.tsbvi.edu/ · Texas School for the Blind and Visually Impaired (TSBVI) · Layer 4 (state-agency-adjacent; TSBVI is statutory under TEC Ch. 30)
- https://www.tsbvi.edu/math/3973-ecc-flyer · TSBVI Expanded Core Curriculum (ECC) flyer · Layer 4
- https://www.tsd.state.tx.us/index.jsp · Texas School for the Deaf (TSD) · Layer 4
- https://twc.texas.gov/ · Texas Workforce Commission · Layer 4 (state agency)
- https://twc.texas.gov/jobseekers/vocational-rehabilitation-youth-students · TWC Vocational Rehabilitation for Youth and Students · Layer 4
- https://hhs.texas.gov/ · Texas Health and Human Services Commission (HHSC) · Layer 4
- https://hhs.texas.gov/services/disability/early-childhood-intervention-services · HHSC Early Childhood Intervention (ECI; IDEA Part C — out of in-product scope but cross-reference target) · Layer 4
- https://hhs.texas.gov/about-hhs/leadership/advisory-committees/texas-autism-council · Texas Council on Autism and PDD (HHSC advisory committee) · Layer 4
- https://www.dshs.state.tx.us/ · Texas Department of State Health Services · Layer 4
- https://crcg.hhs.texas.gov/ · Community Resource Coordination Groups (CRCG) of Texas · Layer 4
- https://www.211texas.org/ · 211 Texas State Services · Layer 4
- https://tarrc.org/index.html · Texas Autism Research and Resource Center (TARRC) · Layer 4 (state-funded research center)

**Contacts**

- mailto:sped@tea.texas.gov · TEA Special Education Division contact email · Layer 6

### 2026-05-11 — surfaced from TEA Model IEP Form (current, Nov-2022-aligned) + Guidance for the IEP Model Form (November 2022)

One-line per resource: URL · short description · candidate layer.

**TEA Model IEP Form set (Layer 6) — primary artifacts retrieved this pass**

- https://tea.texas.gov/academics/special-student-populations/review-and-support/model-iep-form-english.pdf · TEA Model IEP Form (English PDF, current) · Layer 6 — **analyzed**
- https://tea.texas.gov/academics/special-student-populations/special-education/programs-and-services/iep-model-form · TEA Model IEP Form portal page · Layer 6
- https://tea.texas.gov/sites/default/files/model-iep-form-spanish.pdf · TEA Model IEP Form (Spanish PDF, current — referenced in WebSearch result, not fetched this pass) · Layer 6
- https://fw.escapps.net/sites/default/files/custom/directory1/Guidance%20for%20the%20IEP%20Model%20Form.pdf · Guidance for the IEP Model Form (November 2022) · Layer 6 — **analyzed (companion to form)**

**Texas statute (Layer 4) — additions surfaced from Model Form citations**

- https://statutes.capitol.texas.gov/Docs/ED/htm/ED.28.htm#28.0211 · TEC §28.0211 (Accelerated Instruction; amended by HB 4545) · Layer 4
- TEC §29.011 · transition planning, age 14+ Texas trigger · Layer 4 (deep-link in TEC Ch. 29)
- TEC §30.002 · visual impairment, expanded core curriculum, braille presumption · Layer 4 (already in inventory; now confirmed across (c)(4), (e), (f) subsections)

**Texas administrative code (Layer 5) — additions surfaced from Model Form citations**

- 19 TAC §89.1005 · instructional arrangements / length of school day (Model Form Section XII) · Layer 5 — note possible relationship to §89.63 (AMB-003)
- 19 TAC §89.1049(a) · transfer of rights at age of majority (Model Form Section XVIII) · Layer 5
- 19 TAC §89.1055(b), (b)(2), (c), (d), (e)(1)–(11), (f), (g), (h)–(i) · IEP content, ESY, VI supplement, autism 11-strategy supplement, BIP, transition · Layer 5 (multiple sub-citations from Model Form sections)
- 19 TAC §89.1075(e) · general procedural requirements — services frequency/duration/location · Layer 5
- 19 TAC §89.1085(c)(1), (c)(3) · TSBVI/TSD placement supplement (Model Form Section XXIV) · Layer 5 — note: corrects the §89.1085 anchor ambiguity from the July 2020 IEP Development TA
- 19 TAC §89.1092 (residential placement) and §89.1094 (off-campus program placement) · Model Form Section XXIII anchors · Layer 5
- 19 TAC §101.5, §101.1003(b)(c), §101.1005(a)(e) · statewide assessment participation rules (Model Form Section IX) · Layer 5
- 19 TAC §104.1001(f)(5) · Supplemental Accelerated Instruction (HB 4545; Model Form Section XXVI) · Layer 5

**Federal — additions surfaced from Model Form citations**

- 34 CFR §76.731 (EDGAR — records of compliance for LEAs receiving federal funds) · Model Form cover-page disclaimer · Layer 2 — **NEW** discovery, not previously in inventory
- 34 CFR §300.320(a)(6)(i), (ii)(A), (ii)(B) · assessment participation justification + accommodation detail · Layer 2 (already in inventory; sub-citation precision)
- 34 CFR §300.320(b)(1), (b)(2) · federal transition postsecondary goals + courses of study · Layer 2
- 34 CFR §300.320(c) · transfer of rights at age of majority · Layer 2

**Texas Estates Code (Layer 4 — adjacent)**

- Texas Estates Code Ch. 1357 (Supported Decision-Making Agreement Act) · already in inventory from IEP Development TA; reaffirmed by Model Form Sections XVII and XVIII · Layer 4

**ESC18 Legal Framework — additions and confirmations**

- http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1187 · Model IEP Form (ESC18-hosted document handle) · Layer 8 — confirms the document handle
- http://framework.esc18.net/display/Webforms/GetDocument.aspx?DocumentID=1511 · Guidance for the IEP Model Form (ESC18-hosted document handle) · Layer 8 — confirms the document handle, content matches the Nov 2022 PDF retrieved this pass
- https://fw.escapps.net/sites/default/files/custom/directory1/ · ESC18 Legal Framework documents directory (current; replaces older `fw.esc18.net` host for some documents) · Layer 8 — **NEW** host pattern; live documents are now served from `fw.escapps.net`
- https://fw.escapps.net/node/3815 · ESC18 Legal Framework "Rule of Construction" node · Layer 8 — surfaced from WebSearch, not retrieved this pass
- Legal Framework sections referenced by name in Guidance: Annual Goals; Present Levels; Supplementary Aids and Services, Special Education, and Related Services; State and Districtwide Assessments; Least Restrictive Environment; ARD Committee Membership; ARD Committee Meeting; Transition Services; Adult Student and Transfer of Rights; Special Factors—Blind or Visually Impaired; Extended School Year Services; Special Factors—Autism; Placement in a Residential Facility; Discipline—Authority of School Personnel · Layer 8

**Texas Project First / SPEDTex (Layer 11 / 7)**

- https://texasprojectfirst.org/plaafp/ · Texas Project First — PLAAFP resource (cited in Guidance Resources sections II–VIII) · Layer 11 — URL inferred; mentioned by name only in Guidance
- (Multiple Texas Project First references throughout Guidance; URLs not explicit in the source — captured generically against the Layer 11 entry already in inventory)

**UIL (University Interscholastic League — Texas student-activities governance, Layer 4/state-agency-adjacent)**

- UIL · referenced in Guidance Sections X and XI for extracurricular participation · Layer 4 — **NEW**, not previously in inventory; relevant to OBL on equal-extracurricular-opportunity

**HB 4545 / Accelerated Learning Resources (Layer 4/6)**

- House Bill 4545 Overview · referenced in Guidance Section XXVI Resources · Layer 6 — TEA-published HB 4545 explanation
- Accelerated Learning Resources · Guidance Section XXVI Resources · Layer 6 — TEA-published

**Note on URL host:** the November 2022 Guidance for the IEP Model Form is hosted on `fw.escapps.net`, which appears to be the current (post-migration) host for ESC18 Legal Framework documents. The older `fw.esc18.net` and `framework.esc18.net` hosts may be deprecated or redirect-only. This is an updated host pattern relative to the July 2020 IEP Development TA's citations.

### Notes on legacy URL drift

The TEA IEP Development guide is from July 2020. Many TEA URLs in it use legacy patterns (`ritter.tea.state.tx.us`, `WorkArea/linkit.aspx`, `index2.aspx?id=...`). As of 2026 many of these likely 301-redirect to current paths under `tea.texas.gov/academics/...`. Validating live-URL state is deferred to a later resource-health pass.

### Notes on the ESC18 Legal Framework as citation backbone

The TEA IEP Development guide hyperlinks 175+ times into the ESC18 Legal Framework (`framework.esc18.net` / `fw.esc18.net`) for both Summary pages (by FID) and Citation pages (by ID). Treat the Legal Framework as the *citation backbone* behind every TEA recommendation: each Legal Framework Citation page maps a TEA-articulated requirement to its underlying CFR/TAC/TEC primary source. When verifying any TEA-extracted obligation, the Legal Framework Citation page is the quickest path to the primary-source quote.

---

## How this inventory evolves

- Categories are stable. Sources within categories grow as we crawl.
- A source moves from `unknown` → `located` → `fetched` → `analyzed`.
- An analyzed source has a per-source note in [sources/](sources/) and contributes one or more tuples to [obligations.md](obligations.md).
- Periodic audit: pick a random `analyzed` source and re-check its citations against the primary source. Drift kills research credibility.
