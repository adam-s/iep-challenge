import { pgEnum } from "drizzle-orm/pg-core";

// Node kinds: every UUID stored in graph_edges.subject_id / object_id resolves
// to a row in one of these conceptual entity types. The mapping from
// node_kind to concrete table is by convention (e.g. "person" → users,
// "section" → classrooms, "student" → students, "org_unit" → schools).
export const nodeKindEnum = pgEnum("node_kind", [
  "person",
  "student",
  "org_unit",
  "section",
  "student_group",
  "iep_version",
  "goal",
  "support",
  "service_plan",
  "task",
  "evidence",
  "communication_thread",
  "consent_record",
  "meeting",
]);

// Edge predicates: 19 stored + 3 derived. The derived predicates (MAY_*)
// are computed by the rights engine and not inserted in v1.
export const edgePredicateEnum = pgEnum("edge_predicate", [
  "HAS_ROLE",
  "SCOPED_TO",
  "GUARDIAN_OF",
  "TEACHES",
  "ENROLLED_IN",
  "MEMBER_OF",
  "PROVIDES_SERVICE_TO",
  "CASE_MANAGES",
  "HAS_ACTIVE_IEP",
  "CONTAINS",
  "RESPONSIBLE_FOR",
  "MUST_BE_INFORMED_OF",
  "OWNS",
  "ESCALATES_TO",
  "PROVES_NOTICE_FOR",
  "EVIDENCES",
  "ABOUT",
  "AUTHORIZES",
  "LIMITS",
  "MAY_VIEW",
  "MAY_MESSAGE_ABOUT",
  "MAY_RETRIEVE",
]);

export const scopeKindEnum = pgEnum("scope_kind", [
  "district",
  "school",
  "section",
  "group",
  "student",
  "iep_version",
]);

export const sourceBasisEnum = pgEnum("source_basis", [
  "sis",
  "iep",
  "manual",
  "policy",
  "consent",
  "derived",
]);

// Role enum aligned with @iep/domain/rights PersonaKind. The rights logic
// switches on these exact six values.
export const roleEnum = pgEnum("role", [
  "teacher",
  "case_manager",
  "specialist",
  "administrator",
  "guardian",
  "auditor",
]);
