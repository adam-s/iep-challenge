# LLM and Agent Systems for IEP Implementation and Compliance in K–12

## Executive summary

For Mr. Sohn, the highest-confidence conclusion is that an effective IEP-support system should not be a free-form autonomous agent that writes plans, interprets lessons, and updates records on its own. In K–12 special education, the safer and more defensible pattern is a **rules-and-retrieval-centered copilot**: documents are extracted into a canonical schema; district, state, and federal requirements are checked by deterministic logic; the LLM is used primarily for bounded extraction, explanation, drafting, and evidence-linked suggestions; and humans remain the final decision-makers for any compliance-relevant or instructional action. That design aligns with IDEA's required IEP components, the role of the IEP team, LRE obligations, and FERPA's conditions for third-party access to education records.

The business case is real. The U.S. serves about **7.5 million children ages 3–21 under IDEA**, roughly **15% of public school enrollment in 2022–23**, while federal reporting and GAO work continue to describe staffing, training, time, technology, and resource constraints in special education and assistive technology delivery. Those conditions make workflow relief, progress-monitoring support, and accommodation implementation support valuable uses of AI — provided the system is evidence-linked and reviewable rather than autonomous.

The uploaded discussion emphasizes progress monitoring, instructional alignment, accommodations, and teacher workflow relief as the most important product outcomes. Those are treated here as the primary design goals of the system, ahead of fully automated document generation.

The most practical MVP is a **four-capability stack**: IEP ingestion and schema extraction, lesson-to-IEP accommodation checking, progress-note and evidence capture, and draft report generation with citations to underlying IEP fields and policy rules. The MVP should exclude autonomous changes to official IEP records, autonomous parent-facing messaging, and unsupervised recommendations that are not linked to retrieved policy or evidence. Modern model platforms support structured outputs and tool use that make this bounded design feasible, while mainstream orchestration frameworks now support durable execution, telemetry, and human-in-the-loop checkpoints.

Privacy and compliance controls must be product requirements, not post-launch controls. FERPA's school-official outsourcing logic depends on direct control, authorized purpose limitation, and no secondary reuse; provider data-handling behaviors differ materially across platforms; and some features — stored conversation state, abuse monitoring, grounding, cross-region processing, or feedback collection — can change retention and review behavior. District procurement, configuration, and legal review therefore matter as much as model quality.

The recommendation is to implement a **federal-core / state-overlay / district-policy** architecture, use structured outputs everywhere, require evidence spans for every compliance claim, and gate all write-backs through a human reviewer. That is the architecture most likely to improve teacher throughput without creating unacceptable legal or instructional risk.

## Scope, assumptions, and design principles

Where the prompt left details unspecified, the assumptions here are: a district or multi-school deployment rather than a consumer app; no specific budget constraint; an English-first document set with some need for translation or family communication later; a mix of PDF exports and scanned documents; and a cloud-first deployment in a dedicated tenant, unless district procurement or policy requires self-hosting. The product is intended to support staff such as case managers, special educators, general educators, service providers, and coordinators — not to replace the IEP team or to make eligibility, placement, or service decisions autonomously.

Three design principles follow from the law and the workflow:

1. **Schema-first**, because the IEP is legally structured: present levels, measurable annual goals, progress measurement, services and aids, accommodations, transition, and service scheduling are explicit legal components rather than free-form prose.
2. **Evidence-first**, because any suggestion about accommodations, specially designed instruction, progress reporting, or lesson access should trace back to the student's IEP, district policy, and where appropriate research-based instructional guidance.
3. **Human-final**, because IDEA assigns core responsibilities to the IEP team and school personnel, not to software.

A useful operating assumption is that the system's output classes are different and should be treated differently:

- **Low-risk outputs**: extraction candidates, reminders, missing-field detection, and internal drafting suggestions.
- **Medium-risk outputs**: lesson-access analyses and progress-report draft language.
- **High-risk outputs**: changes to services, changes to placement, statements of compliance, parent communications presented as authoritative, or any recommendation that could materially affect FAPE, LRE, or a student's rights.

Only the first class should be lightly automated. The latter two require explicit review, and the last class generally requires documented human sign-off. That is a governance boundary derived from the structure of IDEA implementation.

## Legal and operational requirements

The federal floor comes from the IEP content rules in **§300.320**. An IEP must contain the student's present levels of academic achievement and functional performance, measurable annual goals, how progress will be measured and reported, the statement of special education and related services, supplementary aids and services, program modifications or supports for school personnel, accommodations for assessment, and the projected start date plus anticipated frequency, location, and duration of services and modifications. Transition goals and transition services must also be included by the first IEP in effect when the child turns 16, or younger if the team determines that appropriate. That legal structure is why a canonical schema is the foundation of the technical architecture.

The instructional implications are equally important. IDEA defines special education as **specially designed instruction adapted in content, methodology, or delivery** to address the child's unique needs and ensure access to the general curriculum (§300.39). LRE rules (§300.114) require education with nondisabled peers to the maximum extent appropriate, with removal from the regular environment only when satisfactory education in regular classes cannot be achieved even with supplementary aids and services. The IEP team (§300.321) must include relevant educators and an individual able to interpret evaluation results, and the regular education teacher must participate in determining supports and modifications as appropriate. Those provisions mean an AI system should analyze not just the IEP document itself, but also the planned lesson, schedule, setting, and instructional supports that determine whether the IEP is actually implemented.

Assistive technology and inclusive access are not side topics. The IEP team must consider whether the child needs assistive technology devices and services (§300.324(a)(2)), and the joint 2024 guidance from the U.S. Department of Education offices overseeing educational technology and special education emphasizes AT as a mechanism for meaningful access and engagement. That means "accommodations" in the data model should explicitly include AT, communication supports, and setting-specific implementation notes.

State variation is material enough that a district product needs a **policy overlay layer**. Examples from official state guidance: Virginia's standards-based IEP guidance explicitly links PLAAFP and some annual goals to grade-level state standards, and Virginia's special-education IEP page also notes a requirement that if a division develops a draft IEP before a scheduled meeting, it must provide that draft to parents at least two business days in advance. The Washington OSPI guidance describes an "Education Day-at-a-Glance" that links IEP goals and supports to the school day in general education.

The operational lesson is that federal law gives the core schema, but state and district practice shape the workflow and the rules engine. A strong implementation therefore needs **three rule packs**: a federal IDEA pack (versioned and mostly stable), a state pack (capturing explicit state requirements and guidance patterns), and a district pack (capturing local forms, submission windows, approval routes, terminology, and write-back constraints).

FERPA shapes the data-sharing model. A third-party provider can be treated as a school official only if it performs an institutional service the school would otherwise use employees to perform, is under the school's direct control regarding the use and maintenance of education records, and uses PII only for authorized purposes subject to the redisclosure rules. The Department's vendor FAQ also emphasizes direct control, use limitation, and explicit destruction expectations as best practice. In practical system terms, contract language, tenant isolation, feedback settings, retention configuration, and auditability are part of compliance, not procurement detail.

## Technical reference architecture

The recommended architecture is a bounded, evidence-linked multi-stage system rather than a one-shot "analyze my IEP and fix my lesson" agent. The first stage ingests IEP PDFs, evaluations, progress notes, lessons, and LMS/SIS signals. The second stage extracts structured candidate fields into a canonical IEP schema. The third stage runs a deterministic rules engine for completeness, deadline, and service-pattern checks. The fourth stage retrieves applicable policy, evidence, and district context. Only then does the LLM draft explanations, missing-information prompts, lesson-access analyses, or progress-report language — and it must emit structured outputs rather than free text whenever possible.

```mermaid
flowchart TD
    A[IEP PDFs, evaluations, progress notes, lesson plans, SIS/LMS data] --> B[Document intake and extraction]
    B --> C[Canonical IEP schema]
    C --> D[Rules and policy engine]
    D --> E[Lesson and artifact analyzer]
    K[District policy KB, state guidance, WWC evidence, accommodation library] --> D
    K --> E
    E --> F[LLM layer with structured outputs]
    F --> G[Bounded agents]
    G --> H[Human review and approval]
    H --> I[Write-back to progress log, task queue, or district system]
    I --> J[Audit trail, observability, and version registry]
```

This architecture is supported by several independent streams of evidence. IDEA supplies the legally required structure; modern model platforms support JSON-schema-style structured outputs; tool-using agent frameworks support bounded loops and checkpoints; and RAG/agent research supports combining retrieval with reasoning rather than relying on parametric memory alone.

### Architecture comparison

| Architecture | Benefits | Main failure mode | Best use | Recommendation |
|---|---|---|---|---|
| Rules-first copilot | Highest auditability; easiest legal review; deterministic completeness checks | Weak at summarization and cross-document synthesis if used alone | Missing-field checks, deadline reminders, service schedule validation | Necessary but insufficient |
| Bounded multi-agent system on top of rules/RAG | Strong student-specific synthesis; can analyze lessons, evidence, and progress narratives; supports human checkpoints | More orchestration complexity; requires strict tool boundaries and schema discipline | Recommended production pattern | **Best fit** |
| Fully autonomous general agent | Maximum flexibility in theory | Hallucination, overreach, hidden state, and poor legal defensibility | Research/prototyping only | Avoid for compliance work |

This comparison synthesizes IDEA's structured requirements, the benefits of retrieval-augmented generation, ReAct-style reasoning-plus-action, and current orchestration frameworks that explicitly support human-in-the-loop checkpoints and durable execution.

## Extraction and document understanding

For document intake, there are three viable patterns. A **cloud extractor** can use managed parsers such as official form/OCR services that extract text, key-value pairs, tables, and structure. A **model-based open stack** can use document-optimized models such as LayoutLMv3 or Donut. A **hybrid pattern** uses managed OCR for raw layout/text extraction and the LLM only for schema normalization and conflict resolution. In district environments, the hybrid pattern usually offers the best balance of speed, observability, and recoverability.

Public document-AI benchmarks can help, but they are not enough by themselves. FUNSD gives a form-understanding benchmark with 199 annotated forms and entity/relation labels. LayoutLMv3 shows strong performance across text-centric and image-centric document AI tasks. Donut demonstrates that OCR-free approaches can work well and can be extended with synthetic data generation. Those are useful for selecting extraction approaches, but they do not directly solve district-specific IEP semantics or compliance logic.

## Lesson analysis and retrieval layer

Lesson analysis should be **rubric-driven**, not prompt-only. A lesson analyzer should parse objectives, standards, materials, grouping, activities, assessment methods, assistive technology, and setting. It should then compare those lesson features to the student's goals, services, accommodations, and placement/service schedule. The output should be a structured "implementation gap" report that answers questions such as: Which IEP goals are addressed? Which accommodations are required in this setting? Which AT supports are referenced or missing? Which activities conflict with the student's implementation notes? That follows directly from IDEA's access-to-general-curriculum requirements, LRE, and the role of school personnel supports.

The retrieval layer should be separated into at least four corpora: student-specific source records, district operating rules, state overlays, and instructional evidence resources. The last corpus should include locally approved guidance and, where relevant, research-grounded instructional resources such as What Works Clearinghouse practice guides, because IDEA references peer-reviewed research to the extent practicable for services and supports.

## Agent roles and boundaries

```mermaid
flowchart TD
    A[Teacher or coordinator request] --> B[Triage agent]
    B --> C[Retriever]
    C --> D[Policy and rules checker]
    D --> E[Generation agent]
    E --> F[Quality and citation checker]
    F --> G{Human approves?}
    G -- Yes --> H[Write-back / task creation]
    G -- No --> I[Revise or escalate]
    I --> E
```

| Agent | Allowed actions | Not allowed | Human gate |
|---|---|---|---|
| Triage agent | Classify request; route to extraction, lesson analysis, progress draft, or compliance check | No direct recommendations to parents or students; no write-back | None for routing only |
| Extraction agent | Parse documents into schema candidates; return confidence and source spans | No final record edits | Required before official use |
| Policy/rules agent | Apply federal, state, district rules; detect missing or conflicting fields | No free-text legal conclusions without evidence | Required for any compliance-facing output |
| Generation agent | Draft teacher-facing explanations, progress summaries, missing-info prompts | No autonomous service/placement changes | Required |
| Write-back agent | Create task tickets, save drafts, queue review artifacts | No direct modification of official IEP without approval | Strict approval only |

These boundaries are consistent with IDEA team responsibilities, FERPA purpose limitation, and agentic design research showing that tool access is powerful but needs clear control surfaces and interpretable trajectories.

## Data models and workflow integration

A district should maintain a **canonical IEP data model** that is independent of any one vendor's form layout. The model should distinguish: legally required core elements; district/state extensions; provenance to source documents; confidence; and lifecycle state such as drafted, reviewed, approved, superseded, or archived. This is the only way to make output stable across vendor changes, state guidance shifts, and migration between SIS/SPED systems. That approach also aligns with the general philosophy behind the Ed-Fi Alliance data model: a common model reconciles multiple concrete system representations, while extensions handle local variation.

Below is a practical starting point for the canonical schema. The fields are derived from IDEA-required elements, standards-based IEP guidance, and implementation-focused state guidance.

```json
{
  "PresentLevels": {
    "academicSummary": "string",
    "functionalSummary": "string",
    "strengths": ["string"],
    "parentConcerns": ["string"],
    "evaluationSources": ["docRef"],
    "disabilityImpactOnGeneralCurriculum": "string",
    "baselineMetrics": [
      {
        "measure": "reading_fluency_wpm",
        "value": 72,
        "date": "2026-04-15",
        "sourceRef": "progress_note_123"
      }
    ]
  }
}
```

```json
{
  "Goal": {
    "goalId": "ELA-01",
    "domain": "reading",
    "standardsLinks": ["VA-ELA-5-RI.2"],
    "annualGoalText": "string",
    "baseline": { "measure": "wpm", "value": 72 },
    "target": { "measure": "wpm", "value": 110 },
    "progressMeasurementMethod": "curriculum_based_measurement",
    "progressReportingCadence": "quarterly",
    "servicesSupportingGoal": ["svc_01", "svc_04"]
  }
}
```

```json
{
  "Accommodation": {
    "accommodationId": "ACC-12",
    "type": "instructional",
    "name": "text_to_speech",
    "contexts": ["whole_group_lesson", "independent_work", "state_assessment"],
    "implementationNotes": "Use district-approved TTS for grade-level text over 150 words.",
    "assistiveTechnology": true,
    "responsibleRoles": ["case_manager", "general_education_teacher"],
    "evidenceOfUse": ["lesson_run_2026_05_01"]
  }
}
```

```json
{
  "LessonImplementationCheck": {
    "lessonId": "math_unit7_day3",
    "studentId": "hashed_student_id",
    "goalCoverage": ["MATH-02"],
    "requiredAccommodations": ["ACC-12", "ACC-21"],
    "missingSupports": ["visual_schedule"],
    "evidenceRefs": ["lesson_plan_v5", "iep_2026"],
    "status": "review_required"
  }
}
```

### Integration points

| System / workflow | What to read | What to write back | Typical interoperability path |
|---|---|---|---|
| SIS / SPED system | Student demographics, program participation, official IEP metadata, service schedules | Task flags, draft references, approved structured summaries | Ed-Fi-style API or vendor API |
| LMS | Lessons, assignments, assessments, roster/context | Accommodation reminders, implementation checklists, draft teacher notes | LTI launches plus vendor APIs |
| Lesson-planning systems | Objectives, standards, materials, grouping, activities | Accessibility gap reports, suggested support checklists | Native API or export/import |
| Teacher workflow tools | Observations, CBM scores, service logs | Progress-note drafts, missing-evidence alerts | Internal app/API |

Official interoperability standards matter because they reduce one-off integration cost. **1EdTech OneRoster** addresses secure exchange of roster information, course materials, and grades between systems, and **LTI** connects tools to LMS environments with secure transfer of enrollment and role data. **Ed-Fi**'s data standards provide a student-centric K–12 data model with extension mechanisms, and Ed-Fi already includes special-education program and eligibility associations for program-level interoperability.

One integration nuance is important: Ed-Fi can represent special-education program participation and eligibility, but it is not, by itself, a complete canonical IEP implementation model for lesson alignment, accommodations-in-context, provenance, and human-review workflow states. Districts therefore need a canonical application schema sitting above the interoperability layer. Ed-Fi is useful as a transport and normalization substrate, not as the entire application semantics layer.

## Privacy, security, and compliance engineering

The system should treat student data as highly sensitive operational data. The architecture should minimize exposure by default: retrieve only the minimum record slice needed for a task, separate student-specific corpora from general policy corpora, redact or tokenize identifiers in nonessential logs, and store prompts, outputs, and feedback only when the district has intentionally enabled and contractually approved that behavior. NIST's generative-AI profile is a useful governance backdrop here because it frames GenAI deployment as an explicit risk-management problem rather than a pure feature-delivery problem.

FERPA compliance should be operationalized in four concrete ways:

1. Districts should execute contracts that establish direct control, purpose limitation, redisclosure limits, and destruction obligations.
2. The application should use role-based access tied to legitimate educational interest.
3. All prompts and retrieved evidence should be attributable to an authorized user and task.
4. No product telemetry or model-improvement pathway should be enabled unless the district has reviewed it and accepted it.

For provider selection, **configuration matters as much as brand**. Official platform documentation shows meaningful differences:

- [OpenAI](https://openai.com) states that enterprise/business data are not used for training by default, and its API docs state that API data are not used to train or improve models unless customers explicitly opt in; it also documents default abuse-monitoring logs up to 30 days and special controls such as Zero Data Retention or Modified Abuse Monitoring for eligible customers.
- [Anthropic](https://www.anthropic.com) states that by default it will not use inputs or outputs from commercial products such as Claude for Work and the Anthropic API to train models, while feedback pathways can change that behavior.
- [Microsoft Azure Foundry](https://learn.microsoft.com/en-us/azure/foundry/) states that prompts, completions, and training data are not available to other customers or to model providers, are not used to train foundation models without permission, and are encrypted at rest in the customer tenant, but it also documents review and storage behavior for certain features and abuse monitoring.
- [Google Cloud Vertex AI](https://cloud.google.com/vertex-ai) documents that it will not use customer data to train or fine-tune AI/ML models without prior permission or instruction and provides detailed notes about data residency, zero-data-retention conditions, grounding exceptions, and in-memory caching.
- [Amazon Bedrock](https://aws.amazon.com/bedrock/) documents IAM-based access patterns, required TLS 1.2+, CloudTrail logging, and sensitive-information guardrails that can block or mask PII in prompts or responses.

A district-grade system should also implement **explainability-by-design**. Every output should carry: source documents used; retrieved policy items; rule IDs triggered; model version; prompt version; structured confidence; and reviewer identity. The important output is not just "the answer," but the evidence chain that explains how the answer was formed.

## Evaluation, testing, and deployment

There is no public benchmark that fully captures U.S. district-specific IEP implementation and compliance. The right evaluation strategy therefore uses three layers: public benchmarks for component quality, synthetic district-specific test sets for edge cases, and de-identified local gold sets for acceptance testing.

### Suggested metric and dataset stack

| Layer | What to measure | Suggested datasets / sources |
|---|---|---|
| Document extraction | Field-level precision/recall/F1, exact-match rate, relation accuracy, confidence calibration | FUNSD; local de-identified IEP pages; synthetic district forms |
| Lesson-to-IEP matching | Accommodation coverage recall, false-alert rate, goal-link accuracy, reviewer acceptance | Local gold set of lesson plans and reviewed accommodations |
| Draft generation | Unsupported-claim rate, citation coverage rate, edit distance, time-to-approve | Local human-reviewed draft corpus; RAGTruth-style hallucination checks |
| Pedagogical explanation quality | Accuracy on pedagogical and SEND reasoning; harmful guidance rate | Pedagogy Benchmark / SEND subset; district rubric |
| Robustness | Template drift, OCR corruption, adversarial prompt injection, missing-page handling | Synthetic perturbation suite; red-team prompts |
| Fairness | Subgroup deltas in alert rates, acceptance rates, and false positives | Local holdout stratified by grade band, disability category, EL status, school context |

Public research supports each of these layers. FUNSD supports form understanding; LayoutLMv3 and Donut are useful baselines for document AI; the Pedagogy Benchmark includes a SEND-oriented set of questions; and RAGTruth provides a manually annotated RAG hallucination corpus with nearly 18,000 responses.

Human review should itself be measured, because the product's value is not "fully automatic generation"; it is high-quality human throughput. Acceptance metrics should therefore include reviewer acceptance rate, average revision time, average edits per approved artifact, disagreement rate between teacher and coordinator reviewers, and the fraction of outputs that can be approved "as is." Existing market entrants in this space explicitly center AI-assisted drafts, progress monitoring, and teacher review rather than full autonomy, which is directionally consistent with this recommendation.

### Testing strategies

- **Human review studies** before any writing to production systems.
- **Shadow mode** in which the system generates analyses without affecting teacher workflow.
- **A/B pilots** on narrow tasks such as accommodation reminders or progress-note drafting.
- **Red-teaming** for privacy leakage, prompt injection, unsupported recommendations, and unsafe generalization.
- **Synthetic edge-case generation** for missing pages, contradictory services, low-quality scans, and cross-state rule conflicts.

These strategies align with current education-LLM surveys and NIST's GenAI risk-management framing, both of which emphasize privacy, bias, hallucination, and ecosystem integration as operational challenges.

### Deployment and monitoring

The deployment target should expose the system to real traffic gradually. Start with read-only extraction, then draft-only copilots, then approved write-backs to task queues, and only finally limited write-backs to district systems. At every stage, monitor latency, retrieval hit quality, fallback rates, unsupported-claim rates, reviewer override rates, and sensitive-data incidents. Framework documentation now makes this technically feasible: LangGraph emphasizes durable execution and human-in-the-loop; Microsoft's newer Agent Framework emphasizes telemetry and type safety; Temporal provides durable workflow execution; and vLLM exposes production metrics suitable for Prometheus-based monitoring.

Versioning should be explicit across models, prompts, schemas, policies, and retrieval corpora. A compliance defect can originate in any of those layers, so rollback must be possible at each layer independently. The district should treat policy/rules bundles almost like software releases, with release notes stating what changed and which outputs may be affected.

## Vendor and open-source options

### Vendor tradeoffs

| Layer | Strong options | When they fit best | Main cautions |
|---|---|---|---|
| Closed model APIs | [OpenAI](https://openai.com), [Anthropic](https://www.anthropic.com), [Microsoft Azure Foundry](https://learn.microsoft.com/en-us/azure/foundry/), [Google Cloud Vertex AI](https://cloud.google.com/vertex-ai), [Amazon Bedrock](https://aws.amazon.com/bedrock/) | Fastest route to high-quality structured outputs and tool use | Review retention, abuse monitoring, feedback behavior, and region controls carefully |
| Self-hostable model path | [Mistral AI](https://mistral.ai) self-deployment plus [vLLM](https://docs.vllm.ai/en/latest/) serving | Districts needing stricter deployment control or on-prem/VPC options | Higher infra/MLOps burden; evaluation burden shifts to the district |
| Document extraction | [Azure Document Intelligence](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/), [Google Document AI](https://cloud.google.com/document-ai), [Amazon Textract](https://aws.amazon.com/textract/), [Mistral Document AI](https://mistral.ai/solutions/document-ai), plus LayoutLMv3 / Donut | Rapid extraction from forms, tables, OCR-heavy records | Public benchmark performance does not equal district IEP semantic accuracy; local gold sets still required |
| Vector / retrieval store | [Pinecone](https://www.pinecone.io), [Weaviate](https://weaviate.io), [Qdrant](https://qdrant.tech), PostgreSQL/pgvector | Policy corpora, lesson corpora, and evidence retrieval | Check encryption, tenant isolation, RBAC, and self-host maturity |
| Orchestration | [LangGraph](https://docs.langchain.com/oss/python/langgraph/overview), [Semantic Kernel](https://learn.microsoft.com/en-us/semantic-kernel/overview/), [Microsoft Agent Framework](https://learn.microsoft.com/en-us/agent-framework/overview/), [Temporal](https://temporal.io/) | Durable, reviewable workflows with clear checkpoints | Avoid adopting experimental features as the system-of-record backbone without fallback paths |

### Two recommended reference stacks

A **cloud-first district stack** would use a managed document extractor, a closed model API with structured outputs, a managed vector store, and durable orchestration with explicit approvals. It is the fastest path to value if procurement accepts the platform's data-handling profile.

A **control-first district stack** would use self-hosted or tightly isolated document AI where needed, host open-weight or commercially licensed self-deployed models behind vLLM, keep retrieval inside the district's network boundary, and use Temporal or another durable-workflow runtime for strict write controls. This is the better fit if on-prem or high-control deployment is a hard requirement, though it usually costs more operationally and lengthens the roadmap.

## Roadmap, MVP plan, risks, and recommendations

### Concise MVP plan

The MVP should do only four things, but do them well:

1. **Ingest** IEP packets and normalize them into a canonical schema.
2. **Analyze** lesson plans and assignments against student accommodations, AT, goals, and service context.
3. **Capture** progress evidence and draft progress-note/report language with source links.
4. **Surface** missing information, rule conflicts, and deadlines to staff in a review queue.

Everything else — family-facing messaging, automatic write-back into the official IEP as system-of-record, autonomous compliance judgments, or generalized tutoring — should wait. This scope matches both the legal structure of IDEA and the teacher-workflow priorities emphasized in the uploaded discussion.

### Illustrative roadmap and effort estimate

No specific budget constraint was provided, so the estimate below is an illustrative planning estimate, not a sourced market quote. For a district-grade MVP, a realistic team is: 1 product manager, 2–3 full-stack engineers, 1 ML/NLP engineer, 1 data/integration engineer, 0.5 security engineer, 0.5 legal/privacy support, and 1–2 district SMEs part-time. A reasonable initial effort is 12–16 weeks for MVP and 6–9 months for production hardening. A rough implementation estimate is $300k–$900k for MVP and first pilot, excluding major enterprise licensing or district-specific procurement overhead.

```mermaid
gantt
    title MVP and pilot timeline
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d
    section Product and policy
    Requirements and legal mapping       :a1, 2026-05-17, 14d
    Federal/state/district rule packs    :a2, after a1, 21d
    section Core platform
    Intake and schema extraction         :b1, 2026-05-24, 28d
    Retrieval and rules engine           :b2, after b1, 21d
    Structured drafting and review UI    :b3, after b2, 21d
    section Pilot features
    Lesson accommodation checker         :c1, 2026-07-05, 21d
    Progress-note drafting               :c2, after c1, 14d
    section Validation
    Red-team and acceptance testing      :d1, 2026-08-02, 14d
    District pilot                       :d2, after d1, 21d
```

### Risk heatmap

| Risk | Likelihood | Impact | Heat | Mitigation |
|---|---|---|---|---|
| Hallucinated compliance statement | Medium | Very high | Severe | Rules engine first; evidence-required outputs; block uncited answers |
| Bad extraction from noisy records | High | High | Severe | Human review for low-confidence fields; gold sets; hybrid OCR + schema validation |
| Privacy leakage via logs/feedback | Medium | Very high | Severe | Disable/contract-control feedback paths; redact logs; tenant isolation; retention review |
| Bias or inconsistent alerting across student groups | Medium | High | High | Subgroup evaluations; counterfactual tests; reviewer monitoring |
| Prompt injection through uploaded docs or web content | Medium | High | High | Retrieval isolation; content sanitization; allowlisted tools only |
| Workflow rejection by teachers | Medium | High | High | Narrow MVP; high-precision alerts; measure acceptance and edit distance |
| State-rule drift or district-policy drift | High | Medium | High | Versioned policy packs; release notes; policy-owner sign-off |

This heatmap follows the main failure classes in NIST's GenAI risk framing, RAG hallucination evaluation work, and the operational constraints documented in education-focused LLM surveys.

### Final recommendations

The most actionable path is:

1. Build a canonical IEP schema first and treat free text as a view, not the system of record.
2. Put a deterministic rules layer ahead of the LLM for completeness, timing, service-pattern, and state-overlay checks.
3. Restrict the LLM to structured extraction, evidence-linked explanation, lesson analysis, and drafting.
4. Require human approval for all compliance-facing outputs and all write-backs to district systems.
5. Evaluate the system by reviewer acceptance, unsupported-claim rate, and accommodation coverage recall, not by generic chatbot satisfaction metrics.
6. Procure with privacy configuration review as a go-live blocker, because provider defaults and optional features materially affect retention and review behavior.

## Open questions and limitations

This report is high-confidence on the architecture pattern, governance model, and evaluation approach, but several implementation details remain district-specific. The largest open questions are: which state or states the district must support first; whether the district's official system of record is a SPED platform, SIS extension, or separate workflow system; whether cloud deployment is acceptable under procurement and union policy; and whether multilingual family-facing workflows are in scope. Those decisions will materially affect the rule-pack design, integration shape, hosting model, and vendor shortlist. The public benchmark ecosystem is also still incomplete for end-to-end IEP compliance, so any district should expect to create a local gold-standard evaluation set before production rollout.

## Sources

### IDEA regulations and OSEP guidance

- 34 CFR §300.320 — Definition of individualized education program. <https://sites.ed.gov/idea/regs/b/d/300.320>
- 34 CFR §300.39 — Special education. <https://sites.ed.gov/idea/regs/b/a/300.39>
- 34 CFR §300.114 — LRE requirements. <https://sites.ed.gov/idea/regs/b/b/300.114>
- 34 CFR §300.321 — IEP Team. <https://sites.ed.gov/idea/regs/b/d/300.321>
- 34 CFR §300.324(a) — Development, review, and revision of IEP. <https://sites.ed.gov/idea/regs/b/d/300.324/a/>
- About IDEA. <https://sites.ed.gov/idea/>
- OSEP Dear Colleague Letter on Building and Sustaining Inclusive Educational Practices (Jan 17, 2025). <https://sites.ed.gov/idea/idea-files/dear-colleague-letter-on-building-and-sustaining-inclusive-educational-practices/>
- OSEP Dear Colleague Letter on Assistive Technology (Jan 22, 2024). <https://sites.ed.gov/idea/idea-files/dear-colleague-letter-on-the-provision-of-assistive-technology-devices-and-services-for-children-with-disabilities-under-the-individuals-with-disabilities-education-act/>
- Myths and Facts Surrounding Assistive Technology Devices and Services (Jan 2024).
- OSEP Policy Letter to McAndrews and Ramirez (Sept 5, 2024) on specially designed instruction.
- OSEP Policy Letter to Tymeson (July 30, 2024).
- U.S. Department of Education AI Guidance. <https://www.ed.gov/laws-and-policy/ai-guidance>

### FERPA / student privacy

- Who is a "school official" under FERPA? <https://studentprivacy.ed.gov/faq/who-school-official-under-ferpa>
- Responsibilities of Third-Party Service Providers under FERPA.
- FERPA — Family Educational Rights and Privacy Act. <https://studentprivacy.ed.gov/ferpa>

### Federal data: NCES and GAO

- NCES — Students with Disabilities (Condition of Education). <https://nces.ed.gov/programs/coe/indicator/cgg/students-with-disabilities>
- NCES School Pulse Panel — special education vacancies (2024–25). <https://nces.ed.gov/surveys/spp/results.asp>
- GAO-24-106264 — Special Education: Education Needs School- and District-Level Data. <https://www.gao.gov/products/gao-24-106264>
- GAO — Students With Disabilities: Assistive Technology Challenges and Resources (Dec 2025). <https://www.gao.gov/products/gao-26-107090>

### State guidance

- **Virginia** — Standards-Based IEP. <https://www.doe.virginia.gov/programs-services/special-education/technical-assistance-professional-development/e-learning/standards-based-iep>
- **Virginia** — IEP & Instruction page (draft-IEP advance notice).
- **Washington (OSPI)** — Comprehensive Inclusive Education in Washington. <https://ospi.k12.wa.us/student-success/special-education/comprehensive-inclusive-education>
- **Washington (OSPI)** — Step 3: Education Day-at-a-Glance.
- **Washington (OSPI)** — Every Minute Counts: Calculating IEP Services (Nov 18, 2024).
- **Utah** — IEP Reflective Framework: Accommodations and Modifications. <https://schools.utah.gov/specialeducation/programs/iepreflectiveframework>

### Pedagogical frameworks and evidence

- CAST — UDL Guidelines 3.0 (2024).
- IES What Works Clearinghouse — Practice Guides. <https://ies.ed.gov/ncee/wwc/PracticeGuides>
- WWC — Instruction for Children with Special Needs. <https://ies.ed.gov/ncee/wwc/FWW/Results?filters=,SwD>

### NIST AI risk management

- NIST AI Risk Management Framework. <https://www.nist.gov/itl/ai-risk-management-framework>
- NIST AI 600-1 — Generative AI Profile. <https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf>
- NIST AI 100-2 E2025 — Adversarial Machine Learning Taxonomy. <https://csrc.nist.gov/pubs/ai/100/2/e2025/final>

### Model vendor documentation (privacy, structured outputs, tool use)

- OpenAI — Enterprise privacy. <https://openai.com/enterprise-privacy/>
- OpenAI — Data controls in the OpenAI platform. <https://developers.openai.com/api/docs/guides/your-data>
- OpenAI — Structured model outputs. <https://developers.openai.com/api/docs/guides/structured-outputs>
- Anthropic — Is my data used for model training? <https://privacy.anthropic.com/en/articles/7996868-is-my-data-used-for-model-training>
- Anthropic Trust Center. <https://trust.anthropic.com/>
- Anthropic — Tool use with Claude. <https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview>
- Microsoft Azure Foundry — Data, privacy, and security. <https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy>
- Microsoft Azure — Structured outputs. <https://learn.microsoft.com/en-us/azure/ai-services/openai/how-to/structured-outputs>
- Microsoft Azure Document Intelligence. <https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/>
- Google Cloud Vertex AI — Zero Data Retention. <https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention>
- Google Cloud Vertex AI — Data residency. <https://cloud.google.com/vertex-ai/generative-ai/docs/data-governance>
- Google Cloud Document AI — Form Parser. <https://cloud.google.com/document-ai/docs/form-parser>
- Amazon Bedrock — Data protection. <https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html>
- Amazon Bedrock — Sensitive information filters (guardrails). <https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-sensitive-filters.html>
- Amazon Textract documentation. <https://docs.aws.amazon.com/textract/>
- Mistral AI — Privacy. <https://docs.mistral.ai/getting-started/privacy/>
- Mistral AI — Self-Deployment. <https://docs.mistral.ai/models/deployment/local-deployment>
- Mistral OCR — Document AI. <https://mistral.ai/solutions/document-ai>
- vLLM — Documentation. <https://docs.vllm.ai/en/latest/>
- vLLM — Production metrics. <https://docs.vllm.ai/en/latest/usage/metrics.html>

### Orchestration and agent frameworks

- LangGraph overview. <https://docs.langchain.com/oss/python/langgraph/overview>
- LangGraph workflows and agents. <https://docs.langchain.com/oss/python/langgraph/workflows-agents>
- Microsoft Semantic Kernel. <https://learn.microsoft.com/en-us/semantic-kernel/overview/>
- Microsoft Agent Framework Overview. <https://learn.microsoft.com/en-us/agent-framework/overview/>
- Temporal — Durable execution. <https://temporal.io/>
- CrewAI documentation. <https://docs.crewai.com/>
- Haystack — Agents. <https://docs.haystack.deepset.ai/docs/agents>

### Vector stores

- Pinecone — Security overview. <https://docs.pinecone.io/guides/production/security-overview>
- Weaviate — Security. <https://weaviate.io/security>
- Qdrant — Security. <https://qdrant.tech/documentation/guides/security/>

### Document AI benchmarks and models

- FUNSD — Form Understanding in Noisy Scanned Documents. <https://guillaumejaume.github.io/FUNSD/>
- FUNSD paper — arXiv:1905.13538. <https://arxiv.org/abs/1905.13538>
- LayoutLMv3 — arXiv:2204.08387. <https://arxiv.org/abs/2204.08387>
- Donut — OCR-free Document Understanding Transformer. <https://arxiv.org/abs/2111.15664>
- CORD-v2 receipt dataset (HuggingFace). <https://huggingface.co/datasets/naver-clova-ix/cord-v2>

### K–12 interoperability standards

- 1EdTech OneRoster. <https://www.1edtech.org/standards/oneroster>
- 1EdTech Learning Tools Interoperability (LTI). <https://www.1edtech.org/standards/lti>
- Ed-Fi Data Standard. <https://www.ed-fi.org/data-standard/>
- Ed-Fi Data Standard documentation. <https://docs.ed-fi.org/reference/data-exchange/data-standards/>
- Ed-Fi — Alternative and Supplemental Services Domain. <https://docs.ed-fi.org/reference/data-exchange/data-standards/v50/alternative-and-supplemental-services/>
- CEDS / SIF Special Education Data Model (SEDM). <https://files.a4l.org/SEDM_in_CEDS.pdf>

### Research papers

- Lewis et al. — Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (arXiv:2005.11401). <https://arxiv.org/abs/2005.11401>
- Yao et al. — ReAct: Synergizing Reasoning and Acting in Language Models (arXiv:2210.03629). <https://arxiv.org/abs/2210.03629>
- Niu et al. — RAGTruth: A Hallucination Corpus for Developing Trustworthy Retrieval-Augmented Language Models (arXiv:2401.00396). <https://arxiv.org/abs/2401.00396>
- Sardana et al. — Real-Time Evaluation Models for RAG (arXiv:2503.11733). <https://arxiv.org/html/2503.11733v1>
- Lelièvre et al. — Benchmarking the Pedagogical Knowledge of Large Language Models (Pedagogy Benchmark, with SEND subset).
- Xu et al. — Large Language Models for Education: A Survey.
- LLM Agents for Education: Advances and Applications (arXiv, 2025).
- Risks of Large Language Models in Education (systematic review, 2025).

### Industry / market

- Existing AI-assisted IEP drafting platforms (market scan; specific vendor URLs intentionally omitted).
