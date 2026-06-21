/**
 * @keystone/plugin-files-backend — the document ARTIFACT layer (P7a):
 *   POST /api/files/upload                multipart upload into the matter's
 *                                         document history (allowlisted types,
 *                                         size-capped, content-addressed);
 *   GET  /api/files/:documentId/download  the bytes, gated by document.read on
 *                                         the carrying document (attachment
 *                                         disposition for uploads — user bytes
 *                                         never execute; inline only for OUR
 *                                         rendered executed artifacts);
 *   GET  /api/files/:documentId/print     the print-faithful instrument for any
 *                                         MODELED document (browser print = the
 *                                         "Create PDF" path), same read gate.
 * Registers the "file" P6 document model and a timeline channel so every
 * upload/executed artifact lands on the matter rail in plain language.
 */
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { randomUUID } from "node:crypto";
import { coreServices, createBackendModule, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { AccessControlService, AuditorService, Principal } from "@keystone/backend-plugin-api";
import { documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import {
  ALLOWED_UPLOAD_MIME,
  FILE_DOC_TYPE,
  FILES_PLUGIN_ID,
  FILES_TOPIC,
  FileProfile,
  filesUploadPolicy,
  MAX_UPLOAD_BYTES,
} from "@keystone/plugin-files-common";
import { fileStoreServiceRef, type FileStore } from "./store.js";
import { renderDocumentHtml } from "./render.js";

export { createFileStore, ensureBlobTables, fileStoreServiceRef, fileStoreServiceFactory, type FileStore } from "./store.js";
export { renderDocumentHtml, type RenderInput } from "./render.js";

/** The audit channel files events ride (registered as a timeline channel below). */
export const FILES_CHANNEL = "files";

interface HttpDeps {
  readonly documents: DocumentService;
  readonly directory: DirectoryService;
  readonly matters: MatterService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly store: FileStore;
  readonly principalFrom: (headers: { get(name: string): string | null | undefined }) => Principal | undefined;
  readonly onChanged: () => void;
}

const err = (code: string, message: string) => ({ error: { code, message } });

export function createFilesHttpApp(deps: HttpDeps): Hono {
  const app = new Hono();

  /** document.read on the carrying document — the ONE artifact gate. */
  const canReadDoc = (principal: Principal, doc: { matterId: string; state: string; authorPartyId: string }): boolean =>
    deps.accessControl.canPerform(
      documentReadPolicy,
      { matterId: doc.matterId, state: doc.state, authorPartyId: doc.authorPartyId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    ).allowed;

  // Bound the ingress BEFORE the body is materialized — parseBody() buffers the
  // whole multipart into memory, so a post-hoc size check is too late (an
  // authenticated parent could OOM the backend). bodyLimit aborts mid-stream
  // when Content-Length lies or is chunked; the Content-Length pre-check is the
  // cheap fast-path. The post-parse file.size check below stays as a floor.
  app.use("/upload", bodyLimit({ maxSize: MAX_UPLOAD_BYTES + 64 * 1024, onError: (c) => c.json(err("too_large", `files are capped at ${String(MAX_UPLOAD_BYTES / (1024 * 1024))} MB`), 413) }));

  app.post("/upload", async (c) => {
    const principal = deps.principalFrom(c.req.raw.headers);
    if (principal === undefined) return c.json(err("unauthorized", "sign in to upload"), 401);
    const declaredLen = Number(c.req.header("content-length") ?? 0);
    if (declaredLen > MAX_UPLOAD_BYTES + 64 * 1024) {
      return c.json(err("too_large", `files are capped at ${String(MAX_UPLOAD_BYTES / (1024 * 1024))} MB`), 413);
    }
    const form = await c.req.parseBody();
    const matterId = typeof form["matterId"] === "string" ? form["matterId"] : "";
    const note = typeof form["note"] === "string" ? form["note"].slice(0, 500) : undefined;
    const file = form["file"];
    if (matterId === "" || !(file instanceof File)) {
      return c.json(err("bad_request", "multipart fields required: file, matterId"), 400);
    }
    // Existence is checked AFTER the access decision everywhere below — but the
    // upload policy needs the matter edge, which encodes membership anyway, so
    // an outsider learns nothing a denial wouldn't already tell them.
    const decision = deps.accessControl.canPerform(
      filesUploadPolicy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed || deps.matters.getMatter(matterId) === undefined) {
      return c.json(err("forbidden", "you are not a member of this matter"), 403);
    }
    if (!ALLOWED_UPLOAD_MIME.has(file.type)) {
      return c.json(err("unsupported_type", "accepted: PDF, Word, PNG, JPEG, TIFF"), 415);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return c.json(err("too_large", `files are capped at ${String(MAX_UPLOAD_BYTES / (1024 * 1024))} MB`), 413);
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const stored = deps.store.put(bytes);
    const fileName = (file.name === "" ? "document" : file.name).slice(0, 255);
    const id = `file-${randomUUID()}`;
    const profile: FileProfile = {
      sha256: stored.sha256,
      fileName,
      mimeType: file.type,
      sizeBytes: stored.sizeBytes,
      source: "upload",
      ...(note !== undefined && note !== "" ? { note } : {}),
    };
    deps.documents.createDocument({
      id,
      matterId,
      type: FILE_DOC_TYPE,
      title: fileName,
      state: "sent", // a shared record — visible to the family like any document of record
      source: "upload",
      authorPartyId: principal.id,
      profile: profile as unknown as Readonly<Record<string, unknown>>,
      previewLine: note ?? "",
    });
    deps.auditor.emit({
      channel: FILES_CHANNEL,
      action: "uploaded",
      principalId: principal.id,
      targetId: matterId,
      payload: {
        documentId: id,
        timeline: { title: "A document was added to the record", detail: fileName, visibility: "family" },
      },
    });
    deps.onChanged();
    return c.json({ documentId: id, sha256: stored.sha256, sizeBytes: stored.sizeBytes }, 201);
  });

  app.get("/:documentId/download", (c) => {
    const principal = deps.principalFrom(c.req.raw.headers);
    if (principal === undefined) return c.json(err("unauthorized", "sign in to download"), 401);
    const doc = deps.documents.getDocument(c.req.param("documentId"));
    // Unknown and unreadable are the SAME 404 — never confirm a record exists.
    if (doc === undefined || doc.type !== FILE_DOC_TYPE || !canReadDoc(principal, doc)) {
      return c.json(err("not_found", "file not found"), 404);
    }
    const parsed = FileProfile.safeParse(doc.profile);
    if (!parsed.success) return c.json(err("not_found", "file not found"), 404);
    const blob = deps.store.get(parsed.data.sha256);
    if (blob === undefined) return c.json(err("not_found", "file not found"), 404);
    // OUR rendered executed artifacts open inline (they ARE the instrument);
    // user uploads always download as attachments — uploaded bytes never
    // execute in our origin, whatever their claimed type.
    const inline = parsed.data.source === "executed_render" && parsed.data.mimeType === "text/html";
    c.header("Content-Type", inline ? "text/html; charset=utf-8" : parsed.data.mimeType);
    c.header("X-Content-Type-Options", "nosniff");
    // Our rendered instruments open inline in a family session — lock them to
    // inert (no scripts, no network): a future esc() miss is contained, not XSS.
    if (inline) c.header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    c.header(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${parsed.data.fileName.replace(/[^\w.\- ]/g, "_")}"`,
    );
    // Hono's body wants a plain ArrayBuffer — slice out the Buffer's exact view.
    const bytes = blob.data;
    return c.body(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  });

  app.get("/:documentId/print", (c) => {
    const principal = deps.principalFrom(c.req.raw.headers);
    if (principal === undefined) return c.json(err("unauthorized", "sign in to print"), 401);
    const doc = deps.documents.getDocument(c.req.param("documentId"));
    if (doc === undefined || !canReadDoc(principal, doc)) return c.json(err("not_found", "document not found"), 404);
    const model = deps.documents.getModel(doc.type);
    if (model === undefined) return c.json(err("not_printable", "this document type has no print model"), 422);
    const html = renderDocumentHtml({
      doc,
      model,
      matterTitle: deps.matters.getMatter(doc.matterId)?.title ?? doc.matterId,
      signatures: deps.documents.listSignaturesForDocument(doc.id),
    });
    c.header("Content-Type", "text/html; charset=utf-8");
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    return c.body(html);
  });

  return app;
}

export const filesBackendPlugin = createBackendPlugin({
  pluginId: FILES_PLUGIN_ID,
  register(reg) {
    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        auth: coreServices.auth,
        events: coreServices.events,
        logger: coreServices.logger,
        documents: documentServiceRef,
        directory: directoryServiceRef,
        matters: matterServiceRef,
        store: fileStoreServiceRef,
      },
      init({ http, accessControl, auditor, auth, events, logger, documents, directory, matters, store }) {
        // P6 model: file metadata is schema'd like every other document body.
        documents.registerModel({
          id: FILE_DOC_TYPE,
          label: "File",
          classification: "A_legal",
          profileSchema: FileProfile,
        });
        http.use(
          createFilesHttpApp({
            documents,
            directory,
            matters,
            accessControl,
            auditor,
            store,
            principalFrom: (headers) => auth.principalFromHeaders(headers),
            onChanged: () => events.publish(FILES_TOPIC),
          }),
        );
        logger.info("files backend ready (upload/download/print)");
      },
    });
  },
});

/** Registers the files audit channel on the matter rail (messages' seam). */
export const filesTimelineModule = createBackendModule({
  pluginId: "messages",
  moduleId: "files-timeline",
  register(reg) {
    reg.registerInit({
      deps: { timeline: timelineChannelsExtensionPoint },
      init({ timeline }) {
        timeline.addChannel(FILES_CHANNEL);
      },
    });
  },
});

export default filesBackendPlugin;
