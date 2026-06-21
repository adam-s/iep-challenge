// @iep/services — the wiring layer between @iep/data, @iep/domain, and
// the presentation. Owns:
//   - MutationDefinition + MutationServices contracts
//   - performMutation — the standard parse/authorize/validate/tx/audit pipeline
//   - mutations/ — one file per named state-mutation, fully declarative
//
// Action handlers in apps/ become thin shells around performMutation. No
// zod schemas, no audit.emit calls, no persona-kind checks, no
// hand-rolled db.transaction wrappers live in apps/ once the lift is
// complete.

export {
  type MutationDefinition,
  type MutationServices,
  type Result,
  type ValidationIssue,
} from "./types";

export {
  buildServices,
  getServices,
  closeServices,
  type Services,
  type ServicesConfig,
} from "./composition";

export { performMutation } from "./perform-mutation";

// Concrete mutation declarations — one per named state-mutation. Apps
// import these by name and pass to performMutation.
export { pwnDraftedMutation } from "./mutations/pwn-drafted";
export { pwnSentMutation } from "./mutations/pwn-sent";
export { studentCreatedMutation } from "./mutations/student-created";
export { amendmentRecordedMutation } from "./mutations/amendment-recorded";
export { ardAttendanceRecordedMutation } from "./mutations/ard-attendance-recorded";
export { ardConsensusReachedMutation } from "./mutations/ard-consensus-reached";
export { altAssessmentUpsertedMutation } from "./mutations/alt-assessment-upserted";
export { serviceBasisUpsertedMutation } from "./mutations/service-basis-upserted";
export { lreHarmfulEffectsUpsertedMutation } from "./mutations/lre-harmful-effects-upserted";
export { saiPlanUpsertedMutation } from "./mutations/sai-plan-upserted";
export { ardRecessStartedMutation } from "./mutations/ard-recess-started";
export { ardReconvenedMutation } from "./mutations/ard-reconvened";
export { ardSpecialFactorsRecordedMutation } from "./mutations/ard-special-factors-recorded";
export { ardConvenedMutation } from "./mutations/ard-convened";
export { ardFinalizedMutation } from "./mutations/ard-finalized";
export { ardNoticeSentMutation } from "./mutations/ard-notice-sent";
export { ardRecordedMutation } from "./mutations/ard-recorded";
export { ardSignedMutation } from "./mutations/ard-signed";
export { autismSupplementUpsertedMutation } from "./mutations/autism-supplement-upserted";
export { consentDecidedMutation } from "./mutations/consent-decided";
export { disciplineIaesClosedMutation } from "./mutations/discipline-iaes-closed";
export { disciplineIaesOpenedMutation } from "./mutations/discipline-iaes-opened";
export { disciplineIncidentRecordedMutation } from "./mutations/discipline-incident-recorded";
export { disciplineManifestationReturnedMutation } from "./mutations/discipline-manifestation-returned";
export { disciplineManifestationSignedMutation } from "./mutations/discipline-manifestation-signed";
export { disciplineRestraintDocumentedMutation } from "./mutations/discipline-restraint-documented";
export { disciplineRestraintRecordedMutation } from "./mutations/discipline-restraint-recorded";
export { evaluationAssessmentAddedMutation } from "./mutations/evaluation-assessment-added";
export { evaluationCreatedMutation } from "./mutations/evaluation-created";
export { evaluationReedUpsertedMutation } from "./mutations/evaluation-reed-upserted";
export { evaluationTransitionedMutation } from "./mutations/evaluation-transitioned";
export { goalCreatedMutation } from "./mutations/goal-created";
export { goalFlaggedMutation } from "./mutations/goal-flagged";
export { goalUpdatedMutation } from "./mutations/goal-updated";
export { messageSentMutation } from "./mutations/message-sent";
export { noticeAcknowledgedMutation } from "./mutations/notice-acknowledged";
export { observationLoggedMutation } from "./mutations/observation-logged";
export { progressInteractionLoggedMutation } from "./mutations/progress-interaction-logged";
export { progressReportDraftEnsuredMutation } from "./mutations/progress-report-draft-ensured";
export { progressReportEntrySavedMutation } from "./mutations/progress-report-entry-saved";
export { progressReportFinalizedMutation } from "./mutations/progress-report-finalized";
export { progressReportNarrativeUpdatedMutation } from "./mutations/progress-report-narrative-updated";
export { pwnAcknowledgedMutation } from "./mutations/pwn-acknowledged";
export { recordsRequestedMutation } from "./mutations/records-requested";
export { roleEndedMutation } from "./mutations/role-ended";
export { roleGrantedMutation } from "./mutations/role-granted";
export { rsvpRecordedMutation } from "./mutations/rsvp-recorded";
export { section504CreatedMutation } from "./mutations/section-504-created";
export { section504ReevaluationCompletedMutation } from "./mutations/section-504-reevaluation-completed";
export { section504AnnualReviewCompletedMutation } from "./mutations/section-504-annual-review-completed";
export { section504SafeguardsRecordedMutation } from "./mutations/section-504-safeguards-recorded";
export { studentCaseManagedMutation } from "./mutations/student-case-managed";
export { supportCreatedMutation } from "./mutations/support-created";
export { supportDeletedMutation } from "./mutations/support-deleted";
export { supportUpdatedMutation } from "./mutations/support-updated";
export { surrogateAppointedMutation } from "./mutations/surrogate-appointed";
export { transferEventMutation } from "./mutations/transfer-event";
export { transitionTransferOfRightsSentMutation } from "./mutations/transition-transfer-of-rights-sent";
export { transitionUpsertedMutation } from "./mutations/transition-upserted";
export { viSupplementUpsertedMutation } from "./mutations/vi-supplement-upserted";
