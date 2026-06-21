// plugin-iep-meeting — the §300.322 ARD lifecycle.
//
// Builds the meeting workflow on @plugin/workflow + the framework's
// stateMachines primitive. The IEP DOCUMENT (artifact) lives in
// plugins/iep; THIS plugin owns the meeting that produces it.
//
// Lifted shape from plugin/plugins/meetings — minus the conflations.

import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";

// Plugin-local composed gates so per-policy declarations stay short.
const caseManagerOrAdmin = {
  all: [
    { any: [{ role: "case_manager" }, { role: "administrator" }] },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const adminOnly = {
  all: [{ role: "administrator" }, MATTER_ACCESS_POLICY],
} as const;
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { ARD_MACHINE_ID, ardFlowMachine } from "./ardFlow.js";
import {
  adoptAsTransferredAction,
  bindArdStore,
  consensusReachedAction,
  conveneMeetingAction,
  createArdAction,
  disagreeAction,
  finalizeForcedAction,
  forceImplementationAction,
  reconveneAction,
  recordAttendanceAction,
  sendNoticeAction,
  signAgreementAction,
  signaturesCompleteAction,
  supersedeAction,
  waiveNoticeWindowAction,
} from "./actions.js";

const iepMeetingPlugin = definePlugin({
  id: "iep-meeting",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { ardLifecycle: ardFlowMachine },
    accessControl: {
      policies: [
        {
          id: "iep-meeting.createArd",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.sendNotice",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.waiveNoticeWindow",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.conveneMeeting",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.consensusReached",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.signAgreement",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.disagree",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.reconvene",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.forceImplementation",
          floor: true,
          requires: adminOnly,
        },
        {
          id: "iep-meeting.finalizeForced",
          floor: true,
          requires: adminOnly,
        },
        {
          id: "iep-meeting.adoptAsTransferred",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.supersede",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "iep-meeting.recordAttendance",
          floor: true,
          requires: caseManagerOrAdmin,
        },
      ],
    },
    auditEmitters: [
      // The workflow's `state` column is the queryable projection;
      // audit emitters land via the framework's auditor at each
      // sendAndPersist call.
    ],
    serverActions: {
      createArd: createArdAction,
      sendNotice: sendNoticeAction,
      waiveNoticeWindow: waiveNoticeWindowAction,
      conveneMeeting: conveneMeetingAction,
      consensusReached: consensusReachedAction,
      signAgreement: signAgreementAction,
      disagree: disagreeAction,
      reconvene: reconveneAction,
      forceImplementation: forceImplementationAction,
      finalizeForced: finalizeForcedAction,
      adoptAsTransferred: adoptAsTransferredAction,
      supersede: supersedeAction,
      signaturesComplete: signaturesCompleteAction,
      recordAttendance: recordAttendanceAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindArdStore(snapshotStoreFor(db, ARD_MACHINE_ID));
    ctx.logger.info(
      "iep-meeting: ARD lifecycle online (machine + 14 actions + snapshot store)",
    );
  },
});

export default iepMeetingPlugin;

export {
  ARD_MACHINE_ID,
  ardFlowMachine,
  currentStateOf,
  isInEffect,
  isTerminal,
  type ARDContext,
  type ARDEvent,
  type ARDState,
} from "./ardFlow.js";
