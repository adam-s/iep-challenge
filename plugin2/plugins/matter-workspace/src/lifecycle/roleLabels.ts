// Single source of truth for human-readable labels of the persona
// kinds + workflow-team sentinel that appear under "Waiting on" /
// "Next" callouts. Replaces four verbatim copies of ROLE_LABEL that
// lived across WorkflowDetailPage, IepSignaturePanel (now lifted to
// plugin-iep), WorkflowDetail, and buildWorkflowStateTree.
//
// IEP signer-role copy (parent / lea_representative / etc. with
// posture text) lives in plugin-iep — see iepApi.signerRoleSpec.
// This map is for the broader workflow-actor concept.

const ROLE_LABEL: Readonly<Record<string, string>> = {
  case_manager: "Case manager",
  family: "Family",
  student: "Student",
  evaluator: "Evaluator",
  special_ed_teacher: "Special-ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related service provider",
  administrator: "Administrator",
  team: "ARD team",
  system: "System",
  // §300.321 ARD required-role strings (used by ARD workflow
  // requiredRoles / recorded participants). Distinct vocabulary from
  // the persona kinds above — "parent"/"lea_representative" are not
  // persona kinds but appear on the meeting record.
  parent: "Parent / guardian",
  lea_representative: "LEA representative",
};

export function labelForRole(role: string): string {
  return ROLE_LABEL[role] ?? role;
}
