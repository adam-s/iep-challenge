// Per-mutation declarations. Each file in this directory exports one
// MutationDefinition. Action handlers in apps/ import the specific
// mutation they need and pass it to performMutation; no central
// registry/map — discovery is by grep + file naming.

export { pwnDraftedMutation } from "./pwn-drafted";
export { pwnSentMutation } from "./pwn-sent";
export { studentCreatedMutation } from "./student-created";
export { amendmentRecordedMutation } from "./amendment-recorded";
export { ardAttendanceRecordedMutation } from "./ard-attendance-recorded";
export { ardConsensusReachedMutation } from "./ard-consensus-reached";
export { ardConvenedMutation } from "./ard-convened";
export { ardFinalizedMutation } from "./ard-finalized";
export { ardNoticeSentMutation } from "./ard-notice-sent";
export { ardRecordedMutation } from "./ard-recorded";
export { ardSignedMutation } from "./ard-signed";
export { autismSupplementUpsertedMutation } from "./autism-supplement-upserted";
export { consentDecidedMutation } from "./consent-decided";
export { disciplineIaesClosedMutation } from "./discipline-iaes-closed";
export { disciplineIaesOpenedMutation } from "./discipline-iaes-opened";
export { disciplineIncidentRecordedMutation } from "./discipline-incident-recorded";
export { disciplineManifestationReturnedMutation } from "./discipline-manifestation-returned";
export { disciplineManifestationSignedMutation } from "./discipline-manifestation-signed";
export { disciplineRestraintDocumentedMutation } from "./discipline-restraint-documented";
export { disciplineRestraintRecordedMutation } from "./discipline-restraint-recorded";
export { evaluationAssessmentAddedMutation } from "./evaluation-assessment-added";
export { evaluationCreatedMutation } from "./evaluation-created";
export { evaluationReedUpsertedMutation } from "./evaluation-reed-upserted";
export { evaluationTransitionedMutation } from "./evaluation-transitioned";
export { goalCreatedMutation } from "./goal-created";
export { goalFlaggedMutation } from "./goal-flagged";
export { goalUpdatedMutation } from "./goal-updated";
export { messageSentMutation } from "./message-sent";
export { noticeAcknowledgedMutation } from "./notice-acknowledged";
export { observationLoggedMutation } from "./observation-logged";
export { progressInteractionLoggedMutation } from "./progress-interaction-logged";
export { progressReportDraftEnsuredMutation } from "./progress-report-draft-ensured";
export { progressReportEntrySavedMutation } from "./progress-report-entry-saved";
export { progressReportFinalizedMutation } from "./progress-report-finalized";
export { progressReportNarrativeUpdatedMutation } from "./progress-report-narrative-updated";
export { pwnAcknowledgedMutation } from "./pwn-acknowledged";
export { recordsRequestedMutation } from "./records-requested";
export { roleEndedMutation } from "./role-ended";
export { roleGrantedMutation } from "./role-granted";
export { rsvpRecordedMutation } from "./rsvp-recorded";
export { section504CreatedMutation } from "./section-504-created";
export { studentCaseManagedMutation } from "./student-case-managed";
export { supportCreatedMutation } from "./support-created";
export { supportDeletedMutation } from "./support-deleted";
export { supportUpdatedMutation } from "./support-updated";
export { surrogateAppointedMutation } from "./surrogate-appointed";
export { transferEventMutation } from "./transfer-event";
export { transitionTransferOfRightsSentMutation } from "./transition-transfer-of-rights-sent";
export { transitionUpsertedMutation } from "./transition-upserted";
export { viSupplementUpsertedMutation } from "./vi-supplement-upserted";
