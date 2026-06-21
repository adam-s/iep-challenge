// Single source of truth for "is this viewer the actor for a workflow
// step." Replaces three verbatim copies of isViewerActor that lived
// across WorkflowsPage, YourNextAction, and buildWorkflowStateTree.
//
// `waitingOn` comes from the lifecycle spec's StepSpec.waitingOn —
// either a persona-kind string (e.g., "case_manager", "family") or
// the IDEA-team sentinel "team" (everyone on the IEP team).
//
// "team" semantically = the §300.321 IEP team: case manager, sped +
// gen-ed teachers, evaluator, related-service provider. Admins and
// auditors are governance / observers — they can see the workflow
// but the workflow isn't waiting on them to act.

const TEAM_KINDS: ReadonlySet<string> = new Set([
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "evaluator",
  "related_service_provider",
]);

export function isViewerActor(
  waitingOn: string,
  viewerKind: string,
): boolean {
  if (waitingOn === viewerKind) return true;
  if (waitingOn === "team") return TEAM_KINDS.has(viewerKind);
  return false;
}
