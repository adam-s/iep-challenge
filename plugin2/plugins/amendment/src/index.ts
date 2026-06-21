import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { AMENDMENT_MACHINE_ID, amendmentFlowMachine } from "./amendmentFlow.js";
import {
  bindAmendmentStore,
  consentAction,
  fileAmendmentAction,
  respondAction,
  routeToMeetingAction,
  withdrawAction,
} from "./actions.js";

const amendmentPlugin = definePlugin({
  id: "amendment",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { amendmentFlow: amendmentFlowMachine },
    accessControl: {
      policies: [
        {
          id: "amendment.file",
          floor: true,
          // §300.324(b)(1)(ii) parents have an explicit right; (a)(4)
          // amendments by agreement can originate from either side.
          // BOTH a role check AND matter access — Pat can file an
          // amendment for her kid, not a stranger's.
          requires: {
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
          },
        },
        {
          id: "amendment.respond",
          floor: true,
          requires: {
            all: [
              {
                any: [
                  { role: "case_manager" },
                  { role: "administrator" },
                ],
              },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "amendment.consent",
          floor: true,
          requires: {
            all: [
              {
                any: [
                  { role: "case_manager" },
                  { role: "administrator" },
                ],
              },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "amendment.routeToMeeting",
          floor: true,
          requires: {
            all: [
              {
                any: [
                  { role: "case_manager" },
                  { role: "administrator" },
                ],
              },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "amendment.withdraw",
          floor: true,
          requires: {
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
          },
        },
      ],
    },
    auditEmitters: [],
    serverActions: {
      file: fileAmendmentAction,
      respond: respondAction,
      consent: consentAction,
      routeToMeeting: routeToMeetingAction,
      withdraw: withdrawAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindAmendmentStore(snapshotStoreFor(db, AMENDMENT_MACHINE_ID));
    ctx.logger.info("amendment: machine + 5 actions + snapshot store online");
  },
});

export default amendmentPlugin;

export {
  amendmentFlowMachine,
  currentStateOf,
  type AmendmentContext,
  type AmendmentEvent,
  type Initiator,
} from "./amendmentFlow.js";
