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
  | "consent_record"
  | "meeting";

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
  | "PROVES_NOTICE_FOR"
  | "EVIDENCES"
  | "ABOUT"
  | "AUTHORIZES"
  | "LIMITS"
  | "MAY_VIEW"
  | "MAY_MESSAGE_ABOUT"
  | "MAY_RETRIEVE";

/** Node identity + display data, no layout position. */
export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  attributes?: Record<string, unknown>;
}

/** GraphNode after dagre layout has assigned a position. xyflow consumes this. */
export interface LayoutedGraphNode extends GraphNode {
  position: { x: number; y: number };
}

export interface GraphEdge {
  id: string;
  predicate: EdgePredicate;
  subjectKind: NodeKind;
  subjectId: string;
  objectKind: NodeKind;
  objectId: string;
  derived: boolean;
  sourceBasis: "sis" | "iep" | "manual" | "policy" | "consent" | "derived";
  sourceRef?: string;
  startAt?: string | null;
  endAt?: string | null;
}

export type PersonaKind =
  | "teacher"
  | "case_manager"
  | "specialist"
  | "administrator"
  | "guardian"
  | "auditor";

export interface ActingPersona {
  personId: string;
  displayName: string;
  kind: PersonaKind;
  /** When set, the persona is scoped to one or more orgs (school/district). */
  orgScopeIds?: string[];
}
