# OSPI Statewide IEP Feasibility Study — Summary (April 2025)

> **Scope: WA-specific input, NOT the verdict measure.** This summary is one state's framing of a problem the federal IDEA layer defines for every state. Items here flagged `(WA)` are Washington-only and belong in a state-layer plugin if/when we add WA support. Items NOT flagged `(WA)` describe the federal floor and the cross-state patterns. The verdict-gate in [../CLAUDE.md](../CLAUDE.md) is grounded in **federal IDEA + the five-persona competitor beats**, not in OSPI's wishlist. Use this document as evidence and idea source — never as the bar.

> Source: Washington State OSPI, "Statewide System for Individualized Education Program — Feasibility Study," April 24, 2025. Extracted to /tmp/ospi-iep-feasibility.txt from https://ospi.k12.wa.us/sites/default/files/2025-07/ospi-iep-feasibility-study.pdf. Authors: Brian Christian, Tom Baker, Justin Palmer (ISG consultancy) with OSPI reviewers Dr. Tania May, Dr. Cassie Martin, Eric Thornburgh.

> **Reality-check (2026-05-28).** Evidence/idea-source doc — no build-status claims to drift; still accurate as a pain catalog and backlog. The cross-vendor openings it names (parent portal showing the IEP body, two-way parent feedback, i18n/language access as a document property, bidirectional SIS sync, admin KPI/compliance rollups, goal bank) **remain unbuilt in plugin2** — so this stays a target list, not a record of done work. Source is April 2025; competitor states may have moved. Current engineering direction: [foundation-hardening.md](./foundation-hardening.md).

## 1. Executive summary in our voice

Washington has ~150,000 students on IEPs across 295 LEAs that each pick their own IEP software, SIS, and process. OSPI describes a "patchwork" where IEPs function "more like document repositories than dynamic instructional tools." Parents can't see progress, teachers re-key data and build reports by hand, evaluators are forced into rigid templates, administrators can't get a coherent compliance picture. Federal IDEA sets the floor; Washington (WA) adds timelines, eligibility nuances, and reporting on top; today's tools enforce neither well.

OSPI commissioned ISG to evaluate a single statewide IEP system. The study says yes and recommends RFP. Four viable vendors: PCG (IEP Online incumbent, 83% WA LEAs), PowerSchool, Frontline, Embrace. Four excluded/declined: Infinite Campus (bundle-locked to SIS), SEAS (admits gaps), e-IEP Pro, Edupoint (RFP-only). 7-yr costs: $53M (Embrace, fit 78.1) → $90M (PowerSchool, fit 93.3); PCG at $69M with the top fit 97.1/100.

What's at stake: turning the IEP from a compliance artifact into "a living, actionable document that drives daily teaching & learning strategies" — but only if OSPI gets governance, data migration, SIS integration, and change management right. Risk register: HIGH on SIS inventory gaps, data migration, district-level authority (adoption), vendor dependency, transition disruption. OSPI's path: Center of Excellence (COE), hybrid OSPI/3rd-party/vendor team, phased district-by-district rollout (NOT "big bang"). The study is unsparing: "students & parents, educators, service providers, and administrators are largely unsatisfied"; current systems are "fundamentally misaligned with OSPI's vision."

## 2. The IEP process end-to-end (as OSPI maps it)

OSPI's process map (lines 770–826; Appendix 3411–3438):

1. **Student Information Team (SIT) reviews referral** — gen-ed support team filters academic/behavioral concerns BEFORE the formal special-ed referral. Named as a discrete pre-referral stage.
2. **Transition planning** — listed BEFORE referral. Four distinct transitions, each its own workflow + document graph: IFSP→IEP (Part C to Part B, age 3), district-to-district, out-of-state-to-in-state, to post-secondary life.
3. **Referral** — formal submission by parent, teacher, agency, professional. (WA) Routed to **DCYF (Department of Children, Youth, and Families)** for ages 0–3; to the district for school-age.
4. **Evaluation or reevaluation** — multidisciplinary team incl. parents; reevaluation at minimum every triennial. OSPI: "All referrals require consent, in the form of prior written notice, prior to evaluation" (slightly non-standard PWN-and-consent conflation matching WA practice).
5. **IEP development** — team designs a "measurable and strength-based plan."
6. **Service delivery** — as **Specially Designed Instruction (SDI)** in the **Least Restrictive Environment (LRE)**.
7. **Progress monitoring** — parents receive updates AND provide feedback (two-way named explicitly).
8. **Annual review** — yearly adjustment of goals, services, SDI.
9. **Amendments** — ad-hoc adjustments through service delivery / monitoring / review.

(WA) state-specific layer on federal IDEA: DCYF is the named Part C intake (IDEA doesn't name an agency). LRE framework = **Inclusionary Practices Technical Assistance Network (IPTN)** + **MTSS**. WAC 392-172A defines special-ed state requirements; WAC 180-51 covers IEP-directed graduation pathways; WAC 182-537-0700 = 6-year retention for billed health services. RCW 28A.300.042 requires OSPI monitoring of students with disabilities. Post-secondary transition connects to the (WA) **High School and Beyond Plan (HSBP)** platform.

## 3. Pain points + gaps OSPI documents

### 3a. Case-manager / teacher pain

> "Educators described the systems as lacking core functionality, misaligned with actual process flows, and overly rigid. As a result, they are forced to rely on dozens of manual workarounds, duplicate data entry, and time-intensive report building — often exporting IEP data into other platforms just to complete their core responsibilities." (843–846)

Want "general education milestones and creative goal-banks" but the system lacks "resources & flexibility"; "rigidity in work processes and resistance to IEP customizations"; manual report-building. Frontline customer: smaller districts pay more, customization control sits with vendor. Embrace customer: SIS export back is manual despite "full integration" claim.

### 3b. Family / student pain

> "For Students and parents, access to IEP progress, status, or the ability to provide feedback was reported as virtually nonexistent — a critical gap given OSPI's strategic commitment to empowering student and parent voice in the IEP process." (839–841)

> "Parents often report feeling excluded from the IEP creation process and receive minimal education about their rights and roles as essential members of the IEP team." (305–307)

Failures: poor language translation; no digital portal; "Invited to the IEP process in late stages as a reviewer rather than co-creator"; "Desire to be included more, provide feedback, and see that feedback is incorporated." PowerSchool customer: "no way for parents and parents to interact with the PowerSchool system to provide feedback or collaborate on IEPs." Edupoint customer: "the parent portal is robust, [but] it currently doesn't support IEP documents"; "Edupoint itself doesn't train parents; this falls to the district."

Equity (554–557): "Disparities in inclusive learning opportunities persist across student groups, particularly for Black students with disabilities, students with intellectual and developmental disabilities, and non-English-speaking students." Language access is named as a first-class commitment, not a checkbox.

### 3c. Evaluator / service-provider pain

Evaluators fold into "School Service Providers." Training needs reveal gaps (1675–1682): conducting/documenting evaluations; tracking service delivery and therapy sessions; instructional-design-focused IEP creation; pulling timeline/compliance reports. Implied: today these are DIY in spreadsheets and Word, then re-entered. Line 1478: "Service providers will face stricter documentation and reporting standards, requiring more frequent system updates" — today's systems don't enforce cadence.

### 3d. Administrator pain

> "Administrators reported an inability to gain clear visibility into IEP performance, compliance status, or where educators and service providers may require support. The absence of built-in dashboards or performance reports within the IEP system forces administrators to manually compile data — often pulling it directly from the SIS." (848–852)

Concerned about "inadequate data synchronizations between IEPs and district information systems, especially SIS." Want "advanced data insights, trends, and direct recommendations." Training list (1693–1701) shows what they don't have today: report building, resource allocation, intervention-effectiveness oversight, dispute-resolution, user/permissions management.

### 3e. State-level pain (OSPI)

> "Ensuring consistent compliance with state and federal regulations remains a persistent challenge as LEAs must navigate complex requirements using varied systems and processes often without the benefit of standardized streamlined tools." (551–553)

(WA) 295 LEAs, five major SIS (Skyward 87.8%, PowerSchool 2.9%, Synergy 1.6%, eSchoolPlus 1%), eight IEP platforms (IEP Online 83%, Embrace 9.6%, PowerSchool 1.2%, SEAS 0.96%, eCom 0.96%, Edupoint 0.32%, Frontline 0.3%) — no statewide KPI baseline. Line 3085: "Cost-savings measurement requires unavailable statewide data" — they can't compute the cost of bad IEPs today. Compliance is reactive (audits, OCR complaints); the new capability is "Real-time compliance tracking offering insight into district-level trends, allowing the agency to identify risks proactively."

## 4. Requirements OSPI sets for a statewide system

**Functional:** address data-management + compliance gaps; access to IEP data across the program; integrate with essential education systems; student-centered approach where "the IEP serves as a meaningful tool for achieving grade-level standards rather than just a compliance requirement." Goal banks AND custom goals. GenEd-curriculum alignment built into IEP development. Progress monitoring at instructional cadence, not just annual. IEP transfer between districts as a complete meeting bundle. Transition planning across IFSP→IEP, district-to-district, out-of-state, post-secondary. (WA) HSBP integration. Parent/student portal: progress visibility, document signing, draft-IEP review, historical data, two-way feedback. Multi-lingual in-workflow. Goal-bank indexing for "Model IEPs" + risk-flagged IEPs as training artifacts. AI-driven goal generation (PowerSchool roadmap differentiator).

**Integration:** bidirectional SIS↔IEP sync — "data must flow from IEP to SIS, and from SIS to IEP." (WA) Must integrate with all five major WA SIS platforms, Skyward (88%) + WSIPC priority. API-first with batch fallback. (WA) DCYF (Part C, ages 0–3) post-MVP. (WA) Washington HCA medical-billing TBD. (WA) CEDARS + EDS reporting required. (WA) HSBP for post-secondary. SSO.

**Accessibility:** **WCAG 2.1 Level AA**. Contrast, keyboard navigation, screen reader compatibility. Parents must be able to TELL the system their accessibility needs (first parent training topic). ADA Section 504.

**Security / Privacy:** **FERPA** (20 U.S.C. § 1232g), **HIPAA** (45 CFR Part 164), **SOC 2 Type II**, **ISO 27000**, **15 U.S.C. § 7001** for eSignatures. MFA mandatory; current password-only is HIGH risk. (WA) **Microsoft Entra ID with MFA** OR **Secure Access Washington (SAW) with MFA** preferred; district employees aren't state employees, so federation matters. (WA) **WaTech Policy #141.10** + **#143**. (WA) **WaTech Security Design Review** pre-deployment. Audit trails. Records retention. Encryption. Standardized access controls.

**Reporting:** real-time aggregate data feeds at state level. Visual dashboards + customized reports for IEP-goal progress, caseloads, compliance, early-warning indicators. IDEA reporting auto-populated. (WA) CEDARS + EDS push. KPI framework co-developed with districts.

**Workflow:** state-machine compliance with "built-in alerts and reporting functions" for evaluation timelines, IEP renewals, progress reporting. District configurability without a state-level fork. Quarterly Business Reviews. Rolling 12–24-month enhancement roadmap. (WA) Section 701 (ESSB 5187) mandates Agile with live demos every two weeks and product deployment within 180 days of contract signing.

## 5. Findings about commercial vendors

**PCG / IEP Online** — Score 97.1, $69M/7yr. Incumbent (83% WA LEAs). Pros: "Well-rounded complete system… participation and visibility for students/parents in each stage." Cons: "Feels too corporate." "Additional charges for technical changes are high." "Current offering not too intuitive; IEP Online 3.0 looking to mitigate that." Differentiators: parent portal does doc signing + draft-IEP review + historical access; GenEd-curriculum mapping; on (WA) DES Statewide contract → fast procurement; 2–3 month go-live; bidirectional SIS sync claimed. **Bar to beat.**

**PowerSchool** — Score 93.3, $90M/7yr. Pros: scalable, very little downtime. Cons: "Quarterly update schedule can cause long waits for critical fixes"; "interface is not intuitive and requires extensive training"; **"There is no way for parents and parents to interact with the PowerSchool system to provide feedback or collaborate on IEPs."** Differentiators: AI roadmap (individualized student learner profile + goal generator); GenEd alignment "manual setup… not a specific focus"; 18-month impl.

**Frontline** — Score 80.4, $53M/7yr. Pros: transparent comms; "strong compliance features, allowing districts to focus on documentation while the system handles compliance on the backend." Cons: smaller districts pay more; customer doesn't control customization prioritization. Differentiators: integrated LRE tools; NO full-statewide IEP rollout history.

**Embrace** — Score 78.1, $41M/7yr (lowest). Pros: fast support; form customization; **"Easy transfer of complete IEP meetings between districts, including all forms and documents"**; intuitive UI. Cons: **"Downloading information from SIS is possible but uploading back into the SIS is not possible, manual effort"** (contradicts vendor claim); vague pricing. Differentiators: friendly UI; GenEd alignment manual; loose impl evidence; 90%+ saturation in UT/IL but no full-statewide evidence.

**Edupoint** (declined; Beaverton SD reference): state-reporting module + grades/attendance parent portal. Cons: **"While the parent portal is robust, it currently doesn't support IEP documents"**; Canvas LMS integration manual; Edupoint doesn't train parents.

**Infinite Campus** excluded (IEP bundled to SIS). **SEAS** declined. **e-IEP Pro** declined.

**Cross-vendor weaknesses to specifically beat:** (1) parent portal that **shows the IEP body** (Edupoint, PowerSchool fail); (2) **two-way** parent feedback / co-creation (everyone fails); (3) intuitive UI not requiring "extensive training" (PowerSchool fails; PCG admits 3.0 is the fix); (4) GenEd-curriculum alignment as **system focus** not manual setup (PCG wins; PowerSchool/Embrace lose); (5) bidirectional SIS sync that actually works both ways (Embrace fails); (6) continuous update cadence vs. quarterly batches (PowerSchool fails); (7) inter-district IEP transfer with all forms intact (Embrace wins — match it); (8) transparent customization pricing (Embrace + PCG fail).

## 6. Family-facing gaps the study specifically calls out

Single most pungent thread of the report:

- **No portal to see IEP progress** — "virtually nonexistent" across all current systems.
- **No two-way feedback** — parents are "reviewers rather than co-creators."
- **Language access is a system-level commitment, not a translation toggle.** Named adjacent to equity for Black students with disabilities, students with intellectual/developmental disabilities, and non-English-speaking students. IEP body, forms, notifications — all multilingual.
- **Plain language is implicit but unnamed.** Parents need "education about their rights and roles as essential members of the IEP team."
- **Document signing in the portal.** PCG calls it a wedge; Edupoint's portal doesn't support it; others vague.
- **Draft IEP access BEFORE the meeting** (PCG's named differentiator).
- **Accessibility communication FROM the parent** — parents must be able to TELL the system what they need (first parent training topic).
- **Vendor-provided parent training** (Edupoint shifts to districts; OSPI names as vendor responsibility).
- **No service disruption during cutover** — "As districts phase into the new system, some parents may experience gaps in service continuity."
- **One system for meeting + records + messaging** (line 1444 implication).

## 7. Technical + architectural recommendations

**Architecture:** all viable vendors are cloud-based SaaS — "no major technology infrastructure investment is needed." Phased, district-by-district; "a 'big bang' approach… should be avoided." District is the unit of deployment.

**Data model:** statewide standardized IEP shape with district-configurable details. Goal banks indexed for reuse, with Model IEPs + risk-flagged IEPs as training artifacts. IEPs travel as complete meeting bundles across district boundaries. Migrate "all active IEP cases" first; historical case migration is a separate decision.

**Integrations:** SIS = THE critical integration, bidirectional, both API and batch (WA SIS inventory is heterogeneous). Skyward (88%) + WSIPC priority adapters. SSO via Entra ID OR SAW with MFA. DCYF (Part C) phase 2. WA HCA TBD. (WA) CEDARS + EDS state reporting. (WA) HSBP for post-secondary.

**Document graph (implicit from process map):** Referral → SIT review → eval consent (PWN) → evaluation report → eligibility decision → initial IEP → service delivery plan → progress monitoring records → annual review → amendments → transition documents (IFSP↔IEP, inter-district transfer packet, HSBP, summary of performance). Each is a discrete document with its own state.

**Compliance / privacy:** SOC 2 Type II + ISO 27000. Audit trail. Records retention enforced. Encryption, standardized access controls, MFA. Open data standards. **State retains data ownership.** Exportable formats. WCAG 2.1 AA.

**API patterns:** vendor APIs for SIS bidirectional sync. ISG flags PowerSchool's "proprietary data integration tool" as worth exploring — a tell that the market doesn't have a generic standard yet.

**Retention:** (WA) WAC 182-537-0700 = six years for Medicaid-billable service records. IDEA varies post-graduation. Each document type declares its retention class.

**Platform governance:** COE-led roadmap. QBRs. Rolling 12–24-month roadmap. RAID-log management. Project Liaison Team. (WA) WaTech Agile mandate: live demos every two weeks, 180-day deployment, "Key project functions deemed critical must be retained by state personnel and cannot be outsourced."

## 8. Cost / risk framing

**7-year cost range:** Embrace $41M (fit 78.1) | Frontline $53M (fit 80.4) | PCG $69M (fit 97.1) | PowerSchool $90M (fit 93.3). **Biennium (yrs 1–2):** $12M–$28M. Per-IEP fully-loaded cost in report tables (not in text extract).

**Incremental costs not in the CBA:** 6–12 months parallel ops (legacy support + dual helpdesk + temp migration staff); educator/admin overtime + productivity dip; 12–24 months of district-level training customization + coaching; future scalability and legislative-change adaptation. ISG recommends OSPI "negotiate an unlimited data storage & hosting agreement for the lifetime of the IEP contract."

**Risks of NOT doing this:** continued compliance gaps; continued inability to identify district-level risk proactively (audit findings, OCR complaints, due-process losses); continued equity gaps for the named underserved groups; continued inability to measure outcomes statewide; continued teacher burnout.

**Risks of doing it badly (Section 14):** HIGH — SIS/IS inventory gap → integration failure; data migration from heterogeneous districts; district-level authority → adoption resistance; vendor dependency → lock-in + runaway customization fees; transition disruption (kids lose services during cutover); lack of adoption. MEDIUM — staff burnout during implementation; over-customization (named by other state IEP managers as the #1 regret); insufficient training; cost overruns from vendor-estimate discrepancies; district-level customizations complicating migration.

## 9. Quotes worth keeping

1. "Right now, these systems often act more like document repositories than dynamic instructional tools." (484–485)
2. "Parents often report feeling excluded from the IEP creation process and receive minimal education about their rights and roles as essential members of the IEP team." (305–307)
3. "Invited to the IEP process in late stages as a reviewer rather than co-creator." (867)
4. "Educators described the systems as lacking core functionality, misaligned with actual process flows, and overly rigid." (843–844)
5. "Forced to rely on dozens of manual workarounds, duplicate data entry, and time-intensive report building — often exporting IEP data into other platforms just to complete their core responsibilities." (844–846)
6. "Administrators reported an inability to gain clear visibility into IEP performance, compliance status, or where educators and service providers may require support." (848–849)
7. "The current IEP systems in use across the state are drastically underserving the needs of their primary users and customers and are fundamentally misaligned with OSPI's vision for a modern, inclusive, and data-driven IEP program focused on student outcomes." (854–857)
8. "Move away from simply completing administrative tasks and toward a system where decisions are tailored to each student's unique requirements." (264–266)
9. "Disparities in inclusive learning opportunities persist across student groups, particularly for Black students with disabilities, students with intellectual and developmental disabilities, and non-English-speaking students." (554–557)
10. "Language barriers can further marginalize already underserved groups." (309–310)
11. "Cost-savings measurement requires unavailable statewide data." (3085) — they cannot measure today.
12. "There is no way for parents and parents to interact with the PowerSchool system to provide feedback or collaborate on IEPs." (1884–1887)
13. "Downloading information from SIS is possible but uploading back into the SIS is not possible, manual effort." (2004–2006) — Embrace contradicting its own claim.
14. "While the parent portal is robust, it currently doesn't support IEP documents." (2197–2198) — Edupoint.
15. "Statewide IEP system allows IEP goals to directly align with classroom instruction and progress monitoring tools, empowering educators to use IEPs as a living, actionable document that drives daily teaching & learning strategies." (3188–3191)
16. "Easy transfer of complete IEP meetings between districts, including all forms and documents." (2010–2012) — Embrace's inter-district transfer wedge.
17. "Require open data standards, ensure data ownership is retained by the state, and ensure exportable data formats." (3285–3287) — vendor lock-in mitigation.

## 10. Direct implications for plugin2/ design

Translating to plugin2's primitives (Matter / Document / Party / Event / Projection) and the five personas (Casey, Pat, Priya, Sam, Avery). Cross-refs: `temp/document-inventory.md`, `temp/document-centric-design.md`, `temp/competitor-gap-analysis.md`.

**A. Parent-as-co-creator surface (beats all five vendors).** Every document type — eval report, eligibility, IEP draft, PWN, progress note — gets a Pat-register reading view on its document page (`/matters/:m/documents/:d`). Per plugin2 MANDATORY: body lives ONCE on the document page; commitment verbs (Sign, Acknowledge, Submit Objection) fire through confirm-with-safer-alternative modal. Two-way feedback is itself a Document type — "Parent input on draft IEP," "Parent objection to services," "Parent consent withdrawal" — first-class with its own state + audit, not a comment thread. Pat reachability rule: every PRODUCE surface has a paired Pat CONSUME surface, sidebar-reachable.

**B. Language access as a Document property.** `i18n` is a property of every Document type, not UI chrome. IEP TEXT, PWN BODY, progress-note CONTENT carry translation provenance (machine vs. human-certified vs. parent-preferred-language original). Parent-preferred language lives on the Party record, propagates to every notification + render + meeting agenda. `language-access` extension point: each document type declares translation-mandatory fields.

**C. The IEP as instructional document (Waypoint job direct hit).** OSPI's "living, actionable document that drives daily teaching" maps to plugin2's Lesson + Modified Lesson as first-class Documents. The Goal Document supports text, measurable target, baseline, cadence, **grade-level standard alignment**, **service connection**, **accommodation connection**. Goal Bank as a separate plugin, indexed by disability category / grade / service type, with curated Model IEPs + risk-flagged IEPs as training artifacts (OSPI's exact language). Modified Lessons cite which IEP fields drove each modification — that citation chain IS the grounding the legal floor requires.

**D. The Document Graph for transitions.** Four transition workflows as `document_set` graph projections: (1) IFSP→IEP at age 3. (2) District-to-district — active + historical IEPs + evaluations + service records, **exportable as a single transfer packet** to match Embrace's wedge. (3) Out-of-state — 30-day stopgap IEP + eval crosswalk + eligibility re-determination. (4) Post-secondary — (WA) HSBP + transition assessment + post-secondary goals + summary of performance. Each bundle: provenance, signatures, "received-and-acknowledged" gate at the receiving Matter.

**E. State-machine compliance with inline recovery.** Every Document with a deadline (eval consent → eval complete in WA window; annual review every 365 days; triennial reevaluation; PWN-before-action) gets a domain state machine, server-action validator, and UI gate. Inline recovery non-negotiable: if the guard blocks on a missing field, surface the field IN the blocked card on the document page. Avery's rollup shows "due in N days, blocked on missing X," not just "overdue" — OSPI's "early-warning indicator" language.

**F. SIS bidirectional sync as a plugin contract.** Every Document touching demographics, enrollment, schedule, or grades declares a `sis-sync` contract: pull-from-SIS fields (authoritative-read), push-to-SIS fields (services, accommodations, LRE %), conflict policy. Skyward + WSIPC adapter = reference impl; PowerSchool, Synergy, eSchoolPlus, Edupoint, Infinite Campus each get adapter plugins. Embrace's failure (documented bidirectional, actually one-way) is the bug class to AVOID — boundary test: any contract claiming bidirectional MUST exercise both directions.

**G. Evaluator pipeline as a plugin.** Document types: Referral, SIT Review Notes, Eval Consent (PWN), Eval Plan, Individual Assessment Reports (one per domain — cognitive, academic, behavioral, OT, PT, speech), Multidisciplinary Eligibility, Reevaluation Determination. Priya's surface: pipeline across active evals with state, (WA) days-to-mandated-completion, inline drafting on each document page. Assessment reports take a structured shape (test, scores, interpretation, recommendations) AND freeform narrative — today's vendors force narrative-only.

**H. Case-manager workflow without exports.** Casey's surface per student: next milestone, next service-log, last parent contact, open compliance items, latest progress note — built-in Projections, not CSV exports. Direct fix for OSPI's "exporting IEP data into other platforms" failure.

**I. Administrator KPI framework.** Avery's surface: district-level state-machine rollup, filterable by school / CM / category / service. Default KPI set (compliance rate, eval timeliness, parent participation, LRE %, due-process exposure); districts add their own. (WA) CEDARS + EDS push as scheduled jobs.

**J. AI as a grounded accelerator, not an authority.** Ship as a plugin extension: AI-suggested goals carry provenance (model, prompt, training-data category) + require human-acceptance signature before entering the IEP. Plain-language parent-facing summary generation is high-leverage and doesn't trigger fabrication — source-of-truth IS the IEP, AI rephrases. Modified Lesson generation is the Waypoint job — every modification cites the IEP fields that drove it.

**K. eSignature + retention as Document properties.** eSignature primitive reusable across eval consent, initial IEP, amendments, PWN acknowledgments — 15 U.S.C. § 7001 makes binding. Per-signature audit: who, when, IP/device, version hash. Retention class per Document type. (WA) WAC 182-537-0700 = 6 yrs for Medicaid-billable service records.

**L. Multi-tenant + inter-district transfer.** Matter scope = LEA. Cross-tenant transfer = explicit, gated, signed transfer packet — match Embrace day one. District configurability without codebase fork — the federal "LEA-level authority within state-level oversight" balance (echoed in OSPI's framing for WA specifically, and the same shape applies to every state).

**M. Messages + email as Documents (FERPA-grounded).** Per plugin2 MANDATORY: parent-teacher email, CM messages, phone logs, meeting chat are `message` / `email` / `phone_log` Document types — NOT a separate messaging subsystem. OSPI line 1444 = same insight. All in the Matter, accessible to parents under FERPA + IDEA, on the document graph.

**N. Phased rollout as a product principle.** ISG's "district-by-district, not big-bang" maps to plugin2's "no breaking-change cost." Each district = one tranche; no global cutover. Implies a per-tenant feature-flag layer.

**O. The Verdict-gate competitor-beat list (federally grounded; OSPI is one input among several):**

- **vs. TIENET / IEP Online (PCG):** intuitive UI (PCG admits 3.0 is the fix); two-way parent feedback (PCG portal is read-and-sign); transparent customization pricing (PCG expensive); editorial polish ("feels too corporate").
- **vs. PowerSchool Special Programs:** parent collaboration ("no way for parents to interact" per their own customer); continuous update cadence vs. quarterly batches; GenEd alignment as system focus.
- **vs. Frontline IEP:** customer control of customization prioritization; statewide-scale operational evidence.
- **vs. Embrace IEP:** bidirectional SIS sync that works both ways; GenEd alignment; transparent pricing; full-statewide evidence. Match on inter-district transfer + UI.
- **vs. SuccessEd / Word-email-paper:** federal IDEA workflow coverage end-to-end (referral → exit), persona-shaped reader register, document graph with citations.

The verdict-gate is grounded in **federal IDEA + the five-persona competitor beats above**. OSPI is one state's framing of the same federal floor — useful evidence, not the measure. State-level wishlists (WA's OSPI, TX's TEA, etc.) inform STATE-LAYER plugin variants, never the federal-floor verdict.
