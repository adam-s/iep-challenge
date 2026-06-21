/**
 * @keystone/plugin-iep-backend — the IEP document + signing backend plugin. The
 * second half of the old iep↔iep-meeting cycle, resolved acyclically: iep depends
 * on iep-meeting (imports completeArdSignatures), iep-meeting never imports iep.
 * Mounts the router at /api/iep/trpc; publishes on IEP_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { FILES_CHANNEL, fileStoreServiceRef, renderDocumentHtml } from "@keystone/plugin-files-backend";
import { FILE_DOC_TYPE, type FileProfile } from "@keystone/plugin-files-common";
import { IEP_DOC_TYPE, IEP_PLUGIN_ID, IEP_SECTION_LABELS, IEP_TOPIC, IepProfile } from "@keystone/plugin-iep-common";
import { WORKFLOW_TOPIC } from "@keystone/plugin-workflow-common";
import { createIepRouter } from "./router.js";

export type { IepRouter } from "./router.js";

export const iepBackendPlugin = createBackendPlugin({
  pluginId: IEP_PLUGIN_ID,
  register(reg) {
    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        database: coreServices.database,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        deadlines: coreServices.deadlines,
        auth: coreServices.auth,
        events: coreServices.events,
        logger: coreServices.logger,
        documents: documentServiceRef,
        workflows: workflowServiceRef,
        directory: directoryServiceRef,
        matters: matterServiceRef,
        fileStore: fileStoreServiceRef,
      },
      async init({ http, database, accessControl, auditor, deadlines, auth, events, logger, documents, workflows, directory, matters, fileStore }) {
        const db = await (database as DatabaseService).getClient();
        // P6: the IEP body is schema'd — every write of type "iep" (profile or
        // version snapshot) validates against the §300.320(a) model from here on.
        documents.registerModel({
          id: IEP_DOC_TYPE,
          label: "Individualized Education Program",
          classification: "A_legal",
          profileSchema: IepProfile,
          bodyKey: "body",
          sectionLabels: IEP_SECTION_LABELS,
        });
        /**
         * P7a finalize-on-execution: freeze the instrument the team signed —
         * the HEAD version's body rendered print-faithfully with the signature
         * roster — as a content-addressed artifact in the matter's history.
         * Idempotent per (document, version): a racing last-signer re-renders
         * to the same record and is skipped.
         */
        const finalizeArtifact = (iepId: string, principalId: string, outcome: string): void => {
          const doc = documents.getDocument(iepId);
          const model = documents.getModel(IEP_DOC_TYPE);
          if (doc === undefined || model === undefined) return;
          const versions = documents.listVersionsForDocument(iepId);
          const head = versions[versions.length - 1];
          const headProfile = (head?.snapshot as Record<string, unknown> | undefined)?.["profile"];
          // Deterministic id per (document, version): the PK collision is the
          // idempotency guard — two racing last-signers (a two-guardian matter)
          // or a client retry both compute this id, and the second insert throws
          // (swallowed by the best-effort catch at the call site). A read-then-
          // write `.some()` check is NOT atomic and would double-create.
          const artifactId = `file-exec-${iepId}-v${String(head?.versionN ?? 1)}`;
          if (documents.getDocument(artifactId) !== undefined) return;
          const declined = outcome === "disagree";
          const html = renderDocumentHtml({
            doc,
            model,
            matterTitle: matters.getMatter(doc.matterId)?.title ?? doc.matterId,
            signatures: documents.listSignaturesForDocument(iepId),
            ...(typeof headProfile === "object" && headProfile !== null
              ? { profileOverride: headProfile as Readonly<Record<string, unknown>> }
              : {}),
            executionNote: declined
              ? `Record of the family's response, frozen ${new Date().toISOString().slice(0, 10)} (version ${String(head?.versionN ?? 1)}).`
              : `Executed ${new Date().toISOString().slice(0, 10)} — version ${String(head?.versionN ?? 1)}. This artifact is frozen; changes require an amendment.`,
          });
          const stored = fileStore.put(Buffer.from(html, "utf8"));
          const profile: FileProfile = {
            sha256: stored.sha256,
            fileName: `${doc.title} — signed.html`,
            mimeType: "text/html",
            sizeBytes: stored.sizeBytes,
            source: "executed_render",
            sourceDocumentId: iepId,
            ...(head !== undefined ? { sourceVersionN: head.versionN } : {}),
          };
          documents.createDocument({
            id: artifactId,
            matterId: doc.matterId,
            type: FILE_DOC_TYPE,
            title: declined ? `Response record — ${doc.title}` : `Signed — ${doc.title}`,
            state: "sent",
            source: "system",
            authorPartyId: principalId,
            profile: profile as unknown as Readonly<Record<string, unknown>>,
            previewLine: "The instrument as signed, frozen at execution",
          });
          auditor.emit({
            channel: FILES_CHANNEL,
            action: "executed_artifact",
            principalId,
            targetId: doc.matterId,
            payload: {
              documentId: artifactId,
              timeline: declined
                ? { title: "The response record is available to download", visibility: "family" as const }
                : { title: "The signed IEP is available to download", visibility: "family" as const },
            },
          });
        };

        const r = createIepRouter({
          db,
          documents,
          workflows,
          directory,
          accessControl,
          auditor,
          deadlines,
          finalizeArtifact,
          onChanged: () => {
            events.publish(IEP_TOPIC);
            events.publish(WORKFLOW_TOPIC); // signing advances the ARD — matter-wide views refetch
          },
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${IEP_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("iep backend ready");
      },
    });
  },
});

export default iepBackendPlugin;
