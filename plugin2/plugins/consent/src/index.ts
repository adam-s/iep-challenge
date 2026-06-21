import { definePlugin } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { CONSENT_MACHINE_ID, consentFlowMachine } from "./consentFlow.js";
import {
  bindConsentStore,
  grantAction,
  refuseAction,
  requestConsentAction,
  revokeAction,
} from "./actions.js";

const consentPlugin = definePlugin({
  id: "consent",
  version: "0.0.0",
  consumes: [workflowApiRef],
  contributes: {
    stateMachines: { consentFlow: consentFlowMachine },
    accessControl: {
      policies: [
        {
          id: "consent.request",
          floor: true,
          // §300.300 — LEA initiates a consent request.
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
          id: "consent.grant",
          floor: true,
          // §300.300(a)(1)(i) — parent consents; adult students consent
          // for themselves once age of majority transfers.
          requires: {
            all: [
              { any: [{ role: "family" }, { role: "student" }] },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "consent.refuse",
          floor: true,
          requires: {
            all: [
              { any: [{ role: "family" }, { role: "student" }] },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "consent.revoke",
          floor: true,
          // §300.300(b)(4) revoke in writing at any time.
          requires: {
            all: [
              { any: [{ role: "family" }, { role: "student" }] },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
      ],
    },
    auditEmitters: [],
    serverActions: {
      request: requestConsentAction,
      grant: grantAction,
      refuse: refuseAction,
      revoke: revokeAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    bindConsentStore(snapshotStoreFor(db, CONSENT_MACHINE_ID));
    ctx.logger.info("consent: machine + 4 actions + snapshot store online");
  },
});

export default consentPlugin;

export {
  consentFlowMachine,
  currentStateOf,
  type ConsentContext,
  type ConsentEvent,
  type ConsentPurpose,
} from "./consentFlow.js";
