import { definePlugin } from "@plugin/core";
import {
  DocumentApi,
  documentApiRef,
  documentSchemaTables,
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
} from "@plugin/document";
import { applySqliteSchema } from "@plugin/runtime";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

const documentPlugin = definePlugin({
  id: "document",
  version: "0.0.0",
  contributes: {
    apiRefs: [documentApiRef],
    extensionPoints: [documentTypeExtensionPoint, documentRendererExtensionPoint],

    

    

    

    

    
    accessControl: {
      policies: [
        // Read gate for any document. Per §300.503 / FERPA / iter #9
        // + iter #21 of the snapshot loop: family + student personas
        // CANNOT see pre-share states (the document's draft / drafted
        // state). Staff with a team-edge to the matter read
        // everything; admin / auditor bypass; the author always reads
        // their own document.
        {
          id: "document.read",
          scope: "read",
          floor: true,
          requires: {
            any: [
              {
                equals: {
                  left: "$persona.id",
                  right: "$target.authorPartyId",
                },
              },
              { role: "administrator" },
              { role: "auditor" },
              // Staff with a team edge to the matter.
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
              // Family / student see only POST-SHARE states. Pre-
              // share states (draft / drafted) are excluded so a
              // parent doesn't see a PWN before it's been sent or an
              // IEP before it's been finalized.
              {
                all: [
                  { any: [{ role: "family" }, { role: "student" }] },
                  {
                    any: [
                      {
                        edge: {
                          predicate: "directory.GUARDIAN_OF",
                          subject: "$persona.id",
                          object: "$target.matterId",
                        },
                      },
                      {
                        edge: {
                          predicate: "directory.IS_STUDENT",
                          subject: "$persona.id",
                          object: "$target.matterId",
                        },
                      },
                    ],
                  },
                  // FERPA pre-share gate — ALLOWLIST (default-deny), not a
                  // denylist. Family/student see a document only once it
                  // has been shared with / delivered to them; every
                  // internal, pre-share, or in-progress state
                  // (draft/drafted, proposed, notice_pending, in_review,
                  // under_review, reed_in_progress, triggered, pending,
                  // the in-meeting states, eval outcomes, …) is hidden by
                  // omission. A new state is hidden until explicitly added
                  // here — fails SAFE. (Was a 2-literal denylist that
                  // leaked every other pre-share state; callers MUST pass
                  // $target.state, which an absent value now denies.)
                  {
                    any: [
                      { equals: { left: "$target.state", right: "finalized" } },
                      { equals: { left: "$target.state", right: "active" } },
                      { equals: { left: "$target.state", right: "sent" } },
                      { equals: { left: "$target.state", right: "acknowledged" } },
                      { equals: { left: "$target.state", right: "objected" } },
                      { equals: { left: "$target.state", right: "voided" } },
                      { equals: { left: "$target.state", right: "requested" } },
                      { equals: { left: "$target.state", right: "granted" } },
                      { equals: { left: "$target.state", right: "refused" } },
                      { equals: { left: "$target.state", right: "revoked" } },
                    ],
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
    applySqliteSchema(db, documentSchemaTables);
    const api = new DocumentApi(db);

    
    api.setTypeDefinitionResolver(() =>
      ctx.extensionPoints.consume(documentTypeExtensionPoint),
    );
    api.setRendererResolver(() =>
      ctx.extensionPoints.consume(documentRendererExtensionPoint),
    );
    ctx.api.register(documentApiRef, api);
    ctx.logger.info("document: substrate online (schema applied, api bound)");
  },
});

export default documentPlugin;
