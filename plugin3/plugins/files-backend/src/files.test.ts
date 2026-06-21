/**
 * The artifact layer over a REAL boot — upload (multipart), download, print,
 * each through the FERPA gates exactly as the app calls them:
 *   - a guardian uploads outside paperwork; it lands as a document of record
 *     and a family-visible timeline event;
 *   - a non-member can't upload; wrong types and oversize bodies are refused;
 *   - download gates on document.read (unknown ≡ unreadable ≡ 404), serves
 *     attachment + nosniff (uploaded bytes never execute in our origin);
 *   - print renders the §-labeled instrument for MODELED types only, gates a
 *     family viewer off a DRAFT (POST_SHARE holds), and escapes body text.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { matterServiceFactory, matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import {
  messagesCoreBackendPlugin,
  timelineReadServiceFactory,
  type MessagesRouter,
} from "@keystone/plugin-messages-core-backend";
import { IEP_SECTION_LABELS, IepProfile } from "@keystone/plugin-iep-common";
import { filesBackendPlugin, filesTimelineModule, fileStoreServiceFactory } from "./index.js";

const M = "m-1";
const casey = { id: "casey", kind: "case_manager" };
const pat = { id: "pat", kind: "family" };
const stranger = { id: "rae", kind: "family" };

const persona = (p: object): Record<string, string> => ({ "x-keystone-persona": JSON.stringify(p) });

describe("files — upload / download / print over a real boot", () => {
  let t: TestBackend;
  let documents: DocumentService;
  let uploadedId: string;

  const upload = async (
    who: object,
    parts: { matterId?: string; name?: string; type?: string; bytes?: BlobPart; note?: string },
  ): Promise<Response> => {
    const form = new FormData();
    if (parts.matterId !== undefined) form.set("matterId", parts.matterId);
    form.set("file", new File([parts.bytes ?? "%PDF-1.4 fake"], parts.name ?? "eval.pdf", { type: parts.type ?? "application/pdf" }));
    if (parts.note !== undefined) form.set("note", parts.note);
    return Promise.resolve(
      t.backend.app.fetch(new Request("http://localhost/api/files/upload", { method: "POST", headers: persona(who), body: form })),
    );
  };

  const get = (who: object, path: string): Promise<Response> =>
    Promise.resolve(t.backend.app.fetch(new Request(`http://localhost/api/files${path}`, { headers: persona(who) })));

  beforeAll(async () => {
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    let matters: MatterService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed",
      register(reg) {
        reg.registerInit({
          deps: { directory: directoryServiceRef, documents: documentServiceRef, matters: matterServiceRef },
          init: ({ directory, documents: d, matters: m }) => {
            dir = directory;
            docs = d;
            matters = m;
          },
        });
      },
    });
    t = await bootTestBackend({
      features: [
        workflowServiceFactory,
        documentServiceFactory,
        directoryServiceFactory,
        matterServiceFactory,
        fileStoreServiceFactory,
        timelineReadServiceFactory,
        messagesCoreBackendPlugin,
        filesTimelineModule,
        filesBackendPlugin,
        seed,
      ],
    });
    documents = docs!;
    matters!.createMatter({ id: M, type: "iep", title: "Quinn Rivera" });
    dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
    dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
    // An IEP with the iep model registered locally (print needs a model; the
    // files plugin registers only "file" — register iep's here like its plugin would).
    documents.registerModel({
      id: "iep",
      label: "Individualized Education Program",
      classification: "A_legal",
      profileSchema: IepProfile,
      bodyKey: "body",
      sectionLabels: IEP_SECTION_LABELS,
    });
    documents.createDocument({
      id: "iep-1",
      matterId: M,
      type: "iep",
      title: "Quinn — IEP 2026",
      state: "draft",
      source: "composer",
      authorPartyId: "casey",
      profile: { body: { goals: 'Reading <script>alert("x")</script> & writing' } },
      previewLine: "",
    });
  });

  afterAll(async () => {
    await t.stop();
  });

  it("a GUARDIAN uploads outside paperwork → a document of record + a family-visible timeline event", async () => {
    const res = await upload(pat, { matterId: M, note: "Private OT evaluation, May 2026" });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { documentId: string; sha256: string };
    uploadedId = body.documentId;
    expect(body.sha256).toMatch(/^[0-9a-f]{64}$/);
    const doc = documents.getDocument(uploadedId);
    expect(doc).toMatchObject({ type: "file", state: "sent", authorPartyId: "pat", matterId: M });
    // The rail shows it to the family (the P1 spine, matter-targeted).
    const events = await t.client<MessagesRouter>("messages", pat).getMatterEvents.query({ matterId: M });
    expect(events.map((e) => e.title)).toContain("A document was added to the record");
  });

  it("upload is REFUSED for non-members, wrong types, and oversize bodies", async () => {
    expect((await upload(stranger, { matterId: M })).status).toBe(403);
    expect((await upload(pat, { matterId: M, name: "x.svg", type: "image/svg+xml" })).status).toBe(415);
    expect((await upload(pat, { matterId: M, name: "x.html", type: "text/html" })).status).toBe(415);
    const huge = new Uint8Array(21 * 1024 * 1024);
    expect((await upload(pat, { matterId: M, bytes: huge })).status).toBe(413);
    expect((await upload(pat, {})).status).toBe(400);
    const r = await t.backend.app.fetch(new Request("http://localhost/api/files/upload", { method: "POST", body: new FormData() }));
    expect(r.status).toBe(401); // no principal
  });

  it("download: members get attachment+nosniff bytes; outsiders get the SAME 404 as a missing id", async () => {
    const ok = await get(pat, `/${uploadedId}/download`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-disposition")).toContain("attachment");
    expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await ok.text()).toContain("%PDF-1.4");
    const denied = await get(stranger, `/${uploadedId}/download`);
    const missing = await get(stranger, "/file-nope/download");
    expect(denied.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await denied.json()).toEqual(await missing.json());
  });

  it("print renders the labeled instrument for staff — and ESCAPES body text", async () => {
    const res = await get(casey, "/iep-1/print");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("This year&#39;s goals"); // the §300.320(a)(2) label, escaped apostrophe
    expect(html).toContain("&lt;script&gt;"); // body text is text, never markup
    expect(html).not.toContain("<script>alert");
  });

  it("print gates the FAMILY off a DRAFT (POST_SHARE holds on the artifact path too) + sends a locked-down CSP", async () => {
    expect((await get(pat, "/iep-1/print")).status).toBe(404);
    documents.updateDocumentState("iep-1", "active");
    const res = await get(pat, "/iep-1/print");
    expect(res.status).toBe(200);
    // The rendered instrument is inert — no scripts, no network (defense in depth behind esc()).
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("print refuses unmodeled types (422 — no model, no instrument)", async () => {
    documents.createDocument({
      id: "scratch-1",
      matterId: M,
      type: "scratchpad",
      title: "X",
      state: "sent",
      source: "school",
      authorPartyId: "casey",
      profile: {},
      previewLine: "",
    });
    expect((await get(casey, "/scratch-1/print")).status).toBe(422);
  });
});
