# IEP-Linked Assessment Tracking for Students With Disabilities

Date added: 2026-05-08

Status: research note for the IEP implementation and differentiation workstream. Updated with additional policy, literature, product, and MVP material supplied in the working thread.

## Executive Summary

Building an IEP-linked assessment system requires aligning frequent, structured data collection with legal requirements and daily instructional practice. IDEA requires each IEP to include measurable annual goals and to describe how the child's progress toward those goals will be measured and when periodic progress reports will be provided. Guidance from IRIS and parent-facing technical assistance materials emphasizes objective numeric data, collected systematically, graphed, analyzed, and used to make instructional decisions rather than relying on anecdotes or unstructured teacher observation alone.

The most defensible architecture is an **IEP-linked assessment event layer**. Every observation, probe, rubric score, pass/fail check, quiz result, work sample, photo, OCR extract, audio/video clip, imported benchmark score, or service log should attach to the active IEP version, one or more goals/objectives, the lesson or service context, the assessor, the accommodations and supports actually used, and the evidence artifact that supports the entry.

Good practice is to report progress on IEP goals at least as often as general-education report cards, even though federal law leaves exact timing and format to state and local officials. States and districts often add specificity. New Jersey regulations require parents of students with disabilities to be informed of progress at least as often as parents of nondisabled students. Texas SPED Support provides resources for collecting and analyzing IEP-aligned data, documenting progress, and communicating with families and IEP teams.

Research shows that reliable progress monitoring requires standardized measures and training. Curriculum-Based Measurement (CBM) methods such as 1-minute oral reading fluency probes and timed math computation probes are highly reliable and valid when standardized and repeated with equivalent forms. Direct Behavior Rating (DBR) and other single-item rating scales offer flexible, efficient ways to capture behavior or on-task performance, but they require clear definitions, anchored scales, and rater training. Data-Based Individualization (DBI) provides a framework for using this data to intensify instruction when students are off track.

The product thesis is therefore not "OCR-first" or "AI-first." It is **workflow-first, schema-first, and evidence-first**. Mobile quick entry should be a first-class surface. OCR/photo capture should be a secondary evidence-ingestion path. Automated extraction or classification should output confidence, provenance, and a review state rather than silently writing to the record.

Existing products capture pieces of the puzzle. Khan Academy, Google Classroom, and Canvas capture academic activity, mastery, grades, submissions, or rubric scores. Seesaw captures multimodal artifacts and family-visible portfolios. DIBELS, FastBridge, and aimswebPlus provide validated academic probes and graphing. Behavior apps capture frequency, points, or rating-style behavior data. IEP systems such as PowerSchool Special Programs, Frontline, Brolly, and fastIEP support compliance workflows, service logs, progress notes, or goal tracking. The gap is a unified, rights-aware, low-burden operating layer that ties classroom/service evidence back to IEP obligations.

The recommended MVP is a mobile-first event-logging system where teachers and service providers can tap to record each student's response to instruction, accommodation, prompt, or service interaction. A backend `AssessmentEvent` model records student ID, active IEP version, goal ID, outcome, support provided, score, scale, evidence reference, assessor, and review state. Each event is automatically graphed against the IEP goal criterion. Team reviews of aggregated data should trigger DBI steps as needed. Key risks include FERPA privacy, data security, teacher workload, due-process accuracy, and rating bias; the mitigations are secure access, minimal required fields, audit trails, review states, objective probes where possible, and calibration routines for subjective measures.

## Scope and Analytical Frame

This report assumes no special district policy, no state-specific workflow override, no fixed budget cap, and no requirement to replace existing SIS, LMS, or special-education systems immediately. It therefore recommends a **federal-core / state-overlay / district-policy** model:

- The federal core comes from IDEA and FERPA.
- State overlays handle forms, timelines, terminology, progress-report expectations, and local reporting logic.
- District policy governs support catalogs, access rules, parent-facing workflows, retention, consent, media handling, and write-back permissions.

The local documents already point in this direction. [better-iep-implementation.md](better-iep-implementation.md) frames the buyer problem as proving implementation and progress monitoring. [designing-social-rights-graph-iep-platform.md](designing-social-rights-graph-iep-platform.md) frames the model as a rights-and-responsibilities graph over a relational system of record. [udl-hlp-iep-support-model.md](udl-hlp-iep-support-model.md) frames UDL, HLP, and DBI as the instructional scaffold. [llm-agent-systems-iep-implementation.md](llm-agent-systems-iep-implementation.md) frames the AI layer as bounded extraction, retrieval, and drafting. [iep-software-gaps.md](iep-software-gaps.md) frames the market gap as fragmented workflow rather than missing prose generation.

## Assessment Methods in Special Education

A variety of assessment types are used to monitor IEP goals and student skills. Objective, standardized measures such as CBM probes, checklist scores, and frequency counts yield more reliable data than ad hoc observation. Scales and rubrics can be useful, but only when they have clear anchors and training to avoid rater drift. Frequency varies by method: academic probes are often weekly or biweekly, behavior ratings can be daily, service logs should be recorded per session, and portfolios usually accumulate more slowly.

All methods must respect FERPA and IDEA records rules. Scores, notes, photos, videos, and recordings become education records when maintained by the school or its authorized provider. Media capture especially needs clear consent, access, retention, and family-visibility policy.

### Table 1: Assessment Method Comparison

| Method | Best use cases | Measurement / rules | Reliability / training | Frequency | Privacy / IDEA considerations | Example tools |
| --- | --- | --- | --- | --- | --- | --- |
| Pass/fail correctness | Discrete tasks, word lists, short quizzes, one-step skill checks | Pass can mean 100% correct, criterion met, or a set percent cutoff | High if items are equivalent; requires comparable task difficulty | Per assignment or targeted probe | Standard education record; FERPA applies to stored scores | Google Forms, LMS quizzes, Khan Academy |
| Independence / prompt scale | Goals involving independence, prompts, cues, self-help, reading with supports | Hierarchical levels such as independent, gestural prompt, verbal prompt, model, physical prompt | Moderate; needs clear definitions for each prompt level and staff calibration | Each session or target task | Prompt context matters for interpreting goal progress | Classroom checklists, custom apps |
| Numeric rating scale | Behavior intensity, engagement, persistence, self-regulation, effort | Anchored 1-5, 1-10, or percent scale | Subjective; reliability improves with anchors and rater training | Daily, weekly, or per lesson | Identifiable ratings are education records | DBR forms, Tier 2/PBIS apps, spreadsheets |
| Analytic rubric | Writing, projects, presentations, multi-step performance | Multiple criteria with explicit descriptors and score bands | High when rubric is clear; inter-rater training recommended | Per assignment/project | Work examples and rubric artifacts may require consent/visibility rules | Seesaw, Canvas, Schoology rubrics |
| Curriculum-Based Measurement (CBM) / General Outcome Measures | Reading fluency, math computation, spelling/writing fluency, other core academic skills | Timed probes such as 1-minute oral reading or 2-minute math; count correct per minute or correct digits | Very high when standardized with alternate equivalent forms | Weekly or biweekly | Scores require secure storage and careful interpretation against goal line | DIBELS, FastBridge, aimswebPlus |
| Direct Behavior Rating (DBR) | On-task behavior, disruptive behavior, social engagement, academic engagement | Teacher rates percent of an observation interval or anchored scale immediately after observation | Moderate to strong when behaviors are defined and raters receive brief training | Daily, weekly, or intervention-session based | Ratings should be tied to target behavior and observation window | UConn DBR materials, behavior apps |
| Frequency / duration | Behavior counts, opportunities, time on task, latency, service-related occurrences | Event count, rate per period, stopwatch duration, latency to response | High if protocol is simple and followed consistently | Per class, observation window, or session | Records should include observation window and context | ClassDojo-style counts, stopwatch apps, custom logs |
| Service logs | Therapy, related services, specially designed instruction, counseling, consultation | Date, provider, minutes delivered, status, missed reason, goal/service area | Administrative accuracy depends on provider diligence; systems can enforce completeness | Every service session | Service minutes are compliance-sensitive and must be auditable | Frontline, PowerSchool, Brolly, fastIEP |
| Imported platform data | Edtech practice, LMS grades, adaptive software, benchmark systems | Vendor-generated scores such as mastery percent, activity completion, grade, fluency, benchmark level | Depends on vendor psychometrics and scoring rules | Continuous or per platform use | Data-sharing agreements and mapping to IEP goals are required | Khan Academy, LMS gradebooks, NWEA, FastBridge |
| Portfolio artifacts | Writing samples, projects, artwork, task photos, student reflections | Qualitative evidence; can be quantified with rubric or checklist | Less a measure than evidence unless scored against a rule | Periodic, often quarterly or unit-based | Photos/videos/student work require consent, access, and retention rules | Seesaw, FreshGrade, Google Drive |
| Audio/video samples | Speech-language, reading aloud, social communication, oral presentation, behavior review | Recorded task or interaction scored later by rubric/checklist | Depends on evaluator calibration; useful for review and team discussion | As needed | Higher privacy concern; require strict access and retention policy | Device recorder, speech apps, secure portfolio tools |

## Policy and Guidance on Progress Monitoring

### IDEA requirements

IDEA requires each IEP to include measurable annual goals and a description of how the child's progress toward meeting those goals will be measured. It also requires the IEP to state when periodic reports on progress will be provided, such as through quarterly or other periodic reports concurrent with report cards. This means every annual goal should have evaluation criteria, a measurement method, and a reporting cadence.

Evaluation criteria should be objective and measurable. A progress rule such as "90% accuracy," "18 out of 20 words correct in each of 5 trials," "95 words correct per minute," or "4 out of 5 independent opportunities" is much more defensible than "improving" or "making progress."

### Federal guidance and case implications

OSEP and technical assistance materials emphasize ongoing communication about progress. Parent-facing guidance notes that IDEA does not require report cards or quarterly reports by name, but uses periodic reports as examples and leaves the specific timing and format to state and local officials. IRIS provides a practical rule of thumb: report progress on annual goals at least as often as parents of students without disabilities receive progress reports.

The key implementation implication is that vague reports such as "progressing" or "progressing inconsistently" are weak when the IEP itself includes measurable criteria. Reports should show actual performance against the stated criterion. If the goal says a student will read 90 WPM, the report should show actual WPM data over the reporting period.

### State and district overlays

States often supplement IDEA. New Jersey regulations require an IEP to include a statement of how progress will be measured and how parents will be informed; they also require parents of students with disabilities to be informed of progress at least as often as parents of nondisabled students. Texas SPED Support frames data collection and progress monitoring as supporting IEP-aligned data collection, progress tracking, family communication, and informed instructional decisions.

The design implication is that the product should not hard-code one reporting cadence. It should support a federal core plus configurable state and district overlays: report-card-aligned reports, quarterly reports, progress notes, parent portal updates, and meeting packets can all be generated from the same underlying event stream.

## Literature Review: CBM, DBI, DBR, and Progress-Monitoring Practice

### Curriculum-Based Measurement and General Outcome Measures

CBM is a well-researched approach originating in special education to measure core academic skills through brief, repeated probes. Examples include 1-minute oral reading fluency passages and timed math computation probes. The strength of CBM is not just that it is short; it is that reliability and validity come from standardized observational procedures, repeated sampling, and alternate equivalent forms. Repeated observations across different but equivalent stimulus materials help distinguish true growth from memorization or practice effects.

CBM is often used as a General Outcome Measure (GOM). GOM tracks long-term growth toward an annual goal or broad academic outcome. IRIS distinguishes GOM from Mastery Measurement (MM): GOM tracks long-term progress across a year, while MM checks short-term mastery of specific skills or units. Both can belong in an IEP-linked assessment system, but they should not be mixed without labels and roll-up rules.

### Data-Based Individualization

DBI is an intensive-intervention framework that uses assessment data, validated interventions, and research-based adaptations to individualize instruction. In practice, DBI asks teams to implement an intervention, monitor progress, analyze response, adapt the intervention when response is inadequate, and continue monitoring.

For product design, DBI argues for a decision loop, not just a dashboard. The system should show whether a student is on track against an aimline or goal criterion, whether implementation fidelity is sufficient, whether enough data points exist to make a decision, and whether a team review should be triggered.

### Direct Behavior Rating and rating scales

DBR is a flexible method in which teachers rate target behavior after an observation period, often as a percentage of time or on a short anchored scale. DBR can connect assessment, communication, and intervention because it is efficient enough for classroom use while still more structured than narrative observation. Its limits are equally important: the behavior must be defined, the observation window must be recorded, and raters need training/calibration.

The product should therefore treat rating scales as structured measures with anchor definitions, not as generic "score 1-5" fields. A DBR-style event should store target behavior, observation window, setting, rater, anchor version, and any intervention/support condition.

### Progress-monitoring best practices

Across IRIS, NCII, and DBI-oriented guidance, the recurring practices are:

- Use objective measures where possible.
- Measure frequently and consistently.
- Graph the data against goal criteria or an aimline.
- Align the measure directly to the IEP goal's performance criteria.
- Keep the process feasible enough to be implemented with fidelity.
- Train staff on standardized probes, rubrics, prompts, and rating anchors.
- Use the data to adjust instruction, not merely to complete quarterly paperwork.

The product corollary is that the minimum viable data capture must be fast, but the minimum viable data model must still be rigorous.

## Design Requirements by Dimension

### Assessment modalities

Best practice is to support multiple modalities but assign each a clear role:

- Use manual pass/fail for discrete skill checks.
- Use numeric scales for intensity, self-regulation, persistence, or engagement where anchored descriptors exist.
- Use rubrics for multi-criterion performance.
- Use time-on-task and frequency counts for behavior and functioning with explicit observation windows.
- Use observational notes as contextual secondary evidence rather than the sole basis of progress decisions.
- Use audio, video, photos, and scanned work as artifacts with reviewable provenance.
- Use sensor data only for explicitly governed use cases.
- Use formative quizzes and curriculum-aligned probes for instructional feedback.
- Use CBM for repeated academic progress measures.
- Use standardized tests as low-frequency context rather than the main engine of IEP decision-making.

The concrete integration recommendation is to create a district-governed `assessment_modality` catalog whose entries declare allowed score types, default metadata, evidence requirements, anchor definitions, training requirements, reporting cadence, and roll-up rules for each goal domain.

### Data granularity

Best practice is to store raw data at the lowest useful grain, usually the per-task, per-attempt, or per-observation event, while generating rollups per lesson, day, week, service cycle, and goal-reporting period. That is the only way to support same-day teacher workflow, goal trendlines, and later compliance review without forcing staff to re-enter or reinterpret quarterly summaries.

The risk in coarse-grained systems is that "quarterly progress" appears administratively complete while the underlying data are too sparse or too disconnected from instruction to drive adaptation. The concrete integration recommendation is a multi-grain rollup service: raw `assessment_event` records feed derived `lesson_summary`, `daily_summary`, `goal_trend`, and `report_period_snapshot` views rather than hand-authored aggregate notes.

### Metadata

Best practice is to record the minimum metadata needed to interpret and defend the entry later: `captured_at`, `assessor_id` and role, setting or context, lesson/task identifier, student state if relevant, accommodations and supports delivered, prompt type and prompt level, whether prompts were faded, fidelity notes when needed, source system, and confidence/review state for automated extractions.

IDEA's teacher/provider-access rule makes "who delivered what support" and "what accommodations or modifications were required" especially important. FERPA recordkeeping and direct-control expectations reinforce provenance and authorized-purpose logging. Existing behavior-monitoring approaches such as DBR also depend on rater, defined behavior, and observation context.

The highest risk is creating data that look precise but are uninterpretable because the system omitted support conditions, prompt context, observation window, or measurement context.

### Evidence types

Best practice is to separate evidence artifacts from assessment claims. Photos plus OCR, scanned work, audio/video clips, teacher notes, and progress graphs should all be first-class evidence objects. The claim "student met criterion" should remain a structured assessment event linked to that evidence.

Existing tools show the pieces independently. Seesaw supports multimodal portfolios. FHIR's `DocumentReference` is designed to index documents and binary objects such as photos, videos, and audio recordings. Document-AI platforms provide extracted text and layout rather than educational meaning.

The concrete integration recommendation is a dedicated `evidence_item` model with `artifact_type`, storage reference, text extract, hash, linked event IDs, linked IEP entities, consent/visibility tags, and retention class.

### Storage and schema

Best practice is a canonical IEP-linked schema in the application layer, with append-only event logs, time-series trend materializations, and attachment metadata. The product should not become a pile of disconnected documents and CSV uploads.

The local architecture documents are consistent on this point. One proposes a canonical schema plus bounded AI. Another proposes a relational core with graph projection and explicit `goal_measurement` and `evidence_item` records. Another proposes session logs and evidence samples as the operational heart. Standards should remain transport and federation tools, not the source-of-truth semantics of the application.

The concrete integration recommendation is a Postgres-first canonical model with event sourcing for auditable writes, partitioned assessment events for scale, and an attachment store referenced by immutable IDs and hashes.

### Interoperability

Best practice is layered interoperability:

- Use LTI for LMS launches and context.
- Use OneRoster for rosters/classes and optionally CSV/REST exchange.
- Use xAPI for append-only learning activity statements where appropriate.
- Use SIF/CEDS/SEDM for education data vocabulary alignment.
- Use Ed-Fi where district ecosystems already rely on it.
- Use FHIR only for genuinely health-related data such as therapy or medically relevant observations that require healthcare-style exchange.

The risk is assuming any one standard fully represents IEP implementation semantics. None of them, alone, captures accommodations-in-context, prompt fading, DBR anchor version, service-minute compliance, or evidence review state well enough. Export/import maps should be declarative and versioned, with lossy transforms flagged explicitly.

### Privacy and compliance

Best practice is data minimization, purpose limitation, direct district control, contractually limited vendor use, role/relationship-based access, parent-readable record access, and explicit retention/destruction policy.

Under FERPA, outsourced providers can receive records without consent only if they perform a school function the district would otherwise perform, are under the district's direct control, and use the data only for authorized purposes. Schools must also define who counts as a school official and what legitimate educational interest means. IDEA separately preserves parent rights to inspect and review records and to participate in meetings.

HHS and Education guidance makes clear that school-owned student health records are often FERPA records rather than HIPAA records. HIPAA matters more when data remain in separate covered-provider workflows. For multilingual and accessible parent access, public entities also face DOJ web/mobile accessibility requirements and schools' obligations to communicate with limited-English-proficient families in a language they can understand.

The concrete integration recommendation is to treat privacy and compliance as runtime architecture: row-level access rules, scoped retrieval, parent/family portal views, retention tags, export logs, translation readiness, device-accessible WCAG-conforming surfaces, media consent tags, and audit trails.

### UX and workflows

Best practice is teacher-burden minimization: one-tap status capture, short anchored scales, optional evidence attachment, automatic goal-linking, batch entry where needed, queue-based review for OCR outputs, and offline-first or low-connectivity behavior for classrooms and therapy settings.

The concrete integration recommendation is a three-surface model: staff worklist, mobile quick-entry, and family portal. All three should derive from the same underlying event stream.

### Analytics

Best practice is to distinguish descriptive analytics from decision-support rules. Dashboards should show same-day logging rates, support delivery fidelity, event volume by goal/provider, trendlines, rates of improvement, aimline comparisons, overdue reports, service-minute fulfillment, and missing-evidence alerts.

DBI and NCII support exactly this kind of decision-useful use of progress-monitoring data and emphasize both psychometric rigor and growth standards such as rates of improvement and end-of-year benchmarks. The risk is opaque "AI mastery" scores that are detached from the measurement design or that mix incompatible measures.

The concrete integration recommendation is to ship transparent, configurable default rules. Examples:

- Binary skill mastery over consecutive independent demonstrations.
- Rubric mastery over repeated anchored scores.
- CBM mastery based on slope versus aimline.
- Behavior progress based on frequency/rate or DBR anchor trends within defined observation windows.
- Service fulfillment based on delivered minutes versus IEP-required minutes.

Every alert should explain the underlying data and threshold.

### Automation

Best practice is a narrow automation stack: OCR or document parsing for artifact normalization, classification or tagging for problem type/error type, confidence scoring, and mandatory human review for low-confidence, policy-sensitive, or pedagogically ambiguous outputs.

Official document AI systems already expose that pattern. Azure Document Intelligence exposes extraction and confidence-oriented workflows. Google Document AI supports human-in-the-loop review. Amazon Textract plus Amazon Augmented AI supports confidence-aware review routing. The academic document-understanding literature reinforces why this matters: LayoutLMv3 improves multimodal document modeling; Donut shows why OCR-free approaches can reduce error propagation in some document tasks; FUNSD remains a useful benchmark for noisy scanned forms.

The key risk is treating extracted text or predicted class labels as final educational truth. The concrete integration recommendation is a four-state automation policy: `auto_accepted`, `needs_human_review`, `rejected`, and `revised_by_human`, with thresholds by field type and district risk tolerance.

### Evaluation and validation

Best practice is to validate both the measurement and the workflow. Measurement validation includes reliability, validity, alternate forms where relevant, sensitivity to growth, subgroup performance, and inter-rater agreement for rubric-based or observational measures. NCII's tools charts explicitly rate progress-monitoring tools on reliability, validity, growth standards, and usability. Rubric and inter-rater literature adds a clear message that calibration and rater training materially improve consistency.

The concrete integration recommendation is to require, for every new assessment template, a short validation packet: intended use, standardized anchors, sample artifacts, calibration routine, inter-rater target, and monitoring plan for rating drift.

### Implementation constraints

Best practice is to design for mixed device fleets, variable connectivity, translation/localization needs, and accessibility from the start. Classroom reality and the local gap analysis both point toward Chromebook-heavy and mobile-intermittent environments where documentation must often happen away from desks.

On-device or near-device OCR options can reduce friction and bandwidth dependency. Apple VisionKit live data scanning and Android ML Kit text recognition show that real-time mobile capture is feasible, while CameraX supports Android camera integration.

The concrete integration recommendation is offline-tolerant queueing, deferred sync, language packs, large-touch targets, keyboard and screen-reader support, and strict separation between required fields and optional enrichment so that low-bandwidth use still produces valid minimum records.

## Existing Tools and Models

General-purpose tools provide academic evidence or artifacts but require manual work to tie the data to an IEP. Behavior apps capture valuable engagement/conduct data but are not explicitly tied to IEP goals without customization. IEP/case-management software handles compliance workflows but often lacks the ease of quick classroom evidence capture. Emerging products such as Brolly and fastIEP aim directly at progress-monitoring and service-logging friction.

### Table 2: Representative Product Comparison

| Product / category | Type / domain | Key features | IEP evidence use | Gaps / limitations |
| --- | --- | --- | --- | --- |
| Khan Academy | Online math/ELA practice and mastery learning | Practice, videos, quizzes, teacher dashboard, skill progress, mastery reports | Tracks academic practice, time, skill activity, and mastery for assigned or unassigned work | Not aligned to individual IEP goals by default; no logging of prompts, accommodations, service delivery, or behavior |
| Seesaw / e-portfolio apps | Digital portfolio and assignments | Photos, videos, audio, drawings, uploads, annotation, family access | Excellent for work samples, student reflection, multimodal evidence, and family-visible artifacts | Does not automatically measure IEP progress or tie artifacts to IEP objectives without tagging/scoring |
| DIBELS / FastBridge / aimswebPlus | Curriculum-based and benchmark assessment | Validated probes, fluency scoring, benchmark/progress-monitoring reports, graphs | Strong academic progress-monitoring data for reading, math, and related skills | Academic focus; does not own accommodations, service logs, prompt levels, or IEP implementation context |
| ClassDojo / PBIS apps | Behavior tracking and classroom management | Points, counts, behavior categories, parent communication, classroom reports | Can capture frequency-style behavior data or engagement signals | Designed for general behavior management; IEP linkage, rating anchors, and privacy workflows require care |
| Google Classroom / Canvas / Schoology | LMS / gradebook / rubric systems | Assignment distribution, grading, submissions, rubrics, comments | Useful for task completion, grades, submissions, and rubric-scored work | No native IEP goal model; supports and services are not tracked; data remains siloed unless integrated |
| IEP case-management systems such as PowerSchool, Frontline, IEPDirect, SEIS | Specialized IEP software | IEP documents, goals, compliance workflows, service logs, progress notes, forms | Official record; can generate progress reports and service documentation when used well | Often rigid or cumbersome for quick classroom data entry; progress fields may be underused |
| Brolly / LevelData | IEP service and progress platform | Mobile-friendly service and progress logging, dashboards, goal/service pulls from IEP systems | Explicitly captures service minutes and progress events tied to IEP goals, benchmarks, and objectives | Requires district workflow adoption and integration with existing systems |
| fastIEP | IEP data collection and progress monitoring | Real-time classroom goal data, progress charts, reports, goal authoring support | Built for IEP goal tracking, charting, and export/upload to reporting tools | Vendor-dependent; feature set and integrations vary by district environment |
| Classroom worksheets / Google Sheets | Manual or DIY logging | Teacher-created trackers, checklists, rubrics, point systems | Highly customizable and easy to adapt to specific goals | Error-prone, inconsistent, siloed, hard to audit, difficult to aggregate across teams |

The market remains segmented rather than unified. The integration opportunity is to use these layers together rather than expect any one vendor category to solve the whole problem.

## Canonical Architecture, Schema, and Workflows

The schema below is a synthesis of IDEA's IEP content requirements, teacher/provider access rules, FERPA vendor-control expectations, FHIR document/observation patterns for health-related side data, and the local documents' emphasis on `goal_measurement`, `evidence_item`, canonical schema, and rights-aware storage.

### Table 3: Canonical `assessment_event` Fields

| Field | Type | Maps to IEP entity | Notes |
| --- | --- | --- | --- |
| `assessment_event_id` | UUID | record/audit identity | Immutable primary event key |
| `student_id` | UUID | student | Internal canonical student record |
| `iep_version_id` | UUID | active IEP snapshot | Prevents ambiguity after amendments |
| `goal_id` | UUID | annual goal | Required for goal-linked progress |
| `objective_id` | UUID/null | benchmark or short-term objective | Optional when present |
| `support_id` | UUID/null | accommodation / SAS / SDI support | Captures what was actually used |
| `service_plan_id` | UUID/null | related service or service session | Needed for provider logs |
| `lesson_id` / `task_id` | UUID/string/null | instructional context | Supports per-lesson / per-task analysis |
| `modality` | enum | measurement method | `pass_fail`, `rating_scale`, `rubric`, `cbm`, `quiz`, `observation`, `ocr_work_sample`, `audio_video`, `sensor` |
| `measure_name` | string | progress-measure definition | Example: `oral_reading_fluency_wpm` |
| `score_value` | number/string/bool | event outcome | Stores raw observed value |
| `score_min` / `score_max` | number/null | scale metadata | For ratings/rubrics |
| `result_code` | enum | normalized categorical outcome | Example: `independent`, `with_prompt`, `not_yet` |
| `attempts`, `correct`, `duration_seconds` | number/null | performance details | Supports fine-grained rollups |
| `frequency_count` / `time_on_task_seconds` | number/null | behavioral progress data | Normalize by observation window |
| `prompt_level` | enum/null | prompt metadata | Example: `independent`, `verbal`, `gestural`, `model`, `physical` |
| `prompt_faded` | bool/null | prompt fading | Important for independence tracking |
| `accommodations_used` | UUID[] | assessment accommodations / supports | What was actually delivered |
| `context` | jsonb | class/setting/group/activity | Example: general-ed math, small group, OT room |
| `assessor_id` / `assessor_role` | UUID/string | responsible staff | Teacher, SLP, OT, para, parent, student |
| `captured_at` | timestamp | timing | Canonical event time |
| `source_system` | string | interoperability provenance | manual app, LMS import, OCR pipeline, vendor feed |
| `confidence` | decimal/null | automation confidence | Required for OCR/classification events |
| `review_state` | enum | HITL state | `auto_accepted`, `needs_review`, `approved`, `corrected`, `rejected` |
| `evidence_refs` | UUID[] | linked evidence items | Photos, scans, clips, notes, graphs |
| `retention_tag` | enum | records governance | `operational`, `parent_visible`, `legal_hold`, `delete_at` |
| `visibility_scope` | enum | privacy/access | `staff_only`, `family_visible`, `restricted_clinical` |

### TypeScript design artifact

```typescript
type AssessmentEvent = {
  assessmentEventId: string;
  studentId: string;
  iepVersionId: string;
  goalId: string;
  objectiveId?: string;
  lessonId?: string;
  taskId?: string;
  capturedAt: string;
  capturedBy: string;
  assessorRole: string;
  modality:
    | "pass_fail"
    | "rating_scale"
    | "rubric"
    | "cbm"
    | "quiz"
    | "observation"
    | "ocr_work_sample"
    | "audio_video"
    | "service_log";
  measureName: string;
  resultCode?: "independent" | "with_prompt" | "not_yet" | "absent" | "not_observed";
  scoreValue?: number | string | boolean;
  scoreMin?: number;
  scoreMax?: number;
  attempts?: number;
  correct?: number;
  durationSeconds?: number;
  frequencyCount?: number;
  observationWindowMinutes?: number;
  supportGiven?: string;
  promptLevel?: "independent" | "verbal" | "gestural" | "model" | "physical";
  accommodationsUsed?: string[];
  context?: {
    setting?: string;
    subject?: string;
    activity?: string;
    groupSize?: string;
  };
  evidenceType?: "none" | "note" | "worksheet" | "photo" | "audio" | "video" | "platform_score";
  evidenceRefs?: string[];
  sourceSystem: string;
  confidence?: number;
  reviewState: "pending" | "approved" | "corrected" | "flagged" | "rejected";
};
```

Required fields should be limited to student, active IEP version, goal, timestamp, assessor, modality, measure name, outcome, source system, and review state. Optional fields enrich interpretation without blocking quick entry.

### JSON examples

```json
{
  "assessment_event_id": "evt_9f4c3",
  "student_id": "stu_1021",
  "iep_version_id": "iepv_2026_04_15",
  "goal_id": "goal_reading_1",
  "lesson_id": "lesson_ela_2026_05_08_3",
  "modality": "pass_fail",
  "measure_name": "answered_wh_questions_from_grade_level_text",
  "score_value": true,
  "result_code": "independent",
  "attempts": 5,
  "correct": 5,
  "prompt_level": "independent",
  "prompt_faded": true,
  "accommodations_used": ["acc_text_to_speech", "acc_visual_choices"],
  "context": {
    "setting": "general_ed",
    "group_size": "small_group",
    "subject": "ELA"
  },
  "assessor_id": "person_t_88",
  "assessor_role": "special_education_teacher",
  "captured_at": "2026-05-08T10:24:40-05:00",
  "source_system": "mobile_manual_entry",
  "review_state": "approved",
  "evidence_refs": ["ev_note_301"]
}
```

```json
{
  "assessment_event_id": "evt_1a7d0",
  "student_id": "stu_1021",
  "iep_version_id": "iepv_2026_04_15",
  "goal_id": "goal_self_reg_2",
  "modality": "rating_scale",
  "measure_name": "task_persistence_anchor_scale",
  "score_value": 7,
  "score_min": 1,
  "score_max": 10,
  "result_code": "with_prompt",
  "prompt_level": "verbal",
  "accommodations_used": ["acc_visual_schedule", "acc_break_card"],
  "context": {
    "setting": "general_ed",
    "activity": "independent_work_block",
    "observation_window_minutes": 20
  },
  "assessor_id": "person_t_44",
  "assessor_role": "general_education_teacher",
  "captured_at": "2026-05-08T13:42:10-05:00",
  "source_system": "mobile_manual_entry",
  "review_state": "approved",
  "evidence_refs": ["ev_note_304", "ev_graph_anchor_def_v2"]
}
```

```json
{
  "assessment_event_id": "evt_ocr_44bf",
  "student_id": "stu_1021",
  "iep_version_id": "iepv_2026_04_15",
  "goal_id": "goal_math_3",
  "lesson_id": "lesson_math_2026_05_08_5",
  "modality": "ocr_work_sample",
  "measure_name": "single_digit_addition_with_regrouping_error_analysis",
  "score_value": 6,
  "attempts": 10,
  "correct": 6,
  "result_code": "not_yet",
  "accommodations_used": ["acc_read_aloud_directions"],
  "context": {
    "setting": "general_ed",
    "source_page_count": 1
  },
  "assessor_id": "person_t_44",
  "assessor_role": "general_education_teacher",
  "captured_at": "2026-05-08T15:07:03-05:00",
  "source_system": "mobile_photo_ocr_pipeline",
  "confidence": 0.83,
  "review_state": "needs_review",
  "evidence_refs": ["ev_img_992", "ev_ocr_txt_992"],
  "ml_annotations": {
    "predicted_error_tags": [
      { "label": "place_value_error", "confidence": 0.78 },
      { "label": "operation_confusion", "confidence": 0.22 }
    ]
  }
}
```

## Core UI Surfaces

A workable UI set should include four primary surfaces.

| Surface | Purpose | Core elements |
| --- | --- | --- |
| Staff worklist | Make today's IEP obligations visible in the flow of school | Today's students, active goals/supports, service overlaps, open review items, one-tap quick entry |
| Mobile quick-entry sheet | Let staff capture valid minimum data quickly | Student, goal, modality, result, prompt level, accommodations used, optional note/evidence |
| Capture and review screen | Keep OCR and classification reviewable | Photo/scan, OCR text, predicted tags, confidence, side-by-side correction fields, approve/reject |
| Goal dashboard | Turn approved events into decision-useful progress views | Baseline, target, recent events, trendline, mastery status, parent-visible narrative preview |

## Teacher and Provider Workflow

A pragmatic mobile workflow is:

1. Teacher opens the student card from today's worklist.
2. The app surfaces relevant goals, supports, and active service context for that period.
3. Teacher taps a modality: pass/fail, rating, rubric, frequency, time-on-task, quiz, service log, or capture artifact.
4. If manual, the teacher records the outcome in one or two taps. If capture-based, the camera opens with crop/rotate guidance.
5. The teacher optionally records prompt level, accommodation/support used, and a brief note.
6. OCR/classification runs locally when possible or queues for cloud processing when allowed.
7. The app displays extracted text and any predicted error tags with confidence.
8. The human reviewer accepts, corrects, or rejects the automated suggestion.
9. The approved event is stored, linked to the correct goal/support/service, and rolled into analytics and report drafts.

Service providers use the same event layer to log minutes: select student, service plan, date, minutes delivered, status/missed reason, and goals addressed. This keeps progress data and service-delivery compliance in the same audit model without treating them as the same kind of measurement.

```mermaid
flowchart TD
    A[Instruction or service with support] --> B[Log assessment or service event]
    B --> C[Database and goal chart update]
    C --> D{Enough data for review?}
    D -->|No| E[Continue current plan and collect more data]
    D -->|Yes| F{Goal on track?}
    F -->|Yes| E
    F -->|No| G[IEP team review and DBI decision]
    G --> H[Adjust strategies, supports, services, or measurement plan]
    H --> A
```

```mermaid
flowchart TD
    A[Mobile capture or manual entry] --> B{Artifact provided?}
    B -->|No| C[Create structured assessment event]
    B -->|Yes| D[Image cleanup and page segmentation]
    D --> E[OCR / document parsing]
    E --> F[Classification and error-type tagging]
    F --> G{Confidence above policy threshold?}
    G -->|Yes| H[Provisional structured event]
    G -->|No| I[Human review queue]
    H --> J{Policy requires review?}
    J -->|No| K[Store approved event + evidence item]
    J -->|Yes| I
    I --> L[Reviewer approves / corrects / rejects]
    L --> K
    C --> K
    K --> M[Goal rollups and time-series updates]
    M --> N[Dashboards, alerts, report drafts]
```

## Progress Reporting

The system should generate report-card style summaries for each reporting period. A defensible parent-facing report should include:

- The exact IEP goal or short parent-readable label.
- The measurement method and criterion.
- The number of data points collected.
- Current performance against target.
- A simple graph or trendline.
- A concise narrative generated from approved data only.
- Notes on accommodations, prompts, or service delivery when they materially affect interpretation.

Example: "During this quarter, the student completed 6 oral-reading probes. Scores ranged from 72 to 86 words correct per minute, with the most recent score at 86 WCPM against a 95 WCPM annual target. Text-to-speech was not used during oral reading probes. The current trend is improving but remains below the aimline."

The report generator should not infer mastery from sparse or mixed data. If a goal has too few valid points, the report should say so clearly and trigger a missing-data workflow.

## Risks and Mitigations

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| FERPA / privacy | Scores, notes, media, and service logs are education records | Role/relationship-based access, encryption, district control, purpose limitation, audit logs |
| Media consent | Photos, audio, and video increase privacy exposure | Consent/visibility tags, restricted defaults, retention rules, parent-facing curation |
| HIPAA confusion | Some therapy or school-health data may look clinical | Treat school-maintained records as FERPA unless a separate covered-provider workflow applies |
| Data security and retention | Progress logs may be reviewed in disputes or records requests | Backups, immutable event history, retention schedule, export logs, legal hold tags |
| Teacher burden | Complex tools are not used consistently | One-tap defaults, batch entry, offline sync, minimal required fields, training tied to use cases |
| Accuracy / due-process risk | Logged data may be used in IEP meetings or disputes | Review states, correction history, provenance, supervisor approval for report inclusion |
| Bias and rating drift | Teacher-entered ratings can vary across staff or settings | Objective probes where possible, anchored scales, calibration, drift monitoring |
| Over-automation | OCR/classification can produce false educational claims | Confidence thresholds, human review, no automatic official write-back for ambiguous data |
| Fragmented integrations | LMS/SIS/IEP tools may disagree | Canonical schema, source-system provenance, versioned mapping, lossy-transform warnings |

## MVP and Pilot Plan

### MVP features

The first build should be deliberately narrow:

- Student and active IEP goal lookup.
- Quick event logging with pass/fail, score, prompt level, and optional note.
- Basic service log entry with student, date, minutes, provider, service, and goal tag.
- Database storage with timestamps, assessor IDs, and source-system provenance.
- Goal-level progress graph.
- Simple report-period snapshot and export.
- Review state for flagged or corrected entries.
- Role-based access controls and audit logs.

Advanced features such as photos, multi-item rubrics, automated OCR, parent portals, and platform imports can follow once the core event model works.

### Pilot design

Pilot the MVP in 1-2 schools or 3-5 classrooms, ideally across both academic and related-service workflows. A useful first cohort is roughly 30-50 students whose goals include a mix of academic probes, independence/prompt-level goals, behavior ratings, and service logs.

Provide 1-2 hours of training on:

- Why frequent monitoring matters.
- How each selected goal maps to a measure.
- How to use the quick-entry workflow.
- How to interpret the graph.
- How review states and corrections work.

Run the pilot for one semester, or long enough to collect real trend data.

### Pilot metrics

| Metric | Definition | Target / signal |
| --- | --- | --- |
| Adoption | Percent of participating staff logging weekly | Target above 80% consistent use |
| Data coverage | Data points per active goal per month | Aim for at least 2-4 points where the measure supports it |
| Timeliness | Percent of service sessions logged within 48 hours | High timeliness indicates operational fit |
| Goal progress | Slope versus aimline or criterion attainment | Shows whether data are decision-useful |
| Missing-data rate | Goals with too few valid points for reporting | Should decrease over pilot |
| Teacher burden | Median time per entry and survey feedback | Entry should be measured in seconds, not minutes |
| Parent communication | Whether reports are clearer and more data-backed | Family survey or meeting feedback |
| Compliance utility | Ability to generate IEP progress reports and service logs | Case manager/admin review |

The pilot should refine the UI, measurement templates, anchors, report language, and training materials before district-wide rollout.

## Integration Into the Five Local Documents

[better-iep-implementation.md](better-iep-implementation.md) should gain a new assessment implementation layer that sits between lesson-to-support matching and progress reporting. Its main additions are `assessment_event`, `assessment_template`, `evidence_item`, and `goal_rollup`, plus a daily teacher workflow that records what support was used and what happened afterward.

[designing-social-rights-graph-iep-platform.md](designing-social-rights-graph-iep-platform.md) should add typed graph relationships from assessment data to obligations and permissions: `EVIDENCES`, `MEASURES_PROGRESS_FOR`, `RECORDED_BY`, `VISIBLE_TO`, and `REQUIRES_REVIEW_BY`. Assessment capture should become the main producer of goal/evidence records, with all family/staff visibility derived from the same rights graph.

[udl-hlp-iep-support-model.md](udl-hlp-iep-support-model.md) should absorb the modality catalog as the measurement side of the UDL/HLP/DBI stack. UDL remains the lesson-design layer, HLPs remain the teacher-action layer, DBI remains the intensification logic, and the new assessment model becomes the structured evidence layer that records whether supports were delivered and whether they worked.

[llm-agent-systems-iep-implementation.md](llm-agent-systems-iep-implementation.md) should implement OCR and classification through bounded agents only: an extraction agent that parses artifacts, a classification agent that suggests tags or rubric dimensions, a policy/rules agent that determines whether human review is mandatory, and a write-back agent that cannot save to the official record without approval.

[iep-software-gaps.md](iep-software-gaps.md) should treat native assessment tracking as a top-tier product fix, not a downstream enhancement. A first-class assessment event model with mobile capture, parent-visible progress graphs, reviewable artifacts, service-minute tracking, and offline-tolerant entry directly addresses repeated market complaints.

## Open Questions and Limitations

Several implementation questions remain district-specific:

- Which state forms and data extracts must be supported first?
- Will related-service and school-health records live in the same FERPA-governed store or a linked clinical store?
- What approval thresholds should be set for OCR/classification by field type?
- Will parent portals expose raw evidence, curated summaries, or both?
- How do service minutes and Medicaid-linked workflows interact with the assessment event model?
- Which goal domains should be in the MVP: academic CBM, behavior/DBR, independence/prompt-level goals, service logs, or all four?
- Is any sensor-data use case pedagogically necessary enough to justify its governance overhead?

Because the source prompt specified no district-specific constraints, this report treats those as configurable overlays rather than fixed design requirements.

## Sources

### Local design documents

1. [better-iep-implementation.md](better-iep-implementation.md)
2. [designing-social-rights-graph-iep-platform.md](designing-social-rights-graph-iep-platform.md)
3. [udl-hlp-iep-support-model.md](udl-hlp-iep-support-model.md)
4. [llm-agent-systems-iep-implementation.md](llm-agent-systems-iep-implementation.md)
5. [iep-software-gaps.md](iep-software-gaps.md)

### Primary legal and policy anchors

1. 34 CFR 300.320 - Definition of individualized education program. <https://sites.ed.gov/idea/regs/b/d/300.320>
2. 34 CFR 300.320(a)(3) - Measuring progress and periodic reports. <https://sites.ed.gov/idea/regs/b/d/300.320/a/3/>
3. 34 CFR 300.323 - When IEPs must be in effect. <https://sites.ed.gov/idea/regs/b/d/300.323>
4. 34 CFR 300.501 - Opportunity to examine records; parent participation in meetings. <https://sites.ed.gov/idea/regs/b/e/300.501>
5. Center for Parent Information and Resources - Measuring and Reporting Student Progress. <https://www.parentcenterhub.org/iep-progress/>
6. New Jersey Administrative Code 6A:14-3.7 - Individualized education program. <https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-6A-14-3-7>
7. New Jersey Department of Education - Special Education regulations. <https://www.nj.gov/education/code/current/title6a/chap14.pdf>
8. NJ Common Ground - Better IEPs: Share Progress Data to Improve IEP Team Communication. <https://njcommonground.org/better-ieps-share-progress-data-to-improve-iep-team-communication/>
9. Texas SPED Support - Data Collection and Progress Monitoring. <https://spedsupport.tea.texas.gov/index.php/resource-library/data-collection-and-progress-monitoring>
10. FERPA Vendor FAQ - U.S. Department of Education Student Privacy Policy Office. <https://studentprivacy.ed.gov/sites/default/files/resource_document/file/Vendor%20FAQ.pdf>
11. HHS - FERPA and HIPAA. <https://www.hhs.gov/hipaa/for-professionals/faq/ferpa-and-hipaa/index.html>
12. DOJ - Fact Sheet on the Title II web and mobile accessibility rule. <https://www.ada.gov/resources/2024-03-08-web-rule/>

### Progress monitoring, instruction, and evidence

1. IRIS Center - Monitoring and reporting student progress. <https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/>
2. IRIS Center - Progress Monitoring. <https://iris.peabody.vanderbilt.edu/module/pmm/cresource/q1/p02/>
3. IRIS Center - Overview of Data-Based Individualization. <https://iris.peabody.vanderbilt.edu/module/dbi1/cresource/q1/p01/>
4. NCII - Data-Based Individualization. <https://intensiveintervention.org/data-based-individualization>
5. NCII - Academic Progress Monitoring Tools Chart. <https://charts.intensiveintervention.org/aprogressmonitoring>
6. NCII - Behavior Progress Monitoring Tools Chart. <https://charts.intensiveintervention.org/bprogressmonitoring>
7. Direct Behavior Rating handout, UConn. <https://direct-behavior-ratings-education.media.uconn.edu/wp-content/uploads/sites/433/2014/09/Interventions-to-Self-Monitor-Using-DBR_Handout.pdf>
8. Deno / CBM literature via ERIC - Curriculum-based measurement and technical adequacy. <https://files.eric.ed.gov/fulltext/EJ693584.pdf>
9. Measuring and promoting inter-rater agreement. <https://eric.ed.gov/?id=ED532068>
10. OSPI - Step 3: Education Day-at-a-Glance. <https://ospi.k12.wa.us/student-success/support-programs/comprehensive-inclusive-education/step-3-education-day-glance>

### Product and platform references

1. Khan Academy - Teacher reporting options. <https://support.khanacademy.org/hc/en-us/articles/360031129891-What-reporting-options-are-available-on-Khan-Academy-for-teachers-to-track-student-performance>
2. Seesaw - Digital portfolios. <https://seesaw.com/digital-portfolio>
3. DIBELS 8th Edition materials. <https://dibels.uoregon.edu/materials/dibels>
4. FastBridge CBMreading. <https://www.illuminateed.com/products/fastbridge/reading-assessment/cbm-reading/>
5. Pearson aimswebPlus. <https://www.pearsonassessments.com/store/usassessments/en/Store/Professional-Assessments/Academic-Learning/Brief/aimswebPlus/p/100000519.html>
6. PowerSchool Special Programs overview. <https://sp-programs.powerschool-docs.com/special-programs-user/latest/overview-of-powerschool-special-programs>
7. Frontline Special Ed & Interventions. <https://www.frontlineeducation.com/iep-direct-is-now-part-of-frontline-special-ed-interventions/>
8. Brolly - Track IEP Services & Progress Online. <https://brollyed.com/>
9. Brolly / LevelData - Solutions. <https://brollyed.com/solutions/>
10. fastIEP - Online IEP Goal Tracking. <https://naset.fastiep.com/>
11. Goalbook Toolkit. <https://goalbook.com/toolkit>

### Interoperability, mobile capture, and document AI

1. 1EdTech Learning Tools Interoperability. <https://www.1edtech.org/standards/lti>
2. 1EdTech OneRoster. <https://www.1edtech.org/standards/oneroster>
3. xAPI specification. <https://github.com/adlnet/xAPI-Spec>
4. Ed-Fi Data Standard. <https://www.ed-fi.org/data-standard/>
5. SIF/CEDS Special Education Data Model. <https://files.a4l.org/SEDM_in_CEDS.pdf>
6. FHIR DocumentReference. <https://hl7.org/fhir/documentreference.html>
7. FHIR Observation. <https://hl7.org/fhir/observation.html>
8. Apple VisionKit. <https://developer.apple.com/documentation/visionkit>
9. Android ML Kit text recognition. <https://developers.google.com/ml-kit/vision/text-recognition/v2/android>
10. Android CameraX. <https://developer.android.com/training/camerax>
11. Azure Document Intelligence. <https://azure.microsoft.com/en-us/products/ai-foundry/tools/document-intelligence>
12. Google Cloud Document AI human review. <https://cloud.google.com/document-ai/docs/human-review>
13. Amazon Textract. <https://aws.amazon.com/textract/>
14. Amazon Augmented AI with Textract. <https://docs.aws.amazon.com/sagemaker/latest/dg/a2i-use-textract.html>
15. LayoutLMv3 - Pre-training for Document AI with Unified Text and Image Masking. <https://arxiv.org/abs/2204.08387>
16. Donut - OCR-free Document Understanding Transformer. <https://arxiv.org/abs/2111.15664>
17. FUNSD - Form Understanding in Noisy Scanned Documents. <https://arxiv.org/abs/1905.13538>
