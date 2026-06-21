# Designing a Social and Rights Graph for an IEP Platform

## Executive Summary

The best architecture for your platform is not a standalone "social graph" in the consumer-product sense. It is a rights-and-responsibilities graph anchored to a canonical relational IEP system of record in PostgreSQL, with a graph projection for traversal, routing, and retrieval. In practice, that means: keep legally consequential facts in normalized tables; project those facts into typed, temporal edges for permissions, communication, and ownership; and use graph-aware retrieval only after deterministic access checks. That fits both your product north star and the legal structure of IDEA better than either a pure graph database or a free-form autonomous agent. Your three internal research files all point in the same direction: the durable value is helping teachers implement the IEP, capture evidence, monitor progress, and let districts prove implementation through bounded, evidence-linked workflows with human review.

The core design move is to treat every relevant connection as a typed edge with scope, time, basis, and provenance. A "teacher -> parent" relationship, for example, usually should not be stored as a freestanding permanent edge. It is usually a derived relationship: teacher teaches a section, student is enrolled in that section, parent is guardian of that student, and district policy and consent rules allow communication about that student. By contrast, relationships such as `GUARDIAN_OF`, `TEACHES`, `ENROLLED_IN`, `PROVIDES_SERVICE_TO`, `RESPONSIBLE_FOR`, and `MUST_BE_INFORMED_OF` are usually normative and should be stored explicitly. That distinction is what lets the graph power access control, communication routing, task ownership, agent retrieval, auditability, and low-friction teacher workflows without becoming a brittle mess of duplicated edges. IDEA requires the IEP to specify the student's present levels, measurable annual goals, progress measurement/reporting, services, supplementary aids and services, and frequency/location/duration; it also requires teachers and providers responsible for implementation to have access to the IEP and be informed of their specific responsibilities and accommodations. Parents must be able to inspect records and participate in meetings, and FERPA constrains vendor access and redisclosure.

The recommended shape is this:

- Relational source of truth for IEPs, goals, accommodations/supports, services, consents, evidence, tasks, meetings, and communications.
- Graph projection for person, student, org, class, group, IEP version, goal, service, task, and communication relationships, with temporal validity and provenance. This is an architectural recommendation supported by PostgreSQL's recursive queries, row-level security, `ltree`, `jsonb`, and partitioning.
- Hybrid RBAC + ABAC + relationship-based access control, enforced with PostgreSQL RLS and default-deny policies.
- Graph-aware, privacy-preserving retrieval with separate corpora for policy, district rules, student records, and instructional evidence, filtered by authorized scope before vector ranking. Your internal LLM memo explicitly recommends a rules-and-retrieval-centered copilot with separate corpora and human-final writes.
- Durable eventing and audit trails via an outbox table; use PostgreSQL `NOTIFY` only as a wake-up signal, never as a PHI-bearing transport. PostgreSQL documents that notifications are visible to all users and are delivered only on commit.

## Product North Star and Problem Framing

Your product north star is well-defined: the IEP is the source of truth, and the graph exists to make implementation real. Concretely, the graph should power five things at once: who can access what, who needs to be informed, who owns which work, what an agent may retrieve, and what the district can later prove happened. That matches your internal research. One memo argues the durable opportunity is to help teachers implement the IEP and help districts prove implementation and progress monitoring, rather than to generate prose alone. Another argues for a rules-and-retrieval copilot with canonical schema, evidence spans, and human-final write-backs. The UDL/HLP memo adds the instructional layer: UDL belongs at the lesson-design layer, HLPs belong in teacher action, and the IEP remains the individualized operational record.

That framing is legally and operationally sound. IDEA makes the IEP a structured implementation artifact, not just a narrative document. It must include present levels, annual goals, progress measurement/reporting, services and supports, and service scheduling. Teachers and providers responsible for implementation must be able to access it and must be informed of their specific responsibilities and accommodations. Parents must be able to inspect records, participate in meetings, and receive a copy of the IEP. Least restrictive environment rules require maximizing education with nondisabled peers, which means implementation data must be tied to real settings, classes, and daily routines, not just to abstract case files.

The market context reinforces the workflow need. In 2022-23, 7.5 million children ages 3-21 were served under IDEA, representing 15 percent of public school enrollment. GAO has reported that personnel shortages were a key obstacle across every state, district, and organization it visited in its special education resource-distribution work. Those conditions make low-friction teacher workflows, clear ownership, better communication, and defensible audit trails unusually valuable.

| Product goal | What the graph must do |
| --- | --- |
| IEP as source of truth | Tie every operational artifact back to an `iep_version`, goal, support, or service plan |
| Access control | Derive visibility from role + relationship + scope + time + consent |
| Communication | Route notices to the right adults about the right student and obligation |
| Task ownership | Resolve who owns implementation, review, escalation, and reporting |
| Agent retrieval | Restrict retrieval to authorized student, class, and policy scope before ranking |
| Auditability | Preserve provenance for each edge, decision, notification, and write-back |
| Low-friction teacher workflow | Convert student obligations into class-period worklists and one-tap evidence capture |

The most important architectural implication is simple: model obligations, not just people. If the platform knows only that "Ms. Lee is a teacher" and "Adam is a student," it still cannot answer the operational questions that matter: Can Ms. Lee view Adam's accommodations? Should she receive the amended IEP notice? Is she responsible for a specific support in second-period science? Has she logged any evidence this week? The platform needs explicit obligations and scopes to answer those questions deterministically.

## Entity and Relationship Model

Because IDEA implementation is structured, the minimum viable graph has to include both legal-plan entities and operational workflow entities. The table below is the recommended minimum domain model for your use case. It is a product recommendation derived from the legal requirements around IEP content, implementation responsibilities, parent participation, progress reporting, and records access.

### Core Entities and Attributes

| Entity | Purpose | Core attributes |
| --- | --- | --- |
| `person` | Human actor: teacher, parent, specialist, administrator, interpreter, advocate | `person_id`, `tenant_id`, `display_name`, `contact_methods`, `preferred_language`, `status`, `external_ids`, `directory_flags` |
| `user_account` | Login-bearing identity for a person | `user_id`, `person_id`, `sso_subject`, `auth_status`, `last_login_at` |
| `student` | Educational subject record; distinct from person | `student_id`, `tenant_id`, `legal_name`, `preferred_name`, `dob`, `primary_school_id`, `grade_level`, `status`, `external_ids` |
| `role_assignment` | Scoped role held by a person | `role_assignment_id`, `person_id`, `role_type`, `scope_kind`, `scope_id`, `start_at`, `end_at`, `is_primary`, `source_basis` |
| `org_unit` | District, school, department, program, service team | `org_unit_id`, `type`, `name`, `parent_org_unit_id`, `school_year`, `active` |
| `section` | Class, roster, subject section, homeroom | `section_id`, `org_unit_id`, `course_code`, `title`, `term`, `schedule_block`, `teacher_of_record_id` |
| `student_group` | Intervention group, caseload group, service group, reading group | `group_id`, `group_type`, `org_unit_id`, `owner_person_id`, `start_at`, `end_at` |
| `iep` | Long-lived plan identity across versions | `iep_id`, `student_id`, `status`, `initial_effective_date`, `annual_review_due_at` |
| `iep_version` | Immutable snapshot for approval, dissemination, and audit | `iep_version_id`, `iep_id`, `version_number`, `effective_at`, `superseded_at`, `approval_state`, `source_document_id` |
| `goal` | Measurable annual goal | `goal_id`, `iep_version_id`, `domain`, `baseline`, `target`, `measurement_method`, `reporting_cadence`, `owner_kind`, `owner_id` |
| `support_obligation` | Accommodation, supplementary aid/service, modification, support for school personnel, assistive technology | `support_id`, `iep_version_id`, `support_type`, `description`, `setting_scope`, `frequency`, `conditions`, `responsible_party_kind`, `responsible_party_id` |
| `service_plan` | Special education or related service commitment | `service_id`, `iep_version_id`, `service_type`, `provider_kind`, `minutes`, `frequency`, `location`, `start_at`, `end_at` |
| `meeting` | IEP meeting, review, amendment, reevaluation, placement conversation | `meeting_id`, `student_id`, `meeting_type`, `scheduled_at`, `held_at`, `participants`, `notice_sent_at`, `minutes_doc_id` |

### Operational Entities and Attributes

| Entity | Purpose | Core attributes |
| --- | --- | --- |
| `implementation_notice` | Proves teachers/providers were informed of responsibilities | `notice_id`, `iep_version_id`, `recipient_person_id`, `responsibility_ref`, `delivered_at`, `acknowledged_at`, `channel`, `status` |
| `goal_measurement` | Objective progress datum tied to a goal | `measurement_id`, `goal_id`, `captured_at`, `value`, `rubric`, `captured_by`, `evidence_ref` |
| `service_session` | Delivered or missed service instance | `session_id`, `service_id`, `student_id`, `provider_person_id`, `minutes_delivered`, `scheduled_at`, `delivered_at`, `status`, `miss_reason` |
| `evidence_item` | Work sample, note, checklist, observation, attachment, transcript | `evidence_id`, `student_id`, `goal_id?`, `support_id?`, `service_id?`, `captured_by`, `captured_at`, `artifact_type`, `storage_ref`, `summary` |
| `communication_thread` | Parent/staff/student conversation anchored to a context | `thread_id`, `student_id`, `subject`, `topic`, `created_by`, `privacy_tier`, `status` |
| `message` | Message within a thread | `message_id`, `thread_id`, `sender_person_id`, `sent_at`, `channel`, `body`, `delivery_status` |
| `consent_record` | Legal/policy consent state | `consent_id`, `student_id`, `consenting_party_person_id`, `consent_type`, `legal_basis`, `requested_at`, `effective_at`, `revoked_at`, `document_ref`, `status` |
| `task` | Work item for implementation, review, escalations, missing evidence | `task_id`, `student_id`, `task_type`, `owner_person_id`, `due_at`, `status`, `source_ref`, `escalation_rule_id` |
| `domain_event` | Durable event for routing and integrations | `event_id`, `event_type`, `aggregate_kind`, `aggregate_id`, `occurred_at`, `payload_jsonb`, `outbox_status` |
| `audit_log` | Immutable audit trail | `audit_id`, `actor_person_id`, `action`, `resource_kind`, `resource_id`, `before_hash`, `after_hash`, `occurred_at`, `request_id` |

### Relationship Taxonomy

The table below distinguishes stored relationships from derived ones. That distinction is the most important modeling choice in the whole design. Stored edges represent durable facts. Derived edges represent conclusions the system computes from those facts for permissions, notifications, and retrieval.

| Predicate | Stored or derived | Cardinality | Scope / time | Example |
| --- | --- | --- | --- | --- |
| `HAS_ROLE` person -> role_assignment | Stored | 1:M | Effective dates | Ms. Lee `HAS_ROLE` teacher scoped to School A |
| `SCOPED_TO` role_assignment -> org/section/group/student | Stored | M:1 | Effective dates | teacher role `SCOPED_TO` Section 7A |
| `GUARDIAN_OF` person -> student | Stored | M:N | Legal/time-scoped | Parent A `GUARDIAN_OF` Student X |
| `ENROLLED_IN` student -> section | Stored | M:N | Term/school-year | Student X `ENROLLED_IN` Algebra 1 Period 2 |
| `TEACHES` person -> section | Stored | M:N | Term/school-year | Ms. Lee `TEACHES` Algebra 1 Period 2 |
| `MEMBER_OF` student -> student_group | Stored | M:N | Date range | Student X `MEMBER_OF` Reading Intervention Group |
| `PROVIDES_SERVICE_TO` person -> student/group | Stored | M:N | Service period | SLP `PROVIDES_SERVICE_TO` Student X |
| `CASE_MANAGES` person -> student | Stored | M:N, usually one primary | School-year | Case manager `CASE_MANAGES` Student X |
| `HAS_ACTIVE_IEP` student -> iep_version | Stored | 1:1 at a point in time | Effective dates | Student X `HAS_ACTIVE_IEP` v5 |
| `CONTAINS` iep_version -> goal/support/service | Stored | 1:M | Version-bound | IEP v5 `CONTAINS` Goal 3 |
| `RESPONSIBLE_FOR` person/team -> goal/support/service | Stored | M:N | Version-bound | Gen-ed teacher `RESPONSIBLE_FOR` extended time support |
| `MUST_BE_INFORMED_OF` person -> iep_version | Stored | M:N | Version-bound | Ms. Lee `MUST_BE_INFORMED_OF` IEP v5 |
| `OWNS` task -> person/team | Stored | M:1 | Due-dated | Task missing progress note `OWNS` Ms. Lee |
| `ESCALATES_TO` task/process -> person/team | Stored | M:1 | Policy-scoped | Missed service `ESCALATES_TO` case manager |
| `MAY_VIEW` person -> resource | Derived | M:N | Recomputed on change | Derived from role + relationship + consent + active dates |
| `MAY_MESSAGE_ABOUT` person <-> person with student context | Derived | M:N | Contextual | Teacher and parent may message about Student X |
| `MAY_RETRIEVE` user -> chunk/entity | Derived | M:N | Query-time or cached | Agent retrieval scope from `effective_access` |

Recommendation: store teacher -> student, teacher -> section, guardian -> student, specialist -> student/group, and `responsible_for` -> support/service/goal. Derive teacher -> parent, teacher -> may notify, parent -> may access support, and agent -> may retrieve chunk. That prevents stale rights when rosters, custody, or services change. The regulatory hooks that make these edges necessary are teacher/provider access and obligation under Sec. 300.323(d), parent inspection and participation under Sec. 300.322 and Sec. 300.501, and consent/amendment rules in Sec. 300.300 and Sec. 300.324.

```mermaid
flowchart LR
  Person["Person"]
  Student["Student"]
  Org["Org Unit"]
  Section["Section / Class"]
  Group["Student Group"]
  IEP["IEP Version"]
  Goal["Goal"]
  Support["Support / Accommodation"]
  Service["Service Plan"]
  Notice["Implementation Notice"]
  Evidence["Evidence"]
  Task["Task"]
  Thread["Communication Thread"]
  Consent["Consent"]

  Person -- "HAS_ROLE / SCOPED_TO" --> Org
  Person -- "TEACHES" --> Section
  Student -- "ENROLLED_IN" --> Section
  Student -- "MEMBER_OF" --> Group
  Person -- "PROVIDES_SERVICE_TO" --> Student
  Person -- "PROVIDES_SERVICE_TO" --> Group
  Person -- "GUARDIAN_OF" --> Student
  Person -- "CASE_MANAGES" --> Student
  Student -- "HAS_ACTIVE_IEP" --> IEP
  IEP -- "CONTAINS" --> Goal
  IEP -- "CONTAINS" --> Support
  IEP -- "CONTAINS" --> Service
  Person -- "RESPONSIBLE_FOR" --> Goal
  Person -- "RESPONSIBLE_FOR" --> Support
  Person -- "MUST_BE_INFORMED_OF" --> IEP
  Notice -- "PROVES_NOTICE_FOR" --> IEP
  Evidence -- "EVIDENCES" --> Goal
  Evidence -- "EVIDENCES" --> Support
  Task -- "ABOUT" --> Student
  Task -- "OWNED_BY" --> Person
  Thread -- "ABOUT" --> Student
  Consent -- "AUTHORIZES / LIMITS" --> Person
```

The graph above is the conceptual model. In the database, the legal facts should still live in domain tables first, with the graph either materialized or projected from them. PostgreSQL supports recursive traversal when you need it, and `ltree` can help for org hierarchies if you want path-based queries.

## Storage Architecture in PostgreSQL and TypeScript

The right storage design is a three-layer stack inside PostgreSQL: canonical relational tables for legal and operational truth, typed graph projection tables/views for traversal and routing, and vector/text retrieval tables for agent search. That gives you transactional consistency, auditability, and one permission model instead of trying to synchronize three separate stores. PostgreSQL already gives you recursive queries, row-level security, `jsonb` + GIN indexing, `ltree`, and table partitioning. `pgvector` adds exact nearest-neighbor search by default and HNSW or IVFFlat approximate indexes when you actually need them.

### Recommended Schema Mapping

| Application need | Canonical relational tables | Graph projection | Retrieval / chunk source |
| --- | --- | --- | --- |
| Identity and roles | `person`, `user_account`, `role_assignment` | `HAS_ROLE`, `SCOPED_TO` | none |
| Family and legal relationships | `student_guardian`, `consent_record` | `GUARDIAN_OF`, derived `MAY_VIEW` | family-visible summaries |
| Roster and class context | `section`, `section_enrollment`, `student_group`, `group_membership` | `TEACHES`, `ENROLLED_IN`, `MEMBER_OF` | lesson-context chunks |
| IEP source of truth | `iep`, `iep_version`, `goal`, `support_obligation`, `service_plan` | `HAS_ACTIVE_IEP`, `CONTAINS`, `RESPONSIBLE_FOR` | goal/support/service chunks |
| Implementation proof | `implementation_notice`, `goal_measurement`, `service_session`, `evidence_item` | `MUST_BE_INFORMED_OF`, `EVIDENCES` | progress/evidence chunks |
| Workflow | `task`, `domain_event` | `OWNS`, `ESCALATES_TO` | worklist snippets |
| Communications | `communication_thread`, `message` | derived `MAY_MESSAGE_ABOUT` | communication chunks |
| Agent permissions | `effective_access` materialization | derived `MAY_RETRIEVE` | query-time filter |

### Graph Table Sketch

A pragmatic PostgreSQL graph projection looks like this:

```ts
export type NodeKind =
  | "person"
  | "student"
  | "org_unit"
  | "section"
  | "student_group"
  | "iep_version"
  | "goal"
  | "support"
  | "service_plan"
  | "task"
  | "evidence"
  | "communication_thread"
  | "consent_record";

export type EdgePredicate =
  | "HAS_ROLE"
  | "SCOPED_TO"
  | "GUARDIAN_OF"
  | "TEACHES"
  | "ENROLLED_IN"
  | "MEMBER_OF"
  | "PROVIDES_SERVICE_TO"
  | "CASE_MANAGES"
  | "HAS_ACTIVE_IEP"
  | "CONTAINS"
  | "RESPONSIBLE_FOR"
  | "MUST_BE_INFORMED_OF"
  | "OWNS"
  | "ESCALATES_TO"
  | "MAY_VIEW"
  | "MAY_MESSAGE_ABOUT"
  | "MAY_RETRIEVE";

export interface GraphEdge {
  id: string;
  tenantId: string;
  predicate: EdgePredicate;
  subjectKind: NodeKind;
  subjectId: string;
  objectKind: NodeKind;
  objectId: string;
  scopeKind?: "district" | "school" | "section" | "group" | "student" | "iep_version";
  scopeId?: string;
  startAt?: string;
  endAt?: string;
  derived: boolean;
  sourceBasis: "sis" | "iep" | "manual" | "policy" | "consent" | "derived";
  sourceRef?: string;
  metadata?: Record<string, unknown>;
}
```

This TypeScript model should correspond to a PostgreSQL `graph_edge` table with composite indexes on `(tenant_id, predicate, subject_id)`, `(tenant_id, predicate, object_id)`, and `(tenant_id, scope_kind, scope_id, predicate)`. For hot authorization and worklist paths, I would also maintain derived materializations such as `effective_access`, `effective_responsibility`, and `effective_notification_recipient` rather than recomputing every path from scratch at read time. PostgreSQL's recursive CTE support is excellent for admin and repair queries, but repeated end-user reads are usually better served by precomputed effective views.

### Vector Indexing Strategy

Your internal LLM memo is exactly right to separate corpora. Do not dump everything into one embedding table. Use at least four corpora:

- Federal/state/district policy
- Student-specific records
- Instructional evidence and progress notes
- Communications and meeting artifacts

A good `search_chunk` design is:

- `chunk_id`
- `tenant_id`
- `corpus`
- `entity_kind`
- `entity_id`
- `student_id` nullable
- `iep_version_id` nullable
- `visibility_class` (`policy_public`, `district_internal`, `student_restricted`, `family_visible`)
- `text`
- `textsearch` `tsvector`
- `embedding` `vector(...)`
- `metadata` `jsonb`
- `source_document_id`, `source_span`

Use hybrid search: lexical filter first when you can, vector ranking second, and graph scope as a hard constraint. `pgvector`'s own documentation recommends combining vector search with PostgreSQL full-text search for hybrid search. It also documents the key performance caveat that approximate vector indexes apply filtering after index scan, so low-selectivity filtered queries may need higher `hnsw.ef_search`, iterative scans, partial indexes, or partitioning. That matters a lot for FERPA-sensitive per-student retrieval.

| Corpus | Default retrieval mode | Indexing recommendation |
| --- | --- | --- |
| Policy corpus | HNSW + full-text | Large enough to benefit from ANN |
| Student record corpus | Exact search after scope filter, or HNSW with iterative scans only if large | Usually highly filtered by student/school/IEP |
| Evidence corpus | Exact or date-partitioned search + optional embeddings | Often better filtered by student, goal, time |
| Communications corpus | Mostly keyword/time filter, optional embeddings for summarization | Strongly permission-scoped |

### Migration Considerations for the Data Model

The migration trap is trying to convert legacy documents directly into "the graph." Instead, migrate in this order:

1. Canonical relational schema first
2. Backfill explicit stored relationships
3. Compute derived access/routing edges
4. Only then build retrieval chunks

That order is safer because IDEA and FERPA obligations attach to the canonical facts, not to the embeddings. Your internal materials also emphasize schema-first, evidence-first, and human-final patterns, which pushes toward this same sequence.

## Access Control, Consent, and Routing

The correct access model here is a hybrid of RBAC, ABAC, and relationship-based access control. Role alone is too coarse. A teacher cannot read every IEP in the district just because they are a teacher. A parent can usually access their child's records, but not another child's records in the same communication thread. A specialist may read only students on an active caseload or group assignment. And outside parties need explicit legal or policy basis. IDEA and FERPA together point to this hybrid model: teachers/providers with implementation responsibility need access and must be informed; parents have inspection/participation rights; vendors must operate under direct control and authorized purpose limits.

### Deterministic Policy Layers

| Layer | Example rule |
| --- | --- |
| Tenant boundary | User can only see rows where `tenant_id` = current tenant |
| Role gate | `teacher`, `case_manager`, `specialist`, `parent`, `district_admin`, `auditor` |
| Relationship gate | Teacher must `TEACHES` a section containing the student, or be `RESPONSIBLE_FOR` a support/service |
| Attribute gate | Relationship must be active; IEP version must be active or historically allowed; school-year scope must match |
| Consent / legal-basis gate | Outside-agency access and some communications require active consent or explicit legal exception |
| Break-glass | Temporary, audited override with reason code and expiration |

PostgreSQL's row-level security is a strong fit for this. It is table-based, default-deny when enabled without applicable policies, and supports `USING` and `WITH CHECK` expressions for read versus write control. Session-scoped settings via `current_setting()` let the app pass `tenant_id`, `user_id`, and perhaps an `acting_role` into the transaction.

```sql
ALTER TABLE student_record ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_record_read
ON student_record
FOR SELECT
USING (
  tenant_id = current_setting('app.tenant_id')::uuid
  AND EXISTS (
    SELECT 1
    FROM effective_access ea
    WHERE ea.user_id = current_setting('app.user_id')::uuid
      AND ea.resource_kind = 'student_record'
      AND ea.resource_id = student_record.id
      AND ea.can_read = true
  )
);

CREATE POLICY student_record_write
ON student_record
FOR UPDATE
USING (
  tenant_id = current_setting('app.tenant_id')::uuid
  AND EXISTS (
    SELECT 1
    FROM effective_access ea
    WHERE ea.user_id = current_setting('app.user_id')::uuid
      AND ea.resource_kind = 'student_record'
      AND ea.resource_id = student_record.id
      AND ea.can_write = true
  )
)
WITH CHECK (
  tenant_id = current_setting('app.tenant_id')::uuid
);
```

That pattern should be paired with application-level authorization that computes the effective permission graph, and database-level RLS that enforces it. The important architectural rule is: the graph decides entitlement; RLS enforces row visibility; the application never bypasses either.

### Consent Workflows

Consent should be modeled as a first-class entity, not as a checkbox on a student record. IDEA distinguishes at least the following consent-sensitive flows: initial evaluation, initial provision of services, reevaluation, parent participation/notice, and amendments without a meeting by agreement. Parents may also revoke consent in writing for continued provision of services, and the platform needs to preserve that state and its downstream consequences.

| Consent / notice type | Why model it separately | Minimum states |
| --- | --- | --- |
| Initial evaluation consent | Required before initial evaluation | `requested`, `received`, `refused`, `unable_to_obtain`, `not_required_exception` |
| Initial services consent | Required before initial provision of services | `requested`, `received`, `refused`, `revoked` |
| Reevaluation consent | Required, subject to response rules | `requested`, `received`, `refused`, `nonresponse_after_reasonable_effort` |
| IEP amendment without meeting | Parent and agency may agree | `proposed`, `agreed`, `effective`, `team_informed` |
| Meeting notice / participation | Parent must be afforded opportunity to participate | `notice_sent`, `alternate_method_used`, `held_without_parent_after_attempts` |
| Parent copy / portal copy | Parent is entitled to inspect and receive records | `available`, `provided`, `downloaded`, `mailed` |
| Outside-agency participation or district-policy release | Often consent- or policy-coupled | `requested`, `received`, `expired`, `revoked` |

### Notification and Communication Routing

This is where the graph becomes operationally powerful. Every event should be routed through a deterministic resolver that asks:

1. What student, IEP version, goal, support, service, or task is implicated?
2. Who has an active stored responsibility edge?
3. Who has a derived visibility or communication entitlement?
4. What channel is allowed or preferred?
5. What audit artifact must be created?

```mermaid
flowchart TD
  Event["Domain event occurs"]
  Resolve["Resolve student / IEP / goal / service context"]
  Responsibilities["Load stored responsibility edges"]
  Recipients["Compute derived access and communication recipients"]
  Rules["Apply consent, language, channel, and quiet-hours rules"]
  Outbox["Write durable outbox rows"]
  Dispatch["Dispatch email / SMS / in-app / portal tasks"]
  Delivery["Record delivery, acknowledgment, and failures"]
  Escalation["Create escalation task if unacknowledged or missed"]
  Audit["Append audit log"]

  Event --> Resolve --> Responsibilities --> Recipients --> Rules --> Outbox --> Dispatch --> Delivery --> Escalation --> Audit
```

Use an outbox table for durable routing. If you want PostgreSQL `NOTIFY`, use it only to wake a worker that then reads the outbox. Do not place PHI in `NOTIFY` payloads. PostgreSQL explicitly documents that notifications are visible to all users and are only delivered on commit. That makes `NOTIFY` a fine wake-up primitive, but a poor durable message bus and a dangerous PHI transport.

## Evidence, Progress, and Graph-Aware Retrieval

Your internal research is strongest on one point: the product wins or loses on implementation evidence and progress monitoring, not on prettier documents. IDEA requires progress measurement/reporting and teacher/provider awareness of implementation responsibilities. Your better-IEP memo explicitly argues that the right unit of work is the next lesson, next task, or next moment of support, with tiny evidence capture afterward.

### Evidence Capture Pattern

The evidence model should make the teacher workflow smaller, not larger:

1. Before class: show a short worklist of supports, service obligations, and watch-fors.
2. During class: one tap to mark support delivered, modified, not applicable, or blocked.
3. After class: optional quick note, rubric score, or attachment.
4. At service intervals: log delivered minutes and exceptions.
5. At reporting cadence: auto-roll up evidence into goal progress drafts with source links.

The critical design point is to bind every `evidence_item` to one or more specific obligations: `goal_id`, `support_id`, `service_id`, and the current `iep_version_id`. That gives you auditability and lets the system answer compliance questions such as "Who was informed?", "What was delivered?", "What evidence exists?", and "What remains overdue?" IDEA's rules on goals, progress reporting, amendment notification, and access to the IEP all make this linkage valuable.

### Proving Compliance

A district-proof view should be able to reconstruct at least these five facts for any active plan:

1. The active `iep_version` and effective dates
2. The responsible teachers/providers and when they were informed
3. The planned services/supports and any missed sessions or unmet cadence
4. The progress evidence tied to goals
5. Parent-facing record availability and communication history

Example query pattern:

```sql
SELECT
  sp.student_id,
  sp.service_id,
  sp.minutes AS planned_minutes,
  COALESCE(SUM(ss.minutes_delivered), 0) AS delivered_minutes,
  MAX(n.delivered_at) AS provider_informed_at
FROM service_plan sp
LEFT JOIN service_session ss ON ss.service_id = sp.service_id
LEFT JOIN implementation_notice n
  ON n.iep_version_id = sp.iep_version_id
 AND n.responsibility_ref = sp.service_id::text
WHERE sp.iep_version_id = $1
GROUP BY sp.student_id, sp.service_id, sp.minutes;
```

This kind of reporting is exactly where your graph and relational layers meet: the plan lives in relational tables, while responsibility and recipient derivation often uses graph edges.

### Agent Retrieval

The agent should never search "everything" and then mask the answer. It should retrieve in this order:

1. Resolve authorized scope from the graph
2. Identify relevant entities: student, section, goal, support, service, policy pack
3. Search only within those scopes
4. Return source-linked chunks
5. Generate bounded output with citations back to the source artifacts

A good retrieval plan for "How should I support Adam in second-period science today?" is:

- actor = current teacher
- section = second-period science
- student = Adam
- authorized graph scope = students in teacher's section + active responsibilities
- corpus mix = active IEP version, section context, district policy overlays, approved evidence-based guidance
- output = today's obligations, conditions, service overlaps, open tasks, and quick evidence prompts

That structure aligns with your internal copilot memo and with `pgvector`'s documented hybrid-search pattern. It also reduces privacy risk because the vector search is scoped before ranking.

## Integration, APIs, and Migration Plan

A district-grade implementation should be opinionated about interoperability. The two standards that matter most for core context are 1EdTech OneRoster for roster, classes, users, orgs, and enrollments, and LTI for secure learning-tool launches with user, enrollment, and role context. For SIS and special education data exchange, Ed-Fi is the most relevant broad K-12 data model to align to, especially because it includes `StudentSpecialEducationProgramAssociation` and related special-education descriptors and services.

### Recommended Integration Map

| Source / sink | Recommended use | Notes |
| --- | --- | --- |
| SIS / roster export | Seed students, schools, sections, enrollments, staff | Prefer OneRoster or native SIS adapter |
| LMS | Launch context, assignment context, class context | Prefer LTI for user/role/launch context |
| Current SPED system | Import IEP documents, service plans, progress reports | ETL into canonical schema; preserve provenance |
| District data platform | Student demographics, IDs, org hierarchy | Align to Ed-Fi concepts where possible |
| Parent portal / family app | View, notice, messaging, consent | Use same graph-derived permissions as staff portal |
| Analytics / compliance | Rollups only, no privilege expansion | Read from audited derived views |

### API Patterns

| Endpoint | Purpose |
| --- | --- |
| `GET /students/:id/context` | Authorized student context: active IEP version, goals, supports, services, open tasks |
| `GET /users/me/worklist?date=...` | Today's class and student obligations for the current actor |
| `POST /evidence` | Create evidence item linked to goal/support/service |
| `POST /service-sessions` | Log delivered or missed service instance |
| `POST /consents` | Create or update consent / notice artifacts |
| `POST /events/iep-version-finalized` | Emit domain event and populate outbox |
| `POST /agent/retrieve` | Graph-scoped retrieval request returning chunks + provenance |
| `GET /audit/resources/:kind/:id` | Audit trail for a single resource |

### Migration Plan

The safest migration is staged:

| Phase | Goal | Deliverable |
| --- | --- | --- |
| Foundation | Canonical schema and identity mapping | `person`, `student`, `org_unit`, `section`, `iep*` tables |
| Extraction | Convert legacy IEPs into structured records | reviewed `iep_version`, `goal`, `support`, `service_plan` |
| Graph build | Backfill stored edges | `GUARDIAN_OF`, `TEACHES`, `ENROLLED_IN`, `RESPONSIBLE_FOR`, `MUST_BE_INFORMED_OF` |
| Rights engine | Compute derived access/routing | `effective_access`, `effective_notification_recipient` |
| Workflow cutover | Teacher worklists, notices, evidence capture | staff portal + parent portal |
| Retrieval cutover | Graph-aware retrieval | policy + student corpora with source links |
| Decommission | Reduce dependence on legacy SPED workflow | dual-run comparison and audit sign-off |

If you align to Ed-Fi, account for version drift in your adapters. Ed-Fi's migration guidance for 5.x to 6.x notes renamed special-education fields and splits student directory/demographic/identification data into separate entities and endpoints. Build adapters so your internal canonical model is stable even when a district's upstream Ed-Fi version changes.

## Risks, Trade-Offs, and Open Design Questions

| Risk / trade-off | Why it matters | Recommended mitigation |
| --- | --- | --- |
| Over-generalized graph | A universal edge table can turn into unreadable EAV | Keep legal truth in typed domain tables; use graph projection for cross-cutting concerns |
| Stale derived permissions | Roster, custody, or service changes can leave old visibility in place | Recompute effective views on every source-of-truth change; expire derived edges aggressively |
| Filtered ANN recall loss | Approximate vector search can under-return under heavy filtering | Prefer exact search after scope filter for student-level corpora; otherwise raise `ef_search`, use iterative scans, partial indexes, or partitioning |
| Custody and guardianship nuance | Parent access is often legally specific and time-varying | Model legal basis, effective dates, restrictions, and revocation explicitly |
| Notification fatigue | Too many events reduce trust and compliance | Route by obligation, severity, and acknowledgment state, not by broad role |
| Consent ambiguity | Different consents have different legal effects | Separate `consent_type`, `legal_basis`, and downstream policy handling |
| Legacy extraction errors | OCR and document normalization can misread legally important details | Human review on extraction, provenance spans, confidence scoring, immutable versioning |
| PHI leakage in infrastructure | Messaging and retrieval are privacy hot spots | No PHI in `NOTIFY`; RLS everywhere; scoped retrieval only; encrypted or hashed sensitive fields where appropriate |

A few open questions remain product-specific rather than architectural. The largest ones are: how you want to model student self-access as students mature; how far parent messaging should extend beyond school-home communication versus formal notice; whether service minutes are tracked per session or by broader periodic attestations; and whether some district partners will require exact alignment to specific vendor exports rather than only to a canonical model. Those questions do not change the core recommendation. The architecture should still be Postgres-first, schema-first, rights-and-responsibilities-first.

The clearest recommendation is this: build a canonical relational IEP implementation model, project it into a typed temporal graph, derive permissions and communication from the graph, enforce them with RLS, and scope retrieval to that graph before any LLM sees data. That design is the best fit for your north star: IEP as source of truth; graph-powered access, communication, and task ownership; agent retrieval with privacy boundaries; auditability for districts; and workflows light enough that teachers will actually use them.

## Sources

### Internal Research Files

- `llm-agent-systems-iep-implementation.md`
- `udl-hlp-iep-support-model.md`
- `better-iep-implementation.md`

### External Sources

- [IDEA Sec. 300.320(a)(1)](https://sites.ed.gov/idea/regs/b/d/300.320/a/1/)
- [IDEA Sec. 300.323](https://sites.ed.gov/idea/regs/b/d/300.323)
- [IDEA Sec. 300.300](https://sites.ed.gov/idea/regs/b/d/300.300)
- [IDEA Sec. 300.320](https://sites.ed.gov/idea/regs/b/d/300.320)
- [PostgreSQL WITH Queries](https://www.postgresql.org/docs/current/queries-with.html)
- [PostgreSQL Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL NOTIFY](https://www.postgresql.org/docs/current/sql-notify.html)
- [pgvector README](https://github.com/pgvector/pgvector/blob/master/README.md)
- [NCES Students With Disabilities Indicator](https://nces.ed.gov/programs/coe/indicator/cgg/students-with-disabilities)
- [1EdTech OneRoster](https://www.1edtech.org/standards/oneroster)
- [Ed-Fi Migration Guide](https://docs.ed-fi.org/reference/data-exchange/data-standard/whats-new/migration-guide)
- [Student Privacy Policy Office FERPA FAQ](https://studentprivacy.ed.gov/faq/what-ferpa)
