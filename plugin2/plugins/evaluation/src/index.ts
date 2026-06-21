import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import {
  EVALUATION_MACHINE_ID,
  evaluationFlowMachine,
} from "./evaluationFlow.js";
import {
  bindEvaluationStore,
  completeReedAction,
  consentGrantedAction,
  consentRefusedAction,
  determineNoMoreDataAction,
  handOffToEligibilityAction,
  proposeAction,
  skipReedAction,
  startReedAction,
  submitReportAction,
  withdrawAction,
} from "./actions.js";

// Each persona-role gate is composed with MATTER_ACCESS_POLICY so
// "right kind AND access to this matter" is the standing rule.
const caseManagerOrAdmin = {
  all: [
    { any: [{ role: "case_manager" }, { role: "administrator" }] },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const evaluatorOrCaseManagerOrAdmin = {
  all: [
    {
      any: [
        { role: "evaluator" },
        { role: "case_manager" },
        { role: "administrator" },
      ],
    },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const familyOrStaff = {
  all: [
    {
      any: [
        { role: "family" },
        { role: "student" },
        { role: "case_manager" },
        { role: "administrator" },
      ],
    },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const evaluationPlugin = definePlugin({
  id: "evaluation",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { evaluationFlow: evaluationFlowMachine },
    accessControl: {
      policies: [
        {
          id: "evaluation.propose",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "evaluation.startReed",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "evaluation.skipReed",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "evaluation.completeReed",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "evaluation.determineNoMoreData",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        // The consent decision belongs to the parent / adult student — see
        // §300.300. These actions mirror the consent workflow back onto
        // the evaluation pipeline.
        {
          id: "evaluation.consentGranted",
          floor: true,
          requires: familyOrStaff,
        },
        {
          id: "evaluation.consentRefused",
          floor: true,
          requires: familyOrStaff,
        },
        {
          id: "evaluation.submitReport",
          floor: true,
          requires: evaluatorOrCaseManagerOrAdmin,
        },
        {
          id: "evaluation.handOffToEligibility",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "evaluation.withdraw",
          floor: true,
          requires: familyOrStaff,
        },
      ],
    },
    auditEmitters: [],
    serverActions: {
      propose: proposeAction,
      startReed: startReedAction,
      skipReed: skipReedAction,
      completeReed: completeReedAction,
      determineNoMoreData: determineNoMoreDataAction,
      consentGranted: consentGrantedAction,
      consentRefused: consentRefusedAction,
      submitReport: submitReportAction,
      handOffToEligibility: handOffToEligibilityAction,
      withdraw: withdrawAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindEvaluationStore(snapshotStoreFor(db, EVALUATION_MACHINE_ID));
    ctx.logger.info("evaluation: machine + 10 actions + snapshot store online");
  },
});

export default evaluationPlugin;

export {
  evaluationFlowMachine,
  currentStateOf,
  type EvaluationContext,
  type EvaluationEvent,
  type EvaluationKind,
} from "./evaluationFlow.js";
