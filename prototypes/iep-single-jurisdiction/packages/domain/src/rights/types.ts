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

export type SourceBasis =
  | "sis"
  | "iep"
  | "manual"
  | "policy"
  | "consent"
  | "derived";

export interface GraphEdge {
  id: string;
  predicate: EdgePredicate;
  subjectKind: NodeKind;
  subjectId: string;
  objectKind: NodeKind;
  objectId: string;
  derived: boolean;
  sourceBasis: SourceBasis;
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
  orgScopeIds?: string[];
}
