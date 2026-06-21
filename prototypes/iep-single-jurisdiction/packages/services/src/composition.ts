import "server-only";
import {
  altAssessmentQueries,
  ardQueries,
  atlasQueries,
  auditQueries,
  communicationsQueries,
  complianceQueries,
  consentQueries,
  createPostgresClient,
  disciplineQueries,
  disclosureQueries,
  evaluationQueries,
  iepQueries,
  interactionQueries,
  messagingQueries,
  noticeQueries,
  notifyQueries,
  observationQueries,
  progressQueries,
  pwnQueries,
  recordsRequestQueries,
  rightsQueries,
  roleAssignmentQueries,
  lreHarmfulEffectsQueries,
  saiPlanQueries,
  schoolQueries,
  section504Queries,
  serviceBasisQueries,
  studentQueries,
  supplementsQueries,
  surrogateQueries,
  transferQueries,
  transitionQueries,
  userQueries,
} from "@iep/data";
import {
  DEBUG,
  realClock,
  readFrozenClockFromEnv,
  type Clock,
  type MachineDeps,
} from "@iep/domain";
import {
  ardLifecycleMachine,
  ardMachine,
  currentContext,
  listParticipantCandidates,
  validateForFinalization,
} from "@iep/domain/machines";
import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import { disciplineMachine } from "@iep/domain/discipline";
import { evaluationsMachine } from "@iep/domain/evaluations";
import { pwnMachine } from "@iep/domain/pwn";
import { transferMachine } from "@iep/domain/transfer";
import {
  canPerform,
  canSeeIepVersion,
  canSeeStudent,
  deriveVisibility,
  filterVisibleEdges,
} from "@iep/domain/rights";
import {
  ensureDistrictAnnouncementThread,
  ensureParentCmThread,
  ensurePlanTeamThread,
  getThreadForPersona,
  listForPersona,
  reconcileAfterEdgeChange,
  reconcileThreadAudience,
  sendHumanMessage,
  sendSystemMessage,
} from "./messaging";
import { resolveCounterparty } from "./messaging/counterparty";
import { listForPersona as feedListForPersona } from "./feed";

// Composition root for the IEP monorepo. The single consolidated
// wiring used by `apps/web`. Surfaces no longer construct their own
// services — they call getServices() from @iep/services and rely on
// this single source of truth.
//
// Mutations in packages/services/src/mutations/ type their per-action
// service subset as Pick<Services, ...>.

const rights = {
  loadActiveEdges: rightsQueries.loadActiveEdges,
  loadActingPersona: rightsQueries.loadActingPersona,
  loadActiveRoles: rightsQueries.loadActiveRoles,
  selectPrincipalRole: rightsQueries.selectPrincipalRole,
  insertEdge: rightsQueries.insertEdge,
  insertEdges: rightsQueries.insertEdges,
  endResponsibleForGoalEdge: rightsQueries.endResponsibleForGoalEdge,
  canPerform,
  deriveVisibility,
  canSeeStudent,
  canSeeIepVersion,
  filterVisibleEdges,
} as const;

const roleGrants = {
  list: roleAssignmentQueries.listRoleAssignments,
  get: roleAssignmentQueries.getRoleAssignment,
  create: roleAssignmentQueries.createRoleAssignment,
  end: roleAssignmentQueries.endRoleAssignment,
} as const;

const directory = {
  listUsers: userQueries.listUsers,
  listUsersById: userQueries.listUsersById,
  listUsersByRoles: userQueries.listUsersByRoles,
  listPersonas: userQueries.listPersonasWithActiveRoles,
  listSchools: schoolQueries.listSchools,
  listClassrooms: schoolQueries.listClassrooms,
} as const;

const audit = {
  emit: auditQueries.emitAudit,
  list: auditQueries.listAuditLogs,
  // Single-pass feed read — pushes the rights-scope check into the SQL
  // WHERE clause so services.feed.listForPersona doesn't have to
  // over-fetch and post-filter in JS. Backed by the denormalized
  // `audit_logs.student_id` column (migration 0022).
  listForFeed: auditQueries.listAuditLogsForFeed,
  listEventsForAggregate: auditQueries.listDomainEventsForAggregate,
} as const;

const notify = {
  resolveRecipients: notifyQueries.resolveRecipients,
} as const;

const notices = {
  create: noticeQueries.createNotice,
  get: noticeQueries.getNotice,
  listForRecipient: noticeQueries.listNoticesForRecipient,
  listForVersion: noticeQueries.listNoticesForVersion,
  listByVersions: noticeQueries.listNoticesByVersions,
  studentIdsWithNoticeByRef: noticeQueries.studentIdsWithNoticeByRef,
  acknowledge: noticeQueries.acknowledgeNotice,
} as const;

const pwns = {
  machine: pwnMachine,
  create: pwnQueries.createPwn,
  get: pwnQueries.getPwn,
  list: pwnQueries.listPwns,
  listForStudent: pwnQueries.listPwnsForStudent,
  findLatest: pwnQueries.findLatestPwn,
  markDelivered: pwnQueries.markPwnDelivered,
  markAcknowledged: pwnQueries.markPwnAcknowledged,
  markUnacknowledgedAfterWindow: pwnQueries.markPwnUnacknowledgedAfterWindow,
} as const;

const compliance = {
  listMissingNotices: complianceQueries.listMissingNotices,
  summarize: complianceQueries.summarizeCompliance,
} as const;

const consents = {
  get: consentQueries.getConsent,
  create: consentQueries.createConsent,
  listRequestedForPerson: consentQueries.listRequestedConsentsForPerson,
  listForStudents: consentQueries.listConsentsForStudents,
  recordDecision: consentQueries.recordConsentDecision,
} as const;

const recordsRequests = {
  create: recordsRequestQueries.createRecordsRequest,
  get: recordsRequestQueries.getRecordsRequest,
  listForPerson: recordsRequestQueries.listRequestsForPerson,
  listOpenForStudents: recordsRequestQueries.listOpenRequestsForStudents,
} as const;

// Legacy `communication_threads` + `messages` + `message_thread_reads`
// helpers — backs the family-side parent inbox seed + read path that
// shipped in cycle 0017. Kept under its own namespace so the new
// rights-derived messaging surface (below) can claim `messages` per
// the messaging-spec Phase 1 contract.
const communicationThreads = {
  listThreadsForStudents: communicationsQueries.listThreadsForStudents,
  getThreadForStudents: communicationsQueries.getThreadForStudents,
  countUnreadThreadsForStudents:
    communicationsQueries.countUnreadThreadsForStudents,
  markThreadRead: communicationsQueries.markThreadRead,
} as const;

// Rights-derived messaging foundation (temp/messaging-spec.md). The
// query namespace below back the four-table tree under
// schema/messaging.ts. The cycle-40 business helpers
// (ensureParentCmThread, sendSystemMessage, listForPersona,
// getThreadForPersona) live in ./messaging and are bound onto the
// composed services object below so call-sites read `services.messages.*`
// without threading the query namespace by hand.
const messagesQueries = {
  createThread: messagingQueries.createThread,
  appendMessage: messagingQueries.appendMessage,
  listThreadsForPerson: messagingQueries.listThreadsForPerson,
  listMessagesInThread: messagingQueries.listMessagesInThread,
  setAudienceResolution: messagingQueries.setAudienceResolution,
  markRead: messagingQueries.markRead,
  countUnreadInThreadForPerson: messagingQueries.countUnreadInThreadForPerson,
  countUnreadInThreadsForPerson:
    messagingQueries.countUnreadInThreadsForPerson,
  findThreadByIepVersionAndKind: messagingQueries.findThreadByIepVersionAndKind,
  findThreadById: messagingQueries.findThreadById,
  findThreadForPersona: messagingQueries.findThreadForPersona,
  listPlanTeamThreadsForStudent: messagingQueries.listPlanTeamThreadsForStudent,
  listAllThreads: messagingQueries.listAllThreads,
  listAudienceResolutionsForThread:
    messagingQueries.listAudienceResolutionsForThread,
  deleteAudienceResolutions: messagingQueries.deleteAudienceResolutions,
} as const;

// The shape exposed at `services.messages`. Combines the cycle-38 low-
// level query wrappers (DB-level CRUD on the four messaging tables)
// with the cycle-40 business helpers (idempotent thread
// materialization, system auto-post, inbox + thread-detail). State-
// machine mutations call into the business helpers; the legacy query
// path stays exposed for the seed scripts + a few audit surfaces that
// reach below the business layer.
//
// Note on dependency injection: ensureParentCmThread + listForPersona
// + getThreadForPersona need the `rights` namespace (for
// loadActiveEdges) and the `messages` query namespace itself. We
// resolve that circularity by binding inside `assembleWrappers`, where
// the composed services object is in scope.
export interface MessagesNamespace {
  // Low-level query wrappers.
  createThread: typeof messagingQueries.createThread;
  appendMessage: typeof messagingQueries.appendMessage;
  listThreadsForPerson: typeof messagingQueries.listThreadsForPerson;
  listMessagesInThread: typeof messagingQueries.listMessagesInThread;
  setAudienceResolution: typeof messagingQueries.setAudienceResolution;
  markRead: typeof messagingQueries.markRead;
  countUnreadInThreadForPerson: typeof messagingQueries.countUnreadInThreadForPerson;
  countUnreadInThreadsForPerson: typeof messagingQueries.countUnreadInThreadsForPerson;
  findThreadByIepVersionAndKind: typeof messagingQueries.findThreadByIepVersionAndKind;
  findThreadById: typeof messagingQueries.findThreadById;
  findThreadForPersona: typeof messagingQueries.findThreadForPersona;
  listPlanTeamThreadsForStudent: typeof messagingQueries.listPlanTeamThreadsForStudent;
  listAllThreads: typeof messagingQueries.listAllThreads;
  listAudienceResolutionsForThread: typeof messagingQueries.listAudienceResolutionsForThread;
  deleteAudienceResolutions: typeof messagingQueries.deleteAudienceResolutions;
  // Business helpers — partially-applied with `services` so call-sites
  // pass only the per-request args.
  ensureParentCmThread: (
    db: Parameters<typeof ensureParentCmThread>[0],
    input: Parameters<typeof ensureParentCmThread>[2],
  ) => ReturnType<typeof ensureParentCmThread>;
  ensurePlanTeamThread: (
    db: Parameters<typeof ensurePlanTeamThread>[0],
    input: Parameters<typeof ensurePlanTeamThread>[2],
  ) => ReturnType<typeof ensurePlanTeamThread>;
  ensureDistrictAnnouncementThread: (
    db: Parameters<typeof ensureDistrictAnnouncementThread>[0],
    input: Parameters<typeof ensureDistrictAnnouncementThread>[2],
  ) => ReturnType<typeof ensureDistrictAnnouncementThread>;
  reconcileThreadAudience: (
    db: Parameters<typeof reconcileThreadAudience>[0],
    threadId: Parameters<typeof reconcileThreadAudience>[2],
  ) => ReturnType<typeof reconcileThreadAudience>;
  reconcileAfterEdgeChange: (
    db: Parameters<typeof reconcileAfterEdgeChange>[0],
    input: Parameters<typeof reconcileAfterEdgeChange>[2],
  ) => ReturnType<typeof reconcileAfterEdgeChange>;
  sendSystemMessage: (
    db: Parameters<typeof sendSystemMessage>[0],
    input: Parameters<typeof sendSystemMessage>[2],
  ) => ReturnType<typeof sendSystemMessage>;
  sendHumanMessage: (
    db: Parameters<typeof sendHumanMessage>[0],
    input: Parameters<typeof sendHumanMessage>[2],
  ) => ReturnType<typeof sendHumanMessage>;
  listForPersona: (
    db: Parameters<typeof listForPersona>[0],
    personId: Parameters<typeof listForPersona>[2],
    options?: Parameters<typeof listForPersona>[3],
  ) => ReturnType<typeof listForPersona>;
  getThreadForPersona: (
    db: Parameters<typeof getThreadForPersona>[0],
    threadId: Parameters<typeof getThreadForPersona>[2],
    personId: Parameters<typeof getThreadForPersona>[3],
  ) => ReturnType<typeof getThreadForPersona>;
  resolveCounterparty: (
    db: Parameters<typeof resolveCounterparty>[0],
    input: Parameters<typeof resolveCounterparty>[2],
  ) => ReturnType<typeof resolveCounterparty>;
}

// Feed substrate — persona-filtered notification stream that joins
// audit events with system-origin messages. The helper is partially-
// applied with `{ rights, audit, messages }` in assembleWrappers below
// so call-sites pass only the per-request args.
export interface FeedNamespace {
  listForPersona: (
    db: Parameters<typeof feedListForPersona>[0],
    personIdOrPersona: Parameters<typeof feedListForPersona>[2],
    options?: Parameters<typeof feedListForPersona>[3],
  ) => ReturnType<typeof feedListForPersona>;
}

const progressReports = {
  getDraftForVersion: progressQueries.getDraftReportForVersion,
  getById: progressQueries.getProgressReportById,
  listForVersion: progressQueries.listProgressReportsForVersion,
  create: progressQueries.createProgressReport,
  update: progressQueries.updateProgressReport,
  listEntries: progressQueries.listEntriesForReport,
  upsertEntry: progressQueries.upsertProgressReportEntry,
} as const;

const ieps = {
  listForStudents: iepQueries.listIepsForStudents,
  listWithAnnualReviewDue: iepQueries.listIepsWithAnnualReviewDue,
  createIep: iepQueries.createIep,
  getIep: iepQueries.getIep,
  createVersion: iepQueries.createIepVersion,
  getVersion: iepQueries.getIepVersion,
  updateSnapshot: iepQueries.updateIepVersionSnapshot,
  listMeetings: iepQueries.listMeetingsForIepVersion,
  getCurrentOpenMeeting: iepQueries.getCurrentOpenMeeting,
  getMeetingById: iepQueries.getMeetingById,
  listOpenMeetingsForParticipant: iepQueries.listOpenMeetingsForParticipant,
  getLatestEffectiveVersionForStudent:
    iepQueries.getLatestEffectiveVersionForStudent,
  createMeeting: iepQueries.createMeeting,
  updateMeeting: iepQueries.updateMeeting,
  listGoals: iepQueries.listGoalsForIepVersion,
  listFlaggedGoalsForVersions: iepQueries.listFlaggedGoalsForVersions,
  listSupports: iepQueries.listSupportsForIepVersion,
  listServicePlans: iepQueries.listServicePlansForIepVersion,
  getGoal: iepQueries.getGoal,
  createGoal: iepQueries.createGoal,
  updateGoal: iepQueries.updateGoal,
  flagGoalForRevision: iepQueries.flagGoalForRevision,
  getSupport: iepQueries.getSupport,
  createSupport: iepQueries.createSupport,
  updateSupport: iepQueries.updateSupport,
  deleteSupport: iepQueries.deleteSupport,
} as const;

const interactions = {
  create: interactionQueries.createInteraction,
  listRecentForStudent: interactionQueries.listRecentForStudent,
  listRecentForGoal: interactionQueries.listRecentForGoal,
  getWeeklyProgress: interactionQueries.getWeeklyProgress,
} as const;

const disclosures = {
  listAuditRowsForStudent: disclosureQueries.listAuditRowsForStudent,
  listSchoolOfficials: disclosureQueries.listSchoolOfficialAccessForStudent,
} as const;

const transfers = {
  machine: transferMachine,
  getActiveForStudent: transferQueries.getActiveTransferForStudent,
  get: transferQueries.getTransfer,
  listForStudent: transferQueries.listTransfersForStudent,
  listOpenForStudents: transferQueries.listOpenTransfersForStudents,
  listAll: transferQueries.listAllTransfers,
  create: transferQueries.createTransfer,
  transitionIfStatus: transferQueries.transitionTransferIfStatus,
  acquireStudentLock: transferQueries.acquireStudentTransferLock,
} as const;

const transitions = {
  getActiveEffectiveVersionForStudent:
    transitionQueries.getActiveEffectiveVersionForStudent,
  getIepById: transitionQueries.getIepById,
  getTransitionForIep: transitionQueries.getTransitionForIep,
  upsertTransitionForIep: transitionQueries.upsertTransitionForIep,
  acquireIepLock: transitionQueries.acquireIepTransitionLock,
} as const;

const altAssessment = {
  acquireIepLock: altAssessmentQueries.acquireIepAltAssessmentLock,
  getForIep: altAssessmentQueries.getAltAssessmentForIep,
  upsertForIep: altAssessmentQueries.upsertAltAssessmentForIep,
} as const;

const serviceBasis = {
  acquireIepLock: serviceBasisQueries.acquireIepServiceBasisLock,
  getForIep: serviceBasisQueries.getServiceBasisForIep,
  upsertForIep: serviceBasisQueries.upsertServiceBasisForIep,
} as const;

const lreHarmfulEffects = {
  acquireIepLock: lreHarmfulEffectsQueries.acquireIepLreLock,
  getForIep: lreHarmfulEffectsQueries.getLreHarmfulEffectsForIep,
  upsertForIep: lreHarmfulEffectsQueries.upsertLreHarmfulEffectsForIep,
} as const;

const saiPlan = {
  acquireIepLock: saiPlanQueries.acquireIepSaiLock,
  getForIep: saiPlanQueries.getSaiPlanForIep,
  upsertForIep: saiPlanQueries.upsertSaiPlanForIep,
} as const;

const surrogate = {
  appoint: surrogateQueries.appointSurrogate,
  hasActive: surrogateQueries.hasActiveSurrogate,
  acquireStudentLock: surrogateQueries.acquireStudentSurrogateLock,
  listAppointments: surrogateQueries.listSurrogateAppointments,
  listStudentsNeeding: surrogateQueries.listStudentsNeedingSurrogate,
} as const;

const supplements = {
  acquireIepLock: supplementsQueries.acquireIepSupplementLock,
  getAutismForIep: supplementsQueries.getAutismSupplementForIep,
  getViForIep: supplementsQueries.getViSupplementForIep,
  upsertAutismForIep: supplementsQueries.upsertAutismSupplement,
  upsertViForIep: supplementsQueries.upsertViSupplement,
} as const;

const section504 = {
  acquireStudentLock: section504Queries.acquireStudent504Lock,
  getActiveForStudent: section504Queries.getActivePlanForStudent,
  get: section504Queries.getPlan,
  create: section504Queries.createPlan,
  listForRegistry: section504Queries.listPlansForRegistry,
  reschedule: section504Queries.reschedulePlan,
  recordSafeguardDelivery: section504Queries.recordSafeguardDelivery,
} as const;

const atlas = {
  counts: atlasQueries.getAtlasCounts,
  schoolsWithCounts: atlasQueries.listSchoolsWithCounts,
  schoolDetail: atlasQueries.getSchoolDetail,
  meetings: atlasQueries.listDistrictMeetings,
  search: atlasQueries.searchAll,
  focusNodeChoices: atlasQueries.listFocusNodeChoices,
  edgesForFocus: atlasQueries.listEdgesForFocus,
  recentAudit: atlasQueries.listRecentAudit,
} as const;

const discipline = {
  machine: disciplineMachine,
  listIncidentsForStudent: disciplineQueries.listIncidentsForStudent,
  listIncidentsForStudents: disciplineQueries.listIncidentsForStudents,
  createIncident: disciplineQueries.createIncident,
  sumRemovalDaysForStudent: disciplineQueries.sumRemovalDaysForStudent,
  acquireStudentLock: disciplineQueries.acquireStudentDisciplineLock,
  getManifestation: disciplineQueries.getManifestation,
  listPendingManifestations: disciplineQueries.listPendingManifestations,
  listAllManifestationsForStudents:
    disciplineQueries.listAllManifestationsForStudents,
  createManifestation: disciplineQueries.createManifestation,
  updateManifestation: disciplineQueries.updateManifestation,
  updatePendingManifestation: disciplineQueries.updatePendingManifestation,
  getIaesPlacement: disciplineQueries.getIaesPlacement,
  listActiveIaesPlacements: disciplineQueries.listActiveIaesPlacements,
  createIaesPlacement: disciplineQueries.createIaesPlacement,
  updateIaesPlacement: disciplineQueries.updateIaesPlacement,
  closeOpenIaesPlacement: disciplineQueries.closeOpenIaesPlacement,
  getRestraint: disciplineQueries.getRestraint,
  listRecentRestraints: disciplineQueries.listRecentRestraints,
  listRestraintsForStudent: disciplineQueries.listRestraintsForStudent,
  createRestraint: disciplineQueries.createRestraint,
  updateRestraint: disciplineQueries.updateRestraint,
  documentPendingRestraint: disciplineQueries.documentPendingRestraint,
} as const;

const evaluations = {
  machine: evaluationsMachine,
  list: evaluationQueries.listEvaluations,
  listForStudent: evaluationQueries.listEvaluationsForStudent,
  listForStudents: evaluationQueries.listEvaluationsForStudents,
  get: evaluationQueries.getEvaluation,
  create: evaluationQueries.createEvaluation,
  update: evaluationQueries.updateEvaluation,
  getReedForEvaluation: evaluationQueries.getReedForEvaluation,
  listEvaluationsWithReed: evaluationQueries.listEvaluationsWithReed,
  upsertReedForEvaluation: evaluationQueries.upsertReedForEvaluation,
  listMostRecentEligibility:
    evaluationQueries.listMostRecentEligibilityForStudents,
  countByState: evaluationQueries.countEvaluationsByStateForStudents,
} as const;

const observations = {
  create: observationQueries.createBehaviorObservation,
  listForStudents: observationQueries.listBehaviorObservationsForStudents,
} as const;

const ard = {
  // Unified Machine adapter (see packages/domain/src/machine.ts).
  // `machine.next(snap, evt, deps) → { ok, snapshot } | { ok, reason }`,
  // `machine.getState(snap) → state`, `machine.init(input, deps) → snap`.
  // Same outside shape as services.discipline.machine,
  // services.evaluations.machine, etc.
  machine: ardMachine,
  // Raw xstate machine kept for the visualization layer + scenario
  // replay surface. App + service code goes through `machine` (above).
  lifecycleMachine: ardLifecycleMachine,
  // ARD-specific helpers — opaque snapshot makes these necessary even
  // with the unified adapter.
  currentContext,
  validateForFinalization,
  listParticipantCandidates,
  listScenarios: ardQueries.listScenarioArds,
  getScenarioBySlug: ardQueries.getScenarioArdBySlug,
  countScenarioEvents: ardQueries.countScenarioEvents,
  appendScenarioEvent: ardQueries.appendScenarioEvent,
  resetScenarioEvents: ardQueries.resetScenarioEvents,
} as const;

export type Services = {
  students: typeof studentQueries;
  rights: typeof rights;
  roleGrants: typeof roleGrants;
  directory: typeof directory;
  ieps: typeof ieps;
  ard: typeof ard;
  audit: typeof audit;
  notify: typeof notify;
  notices: typeof notices;
  pwns: typeof pwns;
  compliance: typeof compliance;
  consents: typeof consents;
  recordsRequests: typeof recordsRequests;
  communicationThreads: typeof communicationThreads;
  messages: MessagesNamespace;
  feed: FeedNamespace;
  progressReports: typeof progressReports;
  interactions: typeof interactions;
  disclosures: typeof disclosures;
  evaluations: typeof evaluations;
  discipline: typeof discipline;
  observations: typeof observations;
  transfers: typeof transfers;
  transitions: typeof transitions;
  altAssessment: typeof altAssessment;
  serviceBasis: typeof serviceBasis;
  lreHarmfulEffects: typeof lreHarmfulEffects;
  saiPlan: typeof saiPlan;
  surrogate: typeof surrogate;
  supplements: typeof supplements;
  section504: typeof section504;
  atlas: typeof atlas;
  db: ReturnType<typeof createPostgresClient>["db"];
  config: { personaSecret: string; clock: Clock };
  // Deps blob shared by every state machine in @iep/domain. Built once
  // by assembleWrappers from the composed clock + the default district
  // calendar, then passed to `services.<x>.machine.next(snap, evt,
  // deps)` by every mutation. Lifting this out of per-mutation
  // boilerplate is the practical reason the unified MachineDeps shape
  // exists.
  machineDeps: MachineDeps;
};

export type ServicesConfig = {
  databaseUrl: string;
  personaSecret: string;
  clock?: Clock;
};

function assembleWrappers(
  db: Services["db"],
  config: Services["config"],
): Services {
  // The business helpers in ./messaging need a small `services` shape
  // (rights + the query namespace). Build a closure that re-uses the
  // composed object — the helpers are pure functions partially-applied
  // here so call-sites pass only the per-request args.
  const messages: MessagesNamespace = {
    ...messagesQueries,
    ensureParentCmThread: (db, input) =>
      ensureParentCmThread(db, { rights, messages: messagesQueries }, input),
    ensurePlanTeamThread: (db, input) =>
      ensurePlanTeamThread(db, { rights, messages: messagesQueries }, input),
    ensureDistrictAnnouncementThread: (db, input) =>
      ensureDistrictAnnouncementThread(
        db,
        {
          rights,
          messages: messagesQueries,
          directory,
          roleGrants,
        },
        input,
      ),
    reconcileThreadAudience: (db, threadId) =>
      reconcileThreadAudience(
        db,
        { rights, messages: messagesQueries },
        threadId,
      ),
    reconcileAfterEdgeChange: (db, input) =>
      reconcileAfterEdgeChange(
        db,
        { rights, messages: messagesQueries },
        input,
      ),
    sendSystemMessage: (db, input) =>
      sendSystemMessage(db, { rights, messages: messagesQueries }, input),
    sendHumanMessage: (db, input) =>
      sendHumanMessage(db, { rights, messages: messagesQueries }, input),
    listForPersona: (db, personId, options) =>
      listForPersona(db, { rights, messages: messagesQueries }, personId, options),
    getThreadForPersona: (db, threadId, personId) =>
      getThreadForPersona(
        db,
        { rights, messages: messagesQueries },
        threadId,
        personId,
      ),
    resolveCounterparty: (db, input) =>
      resolveCounterparty(db, { directory }, input),
  };

  const feed: FeedNamespace = {
    listForPersona: (db, personIdOrPersona, options) =>
      feedListForPersona(
        db,
        { rights, audit, messages: messagesQueries },
        personIdOrPersona,
        options,
      ),
  };

  const machineDeps: MachineDeps = {
    clock: config.clock,
    registry: defaultCalendarRegistry(),
  };

  return {
    db,
    students: studentQueries,
    rights,
    roleGrants,
    directory,
    ieps,
    ard,
    audit,
    notify,
    notices,
    pwns,
    compliance,
    consents,
    recordsRequests,
    communicationThreads,
    messages,
    feed,
    progressReports,
    interactions,
    disclosures,
    evaluations,
    discipline,
    observations,
    transfers,
    transitions,
    altAssessment,
    serviceBasis,
    lreHarmfulEffects,
    saiPlan,
    surrogate,
    supplements,
    section504,
    atlas,
    config,
    machineDeps,
  };
}

export function buildServices(config: ServicesConfig): Services {
  DEBUG("services.composition", "constructing services", () => ({
    databaseUrl: config.databaseUrl,
  }));
  const { db } = createPostgresClient(config.databaseUrl);
  return assembleWrappers(db, {
    personaSecret: config.personaSecret,
    clock: config.clock ?? realClock,
  });
}

function readDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is required. Copy .env.local.example to .env.local and adjust if needed.",
    );
  }
  return url;
}

function readPersonaSecret(): string {
  const secret = process.env.IEP_PERSONA_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "IEP_PERSONA_SECRET is required and must be at least 32 chars. Generate one with `openssl rand -hex 32`.",
    );
  }
  return secret;
}

// IEP_CLOCK_FREEZE is set by the control room when running a workflow
// step so audit timestamps and any `clock.now()` reads are reproducible.
// Regular dev leaves it unset and we fall back to the wall clock.
function readClock(): Clock {
  return readFrozenClockFromEnv(process.env.IEP_CLOCK_FREEZE) ?? realClock;
}

type Singleton = {
  services: Services;
  client: ReturnType<typeof createPostgresClient>["client"];
};

// Stashed on globalThis so HMR module replacement under Next.js dev
// keeps the SAME postgres pool across reloads. Without this, every HMR
// cycle creates a fresh module instance with its own singleton, and the
// old module's 10-connection pool is orphaned. Over a long dev session
// pg_stat_activity climbs past max_connections and pages start failing
// 500s with "too many clients" / random query timeouts.
//
// `globalThis` survives module replacement; module-scoped `let` does
// not. The cast is necessary because globalThis is `any`-typed for this
// custom key.
declare global {
  // eslint-disable-next-line no-var
  var __iepServicesSingleton: Promise<Singleton> | undefined;
}

async function buildSingleton(): Promise<Singleton> {
  const url = readDatabaseUrl();
  const personaSecret = readPersonaSecret();
  const clock = readClock();
  DEBUG("services.composition", "constructing singleton", () => ({ url }));
  const { db, client } = createPostgresClient(url);
  return {
    services: assembleWrappers(db, { personaSecret, clock }),
    client,
  };
}

export async function getServices(): Promise<Services> {
  if (!globalThis.__iepServicesSingleton) {
    globalThis.__iepServicesSingleton = buildSingleton();
  }
  return (await globalThis.__iepServicesSingleton).services;
}

export async function closeServices(): Promise<void> {
  const pending = globalThis.__iepServicesSingleton;
  if (!pending) return;
  globalThis.__iepServicesSingleton = undefined;
  try {
    const { client } = await pending;
    await client.end({ timeout: 5 });
  } catch (err) {
    DEBUG("services.composition", "closeServices error", () => ({
      err: (err as Error).message,
    }));
  }
}

let shutdownRegistered = false;
function registerShutdownOnce(): void {
  if (shutdownRegistered) return;
  shutdownRegistered = true;
  const stop = (): void => {
    void closeServices();
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  process.once("beforeExit", stop);
}
registerShutdownOnce();
