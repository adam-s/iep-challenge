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
  | "IS_LEGAL_PARTY_FOR"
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

/** ADR-0007: legal-party type qualifier on IS_LEGAL_PARTY_FOR edges. */
export type PartyType =
  | "biological_parent"
  | "adoptive_parent"
  | "foster_parent"
  | "guardian"
  | "person_acting_in_place_of_parent"
  | "surrogate_parent"
  | "self_adult_student";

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

/**
 * The seven stakeholder personas the case-management surface supports.
 * Each persona has a primary home page and persona-scoped visibility.
 */
export type PersonaKind =
  | "case_manager"
  | "special_ed_teacher"
  | "gen_ed_teacher"
  | "related_service_provider"
  | "administrator"
  | "evaluator"
  | "family";

export interface ActingPersona {
  personId: string;
  displayName: string;
  kind: PersonaKind;
  /** When set, the persona is scoped to one or more orgs (school/district). */
  orgScopeIds?: string[];
}
