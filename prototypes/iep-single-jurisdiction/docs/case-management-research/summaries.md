# IEP Research File Summaries

Draft summaries of the research files in `case-management-research/` and `deep-research/`. Each paragraph describes what the file contributes to the IEP product and architecture work.

## Case Management Research

### case-management-research/README.md

This file orients the research workspace and explains why the IEP case-management architecture has to be grounded in real obligations rather than intuition. It summarizes the current research status across federal law, Texas law, TEA guidance, source notes, synthesis files, and ADRs. It also explains how future research should be added and how the corpus should feed design decisions.

### case-management-research/methodology.md

This file defines the operating method for the whole research corpus. It sets the authority hierarchy, citation discipline, obligation tuple schema, per-source note template, and synthesis cadence. Its main value is keeping legal, policy, product, and competitive evidence separated by authority so architecture decisions remain defensible.

### case-management-research/corpus-inventory.md

This file is the master inventory of known sources, organized by authority layer. It tracks federal statute and regulation, Texas statute and rule, TEA and OSEP guidance, court precedent, advocacy materials, practitioner sources, and competitive product references. It functions as the backlog and status board for what has been located, fetched, analyzed, or still needs work.

### case-management-research/obligations.md

This file is the central catalog of regulatory and procedural obligations extracted from the research. Each obligation is represented as a structured tuple with trigger, actor, action, deadline, artifact, citation, failure mode, status, and notes. The catalog is the spine of the architecture work because ADRs and product features map back to these obligation IDs.

### case-management-research/extraction-checklist.md

This file is a quality gate for each per-source analytical note. It checks template completeness, citation quality, obligation extraction, definition extraction, resource discovery, contradiction logging, and product implication tagging. Its purpose is to keep research notes from becoming loose summaries that cannot support later compliance or architecture decisions.

### case-management-research/spec-to-architecture-map.md

This file maps the planned case-management and goal-building capabilities to the obligations and ADRs that constrain them. It shows which product surfaces are already covered by architecture decisions and which still depend directly on obligation analysis. It is useful as a bridge from legal research into buildable UI and workflow surfaces.

## Synthesis

### case-management-research/synthesis/a1-texas-iep-spine.md

This synthesis consolidates the Texas-specific IEP spine from the TEA Model IEP Form, Texas Education Code, and 19 TAC Chapter 89. It clarifies the Texas content floor, timeline mechanics, the use of school days versus calendar days, summer rollover rules, and the Texas-only ARD recess rule. It is especially important for deadlines, state-specific supplements, and Texas-vs-federal differences.

### case-management-research/synthesis/a2-federal-floor.md

This synthesis consolidates the federal IDEA procedural floor from 34 CFR Part 300. It covers federal IEP content, parent roles, records access, Prior Written Notice, amendment without meeting, special factors, and federal obligations that Texas does not replace. It identifies which federal rules remain directly controlling even in a Texas-first product.

### case-management-research/synthesis/definitions-glossary.md

This file is the shared glossary for regulatory and product terms surfaced across the corpus. It records canonical definitions, lower-authority variants, and architecture notes for terms like PLAAFP, measurable annual goal, related services, accommodations, transition services, ESY, BIP, and ARD agreement/disagreement. It keeps ADRs and product specs from redefining terms inconsistently.

### case-management-research/synthesis/ambiguity-resolution-log.md

This file tracks ambiguities, unclear source passages, and places where interpretation affects architecture. Each entry records the source, stakes, resolution bucket, decision, and downstream impact. It is the running memory for what has been resolved by primary law, what is left flexible, and what still needs legal review.

### case-management-research/synthesis/contradictions-catalog.md

This file records conflicts between sources and states which source wins under the authority hierarchy. It includes issues such as citation locator mistakes, federal-vs-Texas anchors, restraint notice framing, school-day definitions, and model-form interpretation. The practical role is to prevent the product from enforcing lower-authority guidance when a higher-authority source says something different.

### case-management-research/synthesis/obligation-interaction-map.md

This file maps individual obligations into larger workflow families. It connects evaluation, eligibility, IEP development, ARD lifecycle, notice and consent, records access, transition, discipline, restraint, and Section 504. Its main value is showing where obligations trigger one another so the architecture can model full workflows instead of isolated checklist items.

## Architecture Decisions

### case-management-research/decisions/README.md

This file defines the ADR process for the research folder. It explains the dual-gate policy requiring verified obligations and relevant synthesis before an architecture decision can govern implementation. It also provides the ADR template and status vocabulary.

### case-management-research/decisions/0000-research-methodology.md

This ADR adopts the full research methodology as an architectural control. It commits the project to source authority hierarchy, structured obligation tuples, per-source analytical notes, interleaved synthesis, running ambiguity logs, and legal-review checkpoints. It exists so later ADRs are grounded in a consistent evidence process.

### case-management-research/decisions/0001-iep-content-model.md

This ADR decides that the IEP data model should anchor to TEC 29.005, 19 TAC 89.1055, 34 CFR 300.320, and relevant Texas supplements rather than treating the TEA Model IEP Form as the schema itself. It turns IEP content into structured blocks for PLAAFP, goals, services, LRE, assessments, special factors, supplements, transition, BIP, and ARD records. It also treats the Model Form as one rendering of the underlying legal content model.

### case-management-research/decisions/0002-deadline-calculator.md

This ADR defines the deadline calculator as a typed timeline engine with per-obligation units. It requires district instructional calendars, student-specific adjustments, and different handling for school days, calendar days, years, and mixed deadlines. The key product implication is that Texas timelines cannot be handled by simple weekday arithmetic.

### case-management-research/decisions/0003-ard-lifecycle.md

This ADR models the ARD lifecycle as an xstate machine with subtype-specific guards. Annual ARDs, transition ARDs, amendments without meeting, and manifestation determinations share scaffolding but have different triggers, deadlines, and required checks. The decision makes no-consensus, recess, signatures, excusals, and subtype validation explicit states rather than ad hoc flags.

### case-management-research/decisions/0004-pwn-and-consent.md

This ADR defines Prior Written Notice and consent as structured compliance artifacts. PWN must enforce the seven federal content fields, capture Texas language requirements, and connect to workflow triggers around identification, evaluation, placement, and FAPE. Consent records are treated as typed events that affect eligibility, evaluation, service delivery, revocation, and audit history.

### case-management-research/decisions/0005-discipline-state-machine.md

This ADR defines discipline handling as its own state machine that interlocks with ARD workflows. It tracks cumulative removal days, patterns of removal, manifestation determination, services after day 10, 45-school-day IAES placements, stay-put, and restraint documentation. The decision keeps discipline from being modeled as a simple incident log because the legal consequences depend on state and timing.

### case-management-research/decisions/0006-eligibility-type-and-section-504.md

This ADR adds an eligibility-type discriminator for IDEA, Section 504-only, dual IDEA/504, and child-find-in-progress states. It routes evaluation timelines, plan artifacts, annual review, reevaluation, PWN, discipline, and records access based on that status. The main product value is that 504-only students can live in the same caseload without being forced through IDEA-only workflows.

### case-management-research/decisions/0007-parent-role-architecture.md

This ADR generalizes "parent" into a temporal legal-party relationship. It supports biological parents, adoptive parents, guardians, foster parents, people acting in place of a parent, surrogate parents, and adult students. The architecture needs this because parent rights, notice routing, records access, surrogate appointment, and age-of-majority transfer change over time.

### case-management-research/decisions/0008-audit-and-records-access.md

This ADR establishes a FERPA-grade audit log as the substrate for compliance evidence. It records every write transaction, derives a disclosure log from audit data, and defines a records-access workflow that honors both FERPA and IDEA timing rules. It also connects implementer notification to legitimate educational interest and due-process defensibility.

## Source Notes

### case-management-research/sources/tea-guidance/tea-iep-development-2020.md

This source note analyzes TEA's 2020 IEP Development technical assistance guide. The guide walks through the IEP in the order an ARD committee would construct it, including PLAAFP, goals, services, LRE, assessments, supplements, and meeting documentation. The note treats the guide as a canonical TEA articulation of what educators should do while carefully distinguishing TEA recommendations from binding law.

### case-management-research/sources/tea-artifacts/tea-model-iep-form.md

This source note walks the TEA Model IEP Form section by section and turns its fields into data-model implications. It covers the mandatory core sections, conditional supplements, citations, meeting records, agreement/disagreement fields, transition, VI, transportation, ESY, autism, residential placement, BIP, and accelerated instruction. Later synthesis and ADRs refine the legal conclusion by treating the form as a TEA-curated compliance presentation rather than the schema itself.

### case-management-research/sources/texas-statute/tec-ch29.md

This source note analyzes Texas Education Code Chapter 29 plus related sections on accelerated instruction and services for visually impaired students. It anchors Texas-specific requirements such as the 45-school-day FIIE timeline, age-14 transition planning, Spanish translation rules, BIP treatment, video surveillance request rights, and the braille/ECC requirements. It promotes several obligations from extracted status to primary-source verified status.

### case-management-research/sources/texas-admin-code/19tac-ch89-subchapter-aa.md

This source note analyzes 19 TAC Chapter 89, Subchapter AA, the Texas Commissioner's Rules for special education services. It extracts operative rules for FIIE, eligibility, ARD committees, foster-care decision-making, adult-student rights, restraint and time-out, IEP content, ESY, graduation, local procedures, placements, personnel, and dispute resolution. It is a core source for Texas-specific workflow guards and deadline verification.

### case-management-research/sources/texas-admin-code/19tac-ch89-subchapter-aa.pdf

This PDF is the local source copy of the TEA-hosted 19 TAC Chapter 89, Subchapter AA rule text. It supports the Markdown analytical note by preserving the April 2026 update used for primary-text verification. Its role is evidentiary: it is the source artifact behind the extracted and verified Texas administrative-code obligations.

### case-management-research/sources/federal-regulations/34-cfr-part-300-subparts-d-e.md

This source note analyzes the IDEA Part B regulations that form the federal procedural floor for IEP work. It covers consent, IEP content, IEP team composition, parent participation, when IEPs must be in effect, IEP development and revision, PWN, surrogate parents, transfer of rights, and records access. It is the main federal source for obligations that remain binding even where Texas adds stricter overlays.

### case-management-research/sources/federal-regulations/34-cfr-99-and-28-cfr-35.md

This source note combines FERPA and ADA Title II analysis. FERPA governs education-record access, consent to disclosure, disclosure logs, and parent inspection rights, while ADA Title II governs the accessibility of school digital surfaces. The file separates student-record compliance from product accessibility so both can be handled explicitly in architecture.

### case-management-research/sources/federal-regulations/discipline.md

This source note analyzes IDEA discipline rules, Texas overlays, and Honig's stay-put principle. It covers removal thresholds, manifestation determinations, IAES, appeal placement, protections for students not yet eligible, law-enforcement referrals, restraint documentation, and a discipline state-machine sketch. It is the basis for treating discipline as a timed legal workflow rather than a generic behavior incident module.

### case-management-research/sources/section-504/34-cfr-part-104-and-texas-guidance.md

This source note analyzes Section 504 as a parallel disability-rights regime. It explains 504 child find, evaluation, placement decisions, procedural safeguards, annual review practices, and periodic reevaluation. The core architecture implication is that 504-only students require first-class workflows that are related to, but distinct from, IDEA IEP workflows.

### case-management-research/sources/court-precedent/phase-b-survey.md

This source note surveys court precedent, TEA/Texas SPED Support interpretation, and SPP/APR indicators. It emphasizes Endrew F. as the operative FAPE ambition standard, Honig for stay-put, and supporting cases around related services, reimbursement, burden of proof, exhaustion, and Texas FAPE analysis. It connects precedent to product features like goal rigor checks, progress monitoring, and discipline safeguards.

### case-management-research/sources/court-precedent/scotus-fape-cases.md

This file is a focused note on Rowley, Honig, and Endrew F. It explains the evolution from Rowley's original FAPE inquiry to Endrew F.'s requirement that IEPs enable progress appropriate in light of the child's circumstances. It also links Honig to discipline removal and stay-put constraints.

### case-management-research/sources/competitive/phase-c-survey.md

This source note surveys competitive products and practitioner voice, with observations explicitly tagged as inference. It looks at products like Frontline IEP, SuccessEd, GoalView, Synergy SE, PowerSchool Special Programs, and Embrace IEP, then compares them against recurring practitioner complaints. It feeds product strategy by identifying gaps around mobile data capture, progress evidence, collaboration, usability, dashboards, and parent access.

## Deep Research

### deep-research/product-strategy/iep-software-gaps.md

This file synthesizes gaps in current IEP software from public user complaints, reviews, government reports, and modernization signals. It argues that existing systems are strongest at document storage and weakest at the live workflows around progress monitoring, collaboration, parent access, auditability, interoperability, mobile capture, and compliance visibility. The product direction is an interoperable, accessible, family-facing special-education operating layer rather than another form builder.

### deep-research/product-strategy/designing-social-rights-graph-iep-platform.md

This file proposes a rights-and-responsibilities graph anchored to a relational IEP system of record. It recommends storing legal facts in normalized PostgreSQL tables, projecting typed temporal edges for access, routing, ownership, and retrieval, and enforcing deterministic policy checks before graph-aware or vector retrieval. Its main contribution is a concrete architecture for permissions, communication routing, evidence capture, auditability, and agent retrieval.

### deep-research/implementation-support/llm-agent-systems-iep-implementation.md

This file evaluates how LLM and agent systems should support IEP implementation. It recommends a rules-and-retrieval-centered copilot rather than a free-form autonomous agent, with structured extraction, deterministic compliance checks, evidence-linked suggestions, and human review for any official action. The MVP stack is IEP ingestion, lesson-to-accommodation checking, evidence capture, and cited draft reporting.

### deep-research/implementation-support/udl-hlp-iep-support-model.md

This file connects UDL, High-Leverage Practices, evidence-based interventions, and IEP implementation into one layered support model. It argues that UDL should guide lesson design, HLPs should shape daily teacher moves, interventions should guide intensification, and the IEP should remain the individualized legal and instructional record. The product implication is a workflow system that logs supports, evidence, and progress instead of letting an LLM make final instructional or legal decisions.

### deep-research/implementation-support/better-iep-implementation.md

This file reframes the product opportunity around daily IEP implementation and proof of implementation. It argues that lesson modification alone is too narrow because an IEP is an operational specification covering goals, services, accommodations, progress measurement, LRE, transition, and team responsibilities. The durable product opportunity is helping teachers act on the IEP and helping districts see whether implementation and progress monitoring are happening.

### deep-research/assessment/assessment-tools.md

This file proposes a minimal universal data model for logging K-5 IEP assessment interactions. It identifies a small legally defensible service-log core, a five-level prompt taxonomy, six result modes, and a 2-5 tap mobile capture workflow. The file is especially useful for designing quick evidence capture that can scale from lightweight formative use to Medicaid or due-process documentation.

### deep-research/assessment/digital-assessment-primary-education.md

This file surveys digital assessment in primary education more broadly. It covers formative assessment, adaptive tools, portfolios, gamified practice, workload reduction, equity, privacy, tool categories, and implementation guidance. It provides context for where IEP-linked assessment fits inside the broader elementary assessment technology landscape.

### deep-research/assessment/iep-linked-assessment-tracking.md

This file defines an IEP-linked assessment event layer for students with disabilities. It recommends attaching every observation, probe, rubric score, service log, work sample, media artifact, or imported benchmark to the active IEP version, goal, service context, assessor, support used, evidence artifact, and review state. The core thesis is workflow-first, schema-first, and evidence-first, with AI extraction treated as a reviewed ingestion aid rather than an automatic source of truth.
