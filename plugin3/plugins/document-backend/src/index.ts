/**
 * @keystone/plugin-document-backend — the document primitive as a backend
 * service. Owns doc_documents + doc_versions; exposes DocumentService via a
 * plugin-scoped serviceRef doc-type plugins (pwn next) inject. The low-/no-UI
 * half; the doc-type registry blueprint + editors are UI-last.
 *
 * Wiring: `apps/backend` does `backend.add(documentServiceFactory)` once.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import type { DocumentModel } from "@keystone/plugin-document-common";
import { createDocumentService, ensureDocumentTables, type DocumentService } from "./service.js";

export type { DocumentService } from "./service.js";
export { createDocumentService, ensureDocumentTables } from "./service.js";
export { documents, documentVersions, documentSchemaTables } from "./schema.js";

/** The seam doc-type plugins inject to create/version/read documents. */
export const documentServiceRef = createServiceRef<DocumentService>({ id: "plugin.document.service" });

export const documentServiceFactory = createServiceFactory({
  service: documentServiceRef,
  deps: { database: coreServices.database },
  // ONE model registry across all plugin-scoped instances: the doc-type plugin
  // that registers a model (iep, pwn, …) and every other plugin that writes
  // that type must validate identically — a per-instance map would silently
  // skip validation everywhere except the registrant's own instance.
  // Ownership is by convention, not identity: a plugin COULD register a type it
  // doesn't own first, which makes the real owner's registration THROW AT BOOT
  // (one-owner-per-type). That loud boot failure is the deliberate containment
  // for a trusted first-party plugin set — never a silent schema swap.
  createRootContext: () => ({ models: new Map<string, DocumentModel>() }),
  async factory({ database }, ctx: { models: Map<string, DocumentModel> }) {
    const db = await (database as DatabaseService).getClient();
    ensureDocumentTables(db);
    return createDocumentService(db, ctx.models);
  },
});

export default documentServiceFactory;
