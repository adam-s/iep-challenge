import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import {
  MANIFESTATION_MACHINE_ID,
  manifestationFlowMachine,
} from "./manifestationFlow.js";
import {
  bindManifestationStore,
  conveneAction,
  determineIsManifestationAction,
  determineNotManifestationAction,
  scheduleMeetingAction,
  triggerAction,
  withdrawAction,
} from "./actions.js";

const caseManagerOrAdmin = {
  all: [
    { any: [{ role: "case_manager" }, { role: "administrator" }] },
    MATTER_ACCESS_POLICY,
  ],
} as const;

// §300.530(e) — the team makes the determination. Closed to qualified
// staff at the floor; family participation is captured via convene
// attendance, not by letting the family fire the determine action.
const qualifiedTeam = {
  all: [
    {
      any: [
        { role: "case_manager" },
        { role: "administrator" },
        { role: "evaluator" },
        { role: "special_ed_teacher" },
      ],
    },
    MATTER_ACCESS_POLICY,
  ],
} as const;

const manifestationPlugin = definePlugin({
  id: "manifestation",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { manifestationFlow: manifestationFlowMachine },
    accessControl: {
      policies: [
        {
          id: "manifestation.trigger",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "manifestation.scheduleMeeting",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "manifestation.convene",
          floor: true,
          requires: caseManagerOrAdmin,
        },
        {
          id: "manifestation.determineIsManifestation",
          floor: true,
          requires: qualifiedTeam,
        },
        {
          id: "manifestation.determineNotManifestation",
          floor: true,
          requires: qualifiedTeam,
        },
        {
          id: "manifestation.withdraw",
          floor: true,
          requires: caseManagerOrAdmin,
        },
      ],
    },
    auditEmitters: [],
    serverActions: {
      trigger: triggerAction,
      scheduleMeeting: scheduleMeetingAction,
      convene: conveneAction,
      determineIsManifestation: determineIsManifestationAction,
      determineNotManifestation: determineNotManifestationAction,
      withdraw: withdrawAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindManifestationStore(
      snapshotStoreFor(db, MANIFESTATION_MACHINE_ID),
    );
    ctx.logger.info(
      "manifestation: machine + 6 actions + snapshot store online",
    );
  },
});

export default manifestationPlugin;

export {
  DISCIPLINE_KINDS,
  manifestationFlowMachine,
  currentStateOf,
  type DisciplineKind,
  type ManifestationContext,
  type ManifestationEvent,
} from "./manifestationFlow.js";
