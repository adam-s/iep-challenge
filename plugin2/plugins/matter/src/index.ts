import { definePlugin } from "@plugin/core";
import {
  MatterApi,
  matterApiRef,
  matterSchemaTables,
} from "@plugin/matter";
import { applySqliteSchema } from "@plugin/runtime";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

const matterPlugin = definePlugin({
  id: "matter",
  version: "0.0.0",
  contributes: {
    apiRefs: [matterApiRef],
    accessControl: {
      policies: [
        // Read gate for any matter. The matter list, matter shell,
        // deadlines, workflows, inbox use this via filterReadable /
        // canRead to scope a persona's view to their actual
        // caseload — replaces the ad-hoc accessibleMatterIdsFor +
        // BYPASS_KINDS pattern.
        {
          id: "matter.read",
          scope: "read",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              { role: "auditor" },
              {
                all: [
                  {
                    any: [
                      { role: "case_manager" },
                      { role: "special_ed_teacher" },
                      { role: "gen_ed_teacher" },
                      { role: "evaluator" },
                      { role: "related_service_provider" },
                    ],
                  },
                  {
                    any: [
                      {
                        edge: {
                          predicate: "directory.CASE_MANAGES",
                          subject: "$persona.id",
                          object: "$target.matterId",
                        },
                      },
                      {
                        edge: {
                          predicate: "directory.TEACHES",
                          subject: "$persona.id",
                          object: "$target.matterId",
                        },
                      },
                      {
                        edge: {
                          predicate: "directory.EVALUATES",
                          subject: "$persona.id",
                          object: "$target.matterId",
                        },
                      },
                    ],
                  },
                ],
              },
              {
                all: [
                  { role: "family" },
                  {
                    edge: {
                      predicate: "directory.GUARDIAN_OF",
                      subject: "$persona.id",
                      object: "$target.matterId",
                    },
                  },
                ],
              },
              {
                all: [
                  { role: "student" },
                  {
                    edge: {
                      predicate: "directory.IS_STUDENT",
                      subject: "$persona.id",
                      object: "$target.matterId",
                    },
                  },
                ],
              },
            ],
          },
        },
      ],
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    applySqliteSchema(db, matterSchemaTables);
    const api = new MatterApi(db);
    ctx.api.register(matterApiRef, api);
    ctx.logger.info("matter: substrate online (schema applied, api bound)");
  },
});

export default matterPlugin;
