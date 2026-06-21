import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import {
  ELIGIBILITY_MACHINE_ID,
  eligibilityFlowMachine,
} from "./eligibilityFlow.js";
import {
  bindEligibilityStore,
  conveneAction,
  determineEligibleAction,
  determineNotEligibleAction,
  openAction,
  withdrawAction,
} from "./actions.js";

const caseManagerOrAdmin = {
  all: [
    { any: [{ role: "case_manager" }, { role: "administrator" }] },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const determinationGroup = {
  all: [
    {
      any: [
        { role: "case_manager" },
        { role: "administrator" },
        { role: "evaluator" },
      ],
    },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const eligibilityPlugin = definePlugin({
  id: "eligibility",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { eligibilityFlow: eligibilityFlowMachine },
    accessControl: {
      policies: [
        {
          id: "eligibility.open",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "eligibility.convene",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        // §300.306(a)(1) — the *group* decides eligibility, with the
        // parent. The legal floor is "qualified group + parent"; we
        // enforce the qualified-staff floor here and trust the
        // convene-attendance record for the parent half.
        {
          id: "eligibility.determineEligible",
          floor: true,
          requires: determinationGroup,
        },
        {
          id: "eligibility.determineNotEligible",
          floor: true,
          requires: determinationGroup,
        },
        {
          id: "eligibility.withdraw",
          floor: true,
          requires: caseManagerOrAdmin,
        },
      ],
    },
    auditEmitters: [],
    serverActions: {
      open: openAction,
      convene: conveneAction,
      determineEligible: determineEligibleAction,
      determineNotEligible: determineNotEligibleAction,
      withdraw: withdrawAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindEligibilityStore(snapshotStoreFor(db, ELIGIBILITY_MACHINE_ID));
    ctx.logger.info(
      "eligibility: machine + 5 actions + snapshot store online",
    );
  },
});

export default eligibilityPlugin;

export {
  DISABILITY_CATEGORIES,
  eligibilityFlowMachine,
  currentStateOf,
  type DisabilityCategory,
  type EligibilityContext,
  type EligibilityEvent,
} from "./eligibilityFlow.js";
