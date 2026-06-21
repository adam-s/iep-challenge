# Gaps in Current IEP Software

Date added: 2026-05-08

Status: research note for the IEP differentiation challenge. Source material was supplied in the working thread. Local design-document cross-references are pending verification against the repository docs.

## Executive Summary

Current IEP platforms appear strongest at storing legally required documents and weakest at running the full instructional, collaborative, and compliance workflow around those documents. Across public teacher and parent posts, plus public review-platform comments, the same pain points surfaced repeatedly: rigid step-by-step interfaces, duplicate data entry across disconnected systems, weak native progress monitoring, poor parent-facing access, limited auditability, deadline stress around signatures and reports, and outages or confusing navigation at the worst possible times. The recurring pattern is not a single missing feature. It is workflow fragmentation across drafting, collaboration, service logging, progress evidence, reporting, family communication, and records retrieval.

Official signals point in the same direction. Washington's Office of Superintendent of Public Instruction is explicitly pursuing a statewide, inclusive, data-driven IEP platform because district-by-district systems have produced inconsistent quality, compliance, data visibility, and family engagement. The U.S. Government Accountability Office has documented long-standing administrative burden, progress-documentation burden, reporting pressure, parent-communication challenges, and the need for better school- and district-level disability resource data. The U.S. Department of Education and the U.S. Department of Justice have also raised the bar on language access, student privacy, and web/mobile accessibility. The market implication is that the next strong IEP product has to behave like an interoperable, parent-facing, accessibility-compliant special-education operating system, not just a better form builder.

Cross-reference to the four local design documents could not be completed in a document-specific way during the source run because no retrievable local files or connected sources were available in that environment. Those documents are therefore treated here as unspecified design notes, and every local-document cross-reference is marked pending verification.

## Evidence Base and Assumptions

This report synthesizes a qualitative corpus of public social/forum posts, public product-review excerpts, and official federal, state, and stakeholder-association materials. Frequency estimates in the table below are corpus-based bins rather than market-share estimates:

- Very high: roughly 10 or more distinct mentions or official signals in the reviewed corpus.
- High: roughly 6 to 9 distinct mentions or official signals.
- Medium: roughly 3 to 5 distinct mentions or official signals.
- Low: roughly 1 to 2 distinct mentions or official signals.

The strongest public-user signal came from teacher-facing discussions and review-platform comments. The strongest official signal came from state modernization efforts, federal burden/compliance work, accessibility guidance, language-access guidance, privacy guidance, and interoperability standards.

Assumptions used here are straightforward:

- The four local documents were referenced by the user but were not retrievable in the original research environment.
- The public-user corpus therefore serves as the primary evidence base.
- Family-facing complaints are likely under-sampled because many parent communities are private or closed.
- Public review-platform comments were used qualitatively, as evidence of recurring workflow problems, not as objective product rankings.

## Recurring User Complaints

The most common user complaint cluster is usability plus workflow burden. Teachers describe some platforms as "miserable," overly linear, redundant, hard to navigate, or dependent on prior training to become merely usable. Public review excerpts echo that: users describe frustration with navigation, unintuitive screens, tabs that are hard to use, difficult print behavior, slow support resolution, and time-consuming setup. Separate teacher threads also make clear that even when educators become efficient, IEP writing still absorbs hours because the software burden sits on top of scheduling, data analysis, parent input, and compliance work.

The second cluster is progress monitoring, reporting, and evidence capture. Teachers repeatedly describe spending too much time building goal updates, graphs, and narrative reports, often with everyone using different graphing tools or personal spreadsheets. Other comments show the same fragmentation in service delivery: one parent described a case manager who could not see OT-system logs, while another thread about building new software began from teachers using inconsistent Excel-based workflows. This implies a market gap not merely for "report generation," but for native evidence capture across goals, services, and providers, with enough structure to support both instructional decisions and parent-facing reports.

A third complaint cluster is collaboration and deadline risk. Users ask for more than one person to work on an IEP section at the same time; they complain about last-minute file work because systems go down; they describe e-signature windows that are too short; and they note maintenance or outages without adequate notice. One teacher reported that someone altered a draft IEP before the meeting and the system did not make it easy to see who had accessed the file. Another parent thread describes being told that information was hidden in an attached file and a signature had to be re-entered because the system did not save it. Together, these comments imply weak version control, weak concurrency, and brittle deadline workflows.

The fourth cluster is poor parent-facing experience. Parents and educators describe districts where IEPs are still distributed mainly as paper or email attachments rather than through a useful parent portal. Public review excerpts on parent-facing platform experience say some systems are "not parent friendly," make it unclear whether a step is finished, or hide needed information such as transportation details. Separate parent/teacher threads show uncertainty over parent access to underlying progress data, behavior trackers, and historical records. Social comments do not strongly surface language support on their own, but they do consistently surface the simpler precursor problem: families often cannot easily see what exists, what is complete, or what changed.

A fifth cluster is device and platform mismatch. Public review and forum comments mention weak mobile views, inability to use certain workflows on school-issued devices, lack of app-store distribution, and missing Mac support in some teacher-built tools. That matters because the data collection work often happens in classrooms, therapy sessions, or behavior-support settings, not just at a desk. Platforms that are desktop-only or visually dense on mobile create incentives to keep using paper, Google Forms, or personal spreadsheets.

## Official Stakeholder and Government Signals

Official stakeholder complaints are broader than "this screen is annoying," but they mirror the same root causes. The U.S. Government Accountability Office found in 2016 that educators in focus groups estimated spending roughly one to two hours daily on administrative tasks, with educators especially concerned about monitoring and documenting student progress, local administrators concerned about IEP implementation, and state administrators concerned about federal reporting requirements. More recently, the GAO reported that districts, state agencies, and special-education organizations cited personnel shortages as a key obstacle, while also pointing to insufficient professional-development time, parent-communication challenges, and insufficient collaboration between general and special education staff. The National Association of Elementary School Principals and the Council of Administrators of Special Education also foreground workload, legal defensibility, and administrator preparedness as central implementation problems.

Washington's Office of Superintendent of Public Instruction provides one of the clearest official statements of what is now missing in the market. Its statewide IEP feasibility study says the current decentralized approach has led to inconsistencies in quality, compliance, and family engagement; limited real-time access to actionable data; time-intensive administrative processes; and barriers for multilingual and marginalized families. The same study says students and parents often lack digital tools to view progress or give feedback, educators are burdened by manual workarounds and duplicate entry across disconnected platforms, and administrators lack dashboards and integrated reports. In other words, a state agency is formally documenting the same pain points users report informally.

Official compliance requirements also expand the missing-feature list. The U.S. Department of Justice's web/mobile accessibility rule applies to state and local governments, including public schools, and generally points to WCAG 2.1 AA for websites and mobile apps. The U.S. Department of Education says schools must adequately communicate important information to limited-English-proficient parents in languages they can understand. The Department's student privacy guidance for online educational services emphasizes vendor contracts, data handling, and security obligations. And interoperability standards from NCES CEDS and the Ed-Fi Alliance exist precisely to enable more consistent data exchange and reduce portability problems across systems. Together, those signals mean parent portals cannot be English-only, inaccessible, opaque about privacy, or technically isolated from the rest of the K-12 data ecosystem.

Policy pressure is also increasing over time, which means today's product gaps become tomorrow's procurement failures.

| Year | Signal |
| --- | --- |
| 2016 | GAO says special-education burden reduction is complicated by state/local requirements and reporting pressure. |
| 2024 | GAO says Education lacks enough school- and district-level resource data to fully assess equity and service capacity. |
| 2024 | DOJ updates Title II web/mobile accessibility requirements for public entities. |
| 2025 | Washington publishes statewide IEP feasibility findings centered on consistency, family access, data, and equity. |
| 2026 | Washington adds annual secondary-transition IEP component reporting through EDS. |

That progression shows why procurement and policy documents increasingly ask for accessible portals, real-time analytics, integration, translation, and governance, not just compliant forms.

## Cross-Reference and Top Gap Priorities

Because the four local design documents were not retrievable in the original source run, the table below functions as an external benchmark for cross-reference rather than a verified comparison against those specific notes. If any of these ten capabilities already appear in the local documents, that indicates alignment with market and policy reality. If they do not, those omissions should be treated as likely design gaps.

| Gap | Source types | Frequency estimate | Impact | Suggested fix |
| --- | --- | --- | --- | --- |
| Fragmented data and duplicate entry across systems | Teachers, case managers, administrators, state journey maps, interoperability standards | Very high | Very high | Build a bidirectional API layer and shared student case record that syncs with SIS, assessments, related-service logs, Medicaid, transportation, and state-reporting systems. |
| Weak progress monitoring, service-minute logging, and evidence capture | Teachers, parents, public reviews, state feasibility work | Very high | Very high | Add native data collection, graphing, service-minute tracking, evidence attachments, and auto-generated progress narratives tied directly to goals and services. |
| Usability and training burden | Teachers, admins, school leaders, public reviews | Very high | High | Redesign with role-based views, progressive disclosure, guided onboarding, searchable help, sandbox mode, and workflow telemetry to find confusing screens. |
| Collaboration is brittle across general ed, special ed, providers, and families | Teachers, public reviews, state journey maps, federal stakeholder findings | High | Very high | Enable section-level concurrency, comments, mentions, approvals, structured general-ed/provider input, and pre-meeting parent/student feedback. |
| Parent and student access is weak, especially for multilingual and accessibility needs | Parents, teacher threads, public reviews, OSPI, federal accessibility/language guidance | High | Very high | Ship a first-class family/student portal with translated plain-language views, secure messaging, live progress access, WCAG-compliant web/mobile UX, and student-facing transition/planning features. |
| Compliance workflow still fails at deadlines | Parents, teachers, public reviews, GAO, state reporting requirements | High | Very high | Add a rules engine with preflight validation, deadline calendars, flexible e-sign windows, notice generation, escalation paths, and outage-safe signature workflows. |
| Audit trail, version history, and records retrieval are inadequate | Teachers, parents, FERPA/privacy expectations, records-access threads | Medium | High | Provide immutable who-changed-what history, draft restore, document diffs, download/share logs, file-retention controls, and one-click parent export packages. |
| Reporting, dashboards, and equity oversight are too weak for admins and agencies | Administrators, state agency journey maps, GAO, state reporting programs | High | Very high | Add live dashboards for overdue tasks, compliance health, service delivery, placement/inclusion, staffing, equity, and state/federal submission readiness. |
| Reliability, maintenance communication, and device/mobile support are inconsistent | Teachers, public reviews, classroom-device constraints, accessibility/mobile guidance | High | High | Improve autosave, offline drafts, support for Chromebook/Mac/mobile workflows, status pages, proactive maintenance alerts, and lightweight in-classroom data-entry modes. |
| Customization is costly and instructional flexibility is too low | Admin reviews, teacher posts, state modernization work | High | High | Replace expensive change-order customization with low-code configurable templates, governance-safe district overlays, standards-linked goal libraries, and student-centered plan views that behave like live instructional tools. |

## Product Recommendations

Treat interoperability as the core architecture, not a later integration project. The clearest gap is the split between the IEP document and the rest of the student-support stack. A strong product should maintain one event-driven student case record and sync it to SIS, assessment, therapy, behavior, transportation, Medicaid, and state-reporting systems through standards-aligned APIs. That directly attacks duplicate entry, manual reconciliation, and admin dashboard blind spots.

Make progress monitoring native, continuous, and evidence-backed. Teachers do not need another separate graphing tool or spreadsheet habit. They need fast in-class capture, service-minute logs, provider-specific entries, evidence attachments, automatic graphs, and narrative summaries that can be reused for parent reports, meetings, and compliance checks. This is one of the highest-frequency, highest-impact gaps in the public corpus.

Design the family and student layer as a first-class product surface. Parent-facing access should not be an emailed PDF after the fact. The strongest direction is a portal that is translated, accessible, mobile-friendly, plain-language, and usable by students as well as families. It should show goals, accommodations, upcoming meetings, signature tasks, transition items, and recent progress in a way that supports shared planning rather than last-minute review. That direction is explicitly reinforced by state modernization work and by federal accessibility and language-access expectations.

Build a compliance cockpit with evidence, versioning, and outage resilience. Users are signaling that deadline stress is caused as much by weak workflow controls as by legal complexity. The product should show live compliance status, upcoming deadlines, blocked signatures, missing notices, missing service logs, and unresolved validation issues; it should also preserve immutable audit trails and survive outages with autosave and deferred synchronization.

Prefer low-code configuration and embedded training over expensive professional-services dependence. One public admin review described months-long turnaround and a five-figure customization quote to make document changes; official state work also emphasizes sustained training and long-run operating cost. The better product strategy is governance-safe low-code configuration, district overlays, reusable templates, embedded walkthroughs, and analytics that reveal where users stall. That lowers both vendor support load and district total cost of ownership.

## References

### Primary Citation Links

1. Reddit special education thread: <https://www.reddit.com/r/specialed/comments/wolja7>
2. Washington OSPI statewide IEP legislative report: <https://ospi.k12.wa.us/sites/default/files/2025-07/statewide_iep_legislativereport.pdf>
3. Reddit special education thread: <https://www.reddit.com/r/specialed/comments/1bvu2lk>
4. Reddit Teachers thread on IEP access: <https://www.reddit.com/r/Teachers/comments/162cm3f>
5. G2 Frontline Special Education Management Software reviews: <https://www.g2.com/products/frontline-special-education-management-software/reviews>
6. GAO-16-25, Special Education: State and Local-Imposed Requirements Complicate Federal Efforts to Reduce Administrative Burden: <https://www.gao.gov/products/gao-16-25>
7. ADA.gov small entity compliance guide: <https://www.ada.gov/resources/small-entity-compliance-guide/>
8. Reddit special education thread: <https://www.reddit.com/r/specialed/comments/1rur0lw/please_help_iep/>
9. Reddit special education thread: <https://www.reddit.com/r/specialed/comments/1s63enm/iep_changed/>
10. Reddit special education thread on SEIS availability: <https://www.reddit.com/r/specialed/comments/1gidh7s>
11. G2 PowerSchool Special Programs reviews: <https://www.g2.com/products/powerschool-special-programs/reviews>
12. Reddit special education thread: <https://www.reddit.com/r/specialed/comments/zj377r>

### Additional Scanned Sources

#### Product Review and Market Sources

- PowerSchool Special Programs Reviews 2026 on G2: <https://www.g2.com/products/powerschool-special-programs/reviews>
- PowerSchool Special Programs Spanish reviews on G2: <https://www.g2.com/es/products/powerschool-unified-classroom-special-programs/reviews>
- PowerSchool Special Programs Spanish reviews on G2: <https://www.g2.com/es/products/powerschool-special-programs/reviews>
- SEIS Reviews 2026 on G2: <https://www.g2.com/products/seis/reviews>
- PowerSchool reviews on Trustpilot: <https://www.trustpilot.com/review/powerschool.com>
- Capterra reviews on Trustpilot: <https://www.trustpilot.com/review/www.capterra.com>
- Frontline Insights Platform reviews on Capterra: <https://www.capterra.com/p/195241/Frontline-Education/reviews/>
- Frontline SIS reviews on Capterra: <https://www.capterra.com/p/185773/Frontline-SIS/reviews/>
- EasyIEP on Capterra: <https://www.capterra.com/p/210448/EasyIEP/>
- Capterra home/search: <https://www.capterra.com/>
- CitizenPortal article on PowerSchool Special Programs: <https://citizenportal.ai/articles/5930506/Special-education-staff-report-problems-with-PowerSchool-special-programs-district-asks-state-to-delay-using-its-data-for-funding>
- Statewide Individualized Education Program platform listing on GovTribe: <https://govtribe.com/opportunity/state-local-contract-opportunity/statewide-individualized-education-program-iep-platform-rfpno202620?recommendationType=similar_recommendations>
- RebelEd: <https://rebel-ed.com/>
- Paradigm Pioneers AI IEP Software: <https://www.ppihx.com/ai-iep-software.html>
- OpenEduCat AI-assisted IEP goal generator: <https://openeducat.org/ai/tools/iep-generator/>
- TallyFlex behavior data collection for schools and SPED: <https://tallyflex.com/schools>
- IEP Template: <https://iep-template.com/>
- Starbridge special education student services RFP: <https://starbridge.ai/rfp/special-education-student-services-rfp>
- SPEDfi invoices and contracts: <https://www.spedfi.com/sped-invoices-contracts>

#### Reddit and Social/User Feedback Sources

- IEPs are seen as solutions, not supports and being weaponized against teachers: <https://www.reddit.com/r/Teachers/comments/1r3arcm/ieps_are_seen_as_solutions_not_supports_and_being/>
- SEIS thread: <https://www.reddit.com/r/specialed/comments/1t37nc7/seis/>
- Is SEIS down for anybody else?: <https://www.reddit.com/r/specialed/comments/1gidh7s>
- Parent access to data: <https://www.reddit.com/r/specialed/comments/1segfmc/parent_access_to_data/>
- Historical special education/IEP records: <https://www.reddit.com/r/specialeducation/comments/1l9t1y0>
- Special education/IEP records: <https://www.reddit.com/r/specialed/comments/1l2tv4g>
- IEP access: <https://www.reddit.com/r/Teachers/comments/162cm3f>
- Bluesky profile, Aspire Advocacy: <https://bsky.app/profile/aspireadvocacy.bsky.social>
- Bluesky profile, IEP Navigator: <https://bsky.app/profile/iepnavigator.bsky.social>
- Facebook page, IEP Magister VMT: <https://www.facebook.com/IEPMAGISTERVMT/>

#### Federal and Official Special Education/Data Sources

- IDEA Section 618 Data, U.S. Department of Education: <https://www.ed.gov/data/idea-section-618-data>
- Education Data, U.S. Department of Education: <https://www.ed.gov/topic/education-data>
- OSEP Monitoring, Significant Disproportionality Reporting Under IDEA Part B: <https://www.ed.gov/laws-and-policy/students-disabilities-laws-and-policy/osep-monitoring--significant-disproportionality-reporting-under-idea-part-b>
- Special Education Technical Assistance on State Data Collection: <https://www.ed.gov/grants-and-programs/grants-special-populations/grants-students-disabilities/special-education/special-education-technical-assistance-on-state-data-collection>
- IDEA topic page, U.S. Department of Education: <https://www.ed.gov/topic/idea>
- Individuals with Disabilities Education Act, U.S. Department of Education: <https://www.ed.gov/laws-and-policy/individuals-disabilities/individuals-disabilities-education-act-idea>
- IDEA data site: <https://sites.ed.gov/idea/data/>
- Data Profiles, Department of Education Open Data Platform: <https://data.ed.gov/documentation/idea-section-618-state-level-documentation>
- IDEA Section 618 Data collection: <https://data.ed.gov/collection/idea-section-618-data>
- GAO-16-25: <https://www.gao.gov/products/gao-16-25>
- GAO GGD-82-28: <https://www.gao.gov/products/ggd-82-28>
- GAO-24-106264 PDF: <https://www.gao.gov/assets/880/870315.pdf>
- GAO-05-424: <https://www.gao.gov/products/gao-05-424>
- GAO-24-106264: <https://www.gao.gov/products/gao-24-106264>
- GAO-24-106913: <https://www.gao.gov/products/gao-24-106913>
- GAO-24-106264 highlights PDF: <https://www.gao.gov/assets/gao-24-106264-highlights.pdf>
- GAO K-12 Education topic page: <https://www.gao.gov/k-12-education>

#### Language Access, Accessibility, and Privacy Sources

- Equal Education Opportunities for English Learners, U.S. Department of Education: <https://www.ed.gov/laws-and-policy/civil-rights-laws/race-color-and-national-origin-discrimination/race-color-and-national-origin-discrimination-key-issues/equal-education-opportunities-english>
- Dear Colleague/fact sheet PDF on LEP parents: <https://www.ed.gov/media/document/dcl-factsheet-lep-parents-201501pdf-21484.pdf>
- English Learner Tool Kit, OELA: <https://www.ed.gov/teaching-and-administration/supporting-students/english-learner-tool-kit-oela>
- OCR policy regarding national origin minority students who are limited English proficient: <https://www.ed.gov/about/offices/list/ocr/docs/lau1990_and_1985>
- Title III PDF: <https://www.ed.gov/media/document/title-iiipdf-101164.pdf>
- U.S. Department of Education accessibility statement: <https://www.ed.gov/about/ed-overview/required-notices/website-policies/accessibility-statement>
- Office of Special Education Programs: <https://www.ed.gov/about/ed-offices/osers/osep>
- NCELA school obligations: <https://ncela.ed.gov/school-obligations>
- NCELA family toolkit chapter: <https://ncela.ed.gov/section-family-and-student-rights-2>
- DOJ accessibility archive item: <https://www.justice.gov/archives/opa/pr/justice-department-secures-agreement-improve-web-accessibility-public-transportation-users>
- DOJ final rule blog archive: <https://www.justice.gov/archives/opa/blog/justice-departments-final-rule-improve-web-and-mobile-app-access-people-disabilities>
- DOJ proposed rule release: <https://www.justice.gov/opa/pr/justice-department-advances-proposed-rule-strengthen-web-and-mobile-app-access-people>
- DOJ Civil Rights Division, Disability Rights Section: <https://www.justice.gov/crt/about/drs/>
- ADA.gov small entity compliance guide: <https://www.ada.gov/resources/small-entity-compliance-guide/>
- ADA.gov fact sheet on web rule: <https://www.ada.gov/resources/2024-03-08-web-rule/>
- ADA.gov first steps for web rule compliance: <https://www.ada.gov/resources/web-rule-first-steps/>
- ADA Title II regulations: <https://www.ada.gov/law-and-regs/regulations/title-ii-2010-regulations/>
- U.S. Department of Education OIG accessibility page: <https://oig.ed.gov/accessibility>
- Protecting Student Privacy While Using Online Educational Services: <https://studentprivacy.ed.gov/resources/protecting-student-privacy-while-using-online-educational-services-requirements-and-best>
- Model terms of service for online educational services: <https://studentprivacy.ed.gov/resources/protecting-student-privacy-while-using-online-educational-services-model-terms-service>
- Protecting Student Privacy training page: <https://studentprivacy.ed.gov/training/protecting-student-privacy-while-using-online-educational-services>
- Protecting Student Privacy training, March 2014: <https://studentprivacy.ed.gov/training/protecting-student-privacy-while-using-online-educational-services-march-2014>
- Personally Identifiable Information for Education Records: <https://studentprivacy.ed.gov/content/personally-identifiable-information-education-records>
- Directory Information: <https://studentprivacy.ed.gov/content/directory-information>
- Privacy and Education Technology: <https://studentprivacy.ed.gov/privacy-and-education-technology>
- Protecting Student Privacy PDF: <https://studentprivacy.ed.gov/sites/default/files/training/supporting_materials/Protecting_Student_Privacy_While_Using_Online_Educational_Services_0.pdf>
- Most Requested Documents, Protecting Student Privacy: <https://studentprivacy.ed.gov/most-requested-documents>
- Protecting Student Privacy glossary: <https://studentprivacy.ed.gov/glossary>
- Protecting Student Privacy guidance: <https://studentprivacy.ed.gov/guidance>
- Data Security: K-12 and Higher Education: <https://studentprivacy.ed.gov/data-security-k-12-and-higher-education>
- Data Breach Apocalypse training: <https://studentprivacy.ed.gov/training/data-breach-apocalypse-incident-response-ever-changing-threat-landscape>

#### State and Stakeholder Sources

- Washington OSPI statewide IEP legislative report: <https://ospi.k12.wa.us/sites/default/files/2025-07/statewide_iep_legislativereport.pdf>
- OSPI public notice PDF: <https://ospi.k12.wa.us/sites/default/files/2023-10/publicnotice.pdf>
- OSPI bulletin attachment: <https://ospi.k12.wa.us/sites/default/files/2023-08/bulletin_032-22-attachment_a.pdf>
- OSPI bulletin attachment: <https://ospi.k12.wa.us/sites/default/files/2023-08/attachmenta_bulletin_049-22_0.pdf>
- OSPI template verification report: <https://ospi.k12.wa.us/sites/default/files/2024-01/template-verification-report.pdf>
- OSPI bulletin attachment program descriptions: <https://ospi.k12.wa.us/sites/default/files/2023-08/bulletin_008-23_attachmenta_programdescriptions_0.pdf>
- OSPI bulletin attachment honors award identification: <https://ospi.k12.wa.us/sites/default/files/2023-08/bulletin_013-23_attachment_a.pdf>
- Washington statewide IEP project: <https://ospi.k12.wa.us/student-success/special-education/washingtons-statewide-iep-project>
- OSPI enrollment reporting: <https://ospi.k12.wa.us/policy-funding/school-apportionment/guidance-and-tools/enrollment-reporting>
- OSPI competitive procurements: <https://ospi.k12.wa.us/about-ospi/contracting-ospi/competitive-procurements>
- NAESP, Attract and Keep Staff in Every Situation: <https://www.naesp.org/resource/attract-and-keep-staff-in-every-situation/>
- NAESP, Reducing Special Education Burden PDF: <https://www.naesp.org/sites/default/files/resources/2/Principal/2004/S-Op58.pdf>
- NAESP, Six Essentials for Leading Special Education: <https://www.naesp.org/resource/six-essentials-for-leading-special-education/>
- NAESP, In the Know About IEPs: <https://www.naesp.org/resource/in-the-know-about-ieps/>
- NAESP, UDL in Special Education: <https://www.naesp.org/resource/udl-in-special-education/>
- NAESP, Four Points about Delivering Special Education Instruction: <https://www.naesp.org/resource/4-points-about-delivering-special-education-instruction/>
- NAESP, The Point Person for Special Education: <https://www.naesp.org/resource/the-point-person-for-special-education/>
- NAESP, How to Lead IEP Placement Decisions: <https://www.naesp.org/resource/how-to-lead-iep-placement-decisions/>
- CASE low incidence disabilities series: <https://www.casecec.org/low-incidence-series>
- CASE home: <https://www.casecec.org/>
- CASE publish page: <https://www.casecec.org/publish-with-case>
- CASE defensible IEPs series: <https://www.casecec.org/defensible-ieps-series>
- CASE endorsed products: <https://www.casecec.org/endorsed-products>

#### Interoperability and Data Standards Sources

- NCES Common Education Data Standards: <https://nces.ed.gov/programs/ceds/>
- NCES data collection programs: <https://nces.ed.gov/use-work/data-collection-programs>
- CCD school and district glossary: <https://nces.ed.gov/ccd/commonfiles/glossary.asp>
- Ed-Fi Data Standards: <https://docs.ed-fi.org/reference/data-exchange/data-standard>
- Ed-Fi Data Standard v5: <https://docs.ed-fi.org/reference/data-exchange/data-standard/5/>
- Ed-Fi Data Exchange Standards: <https://docs.ed-fi.org/reference/data-exchange>
- Ed-Fi Data Standard v3: <https://docs.ed-fi.org/reference/data-exchange/data-standard/3/>
- Ed-Fi Data Standard index: <https://docs.ed-fi.org/reference/data-exchange/data-standard/>
- Ed-Fi next data standards: <https://docs.ed-fi.org/reference/data-exchange/data-standard/next>
- Ed-Fi Data Standard v4: <https://docs.ed-fi.org/reference/data-exchange/data-standard/4/>
- Ed-Fi v6.0 whats new: <https://docs.ed-fi.org/reference/data-exchange/data-standard/whats-new/whats-new-v60/>
- Ed-Fi Unifying Data Model getting started: <https://docs.ed-fi.org/reference/data-exchange/udm/getting-started/>
- Ed-Fi Unifying Data Model: <https://docs.ed-fi.org/reference/data-exchange/udm/>
- Ed-Fi XSD guidelines scope: <https://docs.ed-fi.org/reference/data-exchange/xsd-guidelines/scope/>
- About the Ed-Fi Data Standard: <https://docs.ed-fi.org/reference/data-exchange/data-standards/>
- Ed-Fi core concepts: <https://docs.ed-fi.org/reference/data-exchange/udm/getting-started/core-concepts/>
- Ed-Fi v5 StudentSpecialEducationProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v5/test-scenarios/student-special-education-program-association-scenarios>
- Ed-Fi v4 StudentSpecialEducationProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v4/test-scenarios/student-special-education-program-association-scenarios/>
- Ed-Fi special education student count report: <https://docs.ed-fi.org/getting-started/sea-playbook/data-governance/overview-of-ed-fi-data-domains/special-education-student-count-report>
- Ed-Fi v4 StudentProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v4/test-scenarios/student-program-association-scenarios/>
- Ed-Fi v5 StudentProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v5/test-scenarios/student-program-association-scenarios/>
- Ed-Fi v5 StudentCTEProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v5/test-scenarios/student-cte-program-association-scenarios/>
- Ed-Fi v4 StudentCTEProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v4/test-scenarios/student-cte-program-association-scenarios>
- Ed-Fi v5 StudentTitleIPartAProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v5/test-scenarios/student-titlei-parta-program-association-scenarios/>
- Ed-Fi v4 StudentTitleIPartAProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v4/test-scenarios/student-titlei-parta-program-association-scenarios>
- Ed-Fi descriptor guidance: <https://docs.ed-fi.org/reference/data-exchange/technical-articles/descriptor-guidance>
- Ed-Fi v5 StudentLanguageInstructionProgramAssociation scenarios: <https://docs.ed-fi.org/partners/certification/available-certifications/sis-v5/test-scenarios/student-language-instruction-program-association-scenarios/>
- Ed-Fi enumerations/descriptors: <https://docs.ed-fi.org/getting-started/provider-playbook/implementation/ed-fi-api-fundamentals/enumerations-descriptors>

#### ERIC and Historical Literature Sources

- ERIC document PDF: <https://files.eric.ed.gov/fulltext/ED479674.pdf>
- ERIC document PDF: <https://files.eric.ed.gov/fulltext/ED471944.pdf>
- ERIC ED479674: <https://eric.ed.gov/?id=ED479674>
- ERIC ED526876: <https://eric.ed.gov/?id=ED526876>
- ERIC ED572234: <https://eric.ed.gov/?id=ED572234>
- ERIC ED243241: <https://eric.ed.gov/?id=ED243241>
- ERIC ED469294: <https://eric.ed.gov/?id=ED469294>
- ERIC ED426601: <https://eric.ed.gov/?id=ED426601>
- ERIC ED676906: <https://eric.ed.gov/?ff1=lawIndividuals+with+Disabilities+Education+Act+Part+B&id=ED676906&q=disability+AND+study>
- ERIC ED650593: <https://eric.ed.gov/?id=ED650593>
- ERIC ED650593 alternate query: <https://eric.ed.gov/?ff1=lawEducation+for+All+Handicapped+Children+Act&id=ED650593&q=TO>

#### Miscellaneous Search Results Captured in the Source Run

These were present in the scanned-source list but are not treated as core evidence for the analysis.

- Southwest Shelby meeting minutes: <https://www.swshelby.k12.in.us/board/meeting-minutes>
- Southwest Shelby home: <https://www.swshelby.k12.in.us/>
- Westfield Washington student handbook: <https://www.wws.k12.in.us/about-us/policies/student-handbooks/wms-student-handbook>
- North Judson-San Pierre home: <https://www.njsp.k12.in.us/jshs-home>
- Shelbyville Central Schools meeting minutes: <https://www.scs.k12.in.us/index.php?Itemid=28&layout=table&option=com_docman&own=0&slug=minutes&view=list>
- Portage High School: <https://phs.portage.k12.in.us/>
- Zionsville Community Schools: <https://www.zcs.k12.in.us/>
- Manchester Community Schools departments: <https://mcs.k12.in.us/en-US/departments>
- Crawfordsville High School about page: <https://chs.cville.k12.in.us/about-us/about-our-school>
- West Lafayette meetings and info: <https://www.wl.k12.in.us/board/meetings-info>
- Smith-Green Community Schools site map: <https://www.sgcs.k12.in.us/site_map>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLPp-BOczrXuOgLT7LG9dRLLXrh_d_zsVH>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLhTwx94AKNGFNCEppJJibw6RN6yJ5--e1>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLcwOvbQmI56yFs6iQNLJkfY_IkCy_rZ0C>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLQJYtpm_lnZAQEB41Z1fWDXX23V1gxkRF>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLDjrhb7WOuTvzt-iBgam_bNAVe9EpfedP>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLxh36WPI_ETnLdO_cUkARlBxOy3F4ToIK>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLca_7Ys-1Go4GAZnrSv3v5lGezN1ZoFBp>
- YouTube Music playlist: <https://music.youtube.com/playlist?list=PLy172CXwCjrkB7W25198WdwyrIszyWFMF>
- X post: <https://x.com/meoneru/status/2025623367936590049>
- X TeamYouTube post: <https://x.com/TeamYouTube/status/2004565808786063717>
- X post: <https://x.com/emax/status/2039119424117984349>
- X Wes Roth post: <https://x.com/WesRoth/status/2041617190621999186>
- X IEP Peruanos post: <https://x.com/IEPeruanos/status/2040074344228176111>
- X Jon Schwartz post: <https://x.com/j_schwartzz/status/2041207079864828340>
- X IEP NSSCJ Huaraz profile: <https://x.com/nsscjhz>
- X UTOPIA Fiber status post: <https://x.com/UTOPIA_Status/status/2036750366247891067>
- X Chris Lintott post: <https://x.com/chrislintott/status/1790344026748485796>
- X Department of State post: <https://x.com/StateDept/status/2039169424117984349>
- X IEP Nino de Belen profile: <https://x.com/colegionb>
- X Paul Solt post: <https://x.com/PaulSolt/status/2043429897457094677>
- X Statustrust post: <https://x.com/Statustrust_bot/status/2029774777792028715>
- X Snap Finger Click post: <https://x.com/snapfingerclick/status/1981762002985877964>

