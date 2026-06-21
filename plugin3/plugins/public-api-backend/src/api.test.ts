/**
 * The public read API over a REAL boot — the cross-role FERPA harness the plan
 * names as P5's red-team focus. A token is bound to a directory person and the
 * surface is scoped by the normal rights policies, so the assertions here are
 * the FERPA story end to end:
 *   - issuance is admin-only; the secret is returned once and never listed;
 *   - a family token sees ONLY its matter (an unreadable matter and a
 *     nonexistent one are byte-identical 404s — existence is never confirmed);
 *   - the timeline is the SHARED projection: the family token gets family
 *     events only, and EXACTLY what the SPA's getMatterEvents returns for the
 *     same person (parity asserted against the tRPC surface);
 *   - documents are status-level and policy-filtered: a family token never
 *     sees a draft, NOBODY sees message-type documents here, and the DTO
 *     carries no content/blob fields;
 *   - revocation and person-deactivation kill a token immediately.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import {
  coreServices,
  createBackendModule,
  createBackendPlugin,
  type AuditorService,
  type DrizzleClient,
} from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { matterServiceFactory, matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import {
  messagesCoreBackendPlugin,
  timelineChannelsExtensionPoint,
  timelineReadServiceFactory,
  type MessagesRouter,
} from "@keystone/plugin-messages-core-backend";
import { publicApiBackendPlugin, publicApiTokens, type PublicApiRouter } from "./index.js";

const M1 = "m-1";
const M2 = "m-2";
const avery = { id: "avery", kind: "administrator" };
const caseyPersona = { id: "casey", kind: "case_manager" };
const patPersona = { id: "pat", kind: "family" };

/** A flow plugin's channel contribution, minimized (module → extension point). */
const testChannelModule = createBackendModule({
  pluginId: "messages",
  moduleId: "test-timeline-channel",
  register(reg) {
    reg.registerInit({
      deps: { timeline: timelineChannelsExtensionPoint },
      init({ timeline }) {
        timeline.addChannel("testflow");
      },
    });
  },
});

describe("public read api — cross-role FERPA harness over a real boot", () => {
  let t: TestBackend;
  let directory: DirectoryService;
  let db: DrizzleClient;
  let patToken: string;
  let caseyToken: string;
  let patTokenId: string;

  const get = async (path: string, token?: string): Promise<{ status: number; body: any }> => {
    const res = await t.backend.app.fetch(
      new Request(`http://localhost/api/public${path}`, {
        headers: token !== undefined ? { authorization: `Bearer ${token}` } : {},
      }),
    );
    return { status: res.status, body: await res.json().catch(() => undefined) };
  };

  beforeAll(async () => {
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    let matters: MatterService | undefined;
    let auditor: AuditorService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed",
      register(reg) {
        reg.registerInit({
          deps: {
            directory: directoryServiceRef,
            documents: documentServiceRef,
            matters: matterServiceRef,
            auditor: coreServices.auditor,
            database: coreServices.database,
          },
          init: async ({ directory: d, documents: dc, matters: m, auditor: a, database }) => {
            dir = d;
            docs = dc;
            matters = m;
            auditor = a;
            db = await database.getClient();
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
        timelineReadServiceFactory,
        messagesCoreBackendPlugin,
        testChannelModule,
        publicApiBackendPlugin,
        seed,
      ],
    });
    directory = dir!;

    // People (tokens act as directory people; kind resolves live).
    directory.createPerson({ id: "pat", displayName: "Pat Nguyen", kind: "family" });
    directory.createPerson({ id: "casey", displayName: "Casey Lee", kind: "case_manager" });
    directory.createPerson({ id: "avery", displayName: "Avery Reed", kind: "administrator" });
    // Matters + membership: pat guards M1 only; casey case-manages both.
    matters!.createMatter({ id: M1, type: "iep", title: "Quinn Rivera" });
    matters!.createMatter({ id: M2, type: "iep", title: "Sam Park" });
    directory.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M1 });
    directory.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M1 });
    directory.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M2 });

    // Documents on M1: an ACTIVE iep (shared), a DRAFT iep (pre-share), a message.
    docs!.createDocument({ id: "d-active", matterId: M1, type: "iep", title: "IEP 2026", state: "active", source: "composer", authorPartyId: "casey", profile: { goals: "CONTENT" }, previewLine: "CONTENT" });
    docs!.createDocument({ id: "d-draft", matterId: M1, type: "iep", title: "IEP 2027 (draft)", state: "draft", source: "composer", authorPartyId: "casey", profile: {}, previewLine: "" });
    docs!.createDocument({ id: "d-msg", matterId: M1, type: "message", title: "Private note to one parent", state: "sent", source: "school", authorPartyId: "casey", profile: { body: "PRIVATE" }, previewLine: "PRIVATE" });
    // A signed parent slot + an open staff slot on the active IEP.
    docs!.addVersion({ documentId: "d-active", snapshot: { v: 1 }, createdByPartyId: "casey" });
    docs!.createSignatureRequirement({ documentId: "d-active", partyId: "pat", role: "parent" });
    docs!.createSignatureRequirement({ documentId: "d-active", partyId: "casey", role: "case_manager" });
    const signed = docs!.signDocument({ documentId: "d-active", partyId: "pat", role: "parent", posture: "agree" });
    expect(signed?.signedAt).toBeTruthy();

    // Timeline rows on the registered channel — family, staff-only, unenveloped.
    auditor!.emit({ channel: "testflow", action: "x", principalId: "casey", targetId: M1, payload: { timeline: { title: "Evaluation proposed", detail: "We asked for permission to evaluate", visibility: "family" } } });
    auditor!.emit({ channel: "testflow", action: "x", principalId: "casey", targetId: M1, payload: { timeline: { title: "Internal staffing note", visibility: "staff" } } });
    auditor!.emit({ channel: "testflow", action: "x", principalId: "casey", targetId: M1, payload: { secret: "no envelope" } });

    // Tokens: issued by the ADMIN persona over the internal tRPC surface.
    const admin = t.client<PublicApiRouter>("public", avery);
    const issuedPat = await admin.issueToken.mutate({ personId: "pat", label: "Family portal export" });
    const issuedCasey = await admin.issueToken.mutate({ personId: "casey", label: "District BI" });
    patToken = issuedPat.token;
    caseyToken = issuedCasey.token;
    patTokenId = issuedPat.view.id;
  });

  afterAll(async () => {
    await t.stop();
  });

  it("issuance is ADMIN-only; the secret is prefixed, returned once, and never listed", async () => {
    const family = t.client<PublicApiRouter>("public", patPersona);
    await expect(family.issueToken.mutate({ personId: "pat", label: "nope" })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    const staff = t.client<PublicApiRouter>("public", caseyPersona);
    await expect(staff.listTokens.query()).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

    expect(patToken.startsWith("wpk_")).toBe(true);
    const listed = await t.client<PublicApiRouter>("public", avery).listTokens.query();
    expect(listed).toHaveLength(2);
    for (const row of listed) {
      expect(JSON.stringify(row)).not.toContain(patToken);
      expect(JSON.stringify(row)).not.toContain(caseyToken);
    }
    // A token for a NONEXISTENT person is refused outright.
    await expect(
      t.client<PublicApiRouter>("public", avery).issueToken.mutate({ personId: "ghost", label: "x" }),
    ).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
  });

  it("NO district-wide static credentials: a token may not act as an administrator", async () => {
    await expect(
      t.client<PublicApiRouter>("public", avery).issueToken.mutate({ personId: "avery", label: "BI firehose" }),
    ).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
  });

  it("every token EXPIRES: a past expires_at reads as 401", async () => {
    const admin = t.client<PublicApiRouter>("public", avery);
    const issued = await admin.issueToken.mutate({ personId: "pat", label: "short-lived", expiresInDays: 1 });
    expect(issued.view.expiresAt > new Date().toISOString()).toBe(true);
    expect((await get("/v1/me", issued.token)).status).toBe(200);
    db.update(publicApiTokens)
      .set({ expiresAt: "2020-01-01T00:00:00.000Z" })
      .where(eq(publicApiTokens.id, issued.view.id))
      .run();
    expect((await get("/v1/me", issued.token)).status).toBe(401);
  });

  it("no token / a garbage token → a uniform 401 on every route", async () => {
    expect((await get("/v1/matters")).status).toBe(401);
    expect((await get("/v1/me", "wpk_garbage")).status).toBe(401);
    expect((await get("/v1", "not-even-prefixed")).status).toBe(401);
  });

  it("the auth middleware covers every VERB and path shape (no preflight/HEAD/encoding hole)", async () => {
    const req = (method: string, path: string) =>
      t.backend.app.fetch(new Request(`http://localhost/api/public${path}`, { method }));
    expect((await req("OPTIONS", "/v1/matters")).status).toBe(401);
    expect((await req("HEAD", `/v1/matters/${M1}`)).status).toBe(401);
    expect((await req("GET", "/v1/matters/")).status).toBe(401);
    expect((await req("GET", "/v1%2Fmatters")).status).toBe(401);
  });

  it("the token-admin tRPC fails CLOSED with no session principal (the production posture)", async () => {
    const res = await t.backend.app.fetch(
      new Request("http://localhost/api/public/trpc/listTokens", { method: "GET" }), // no persona header
    );
    expect(res.status).toBe(401);
  });

  it("/me resolves the token's person, kind live from the directory", async () => {
    const me = await get("/v1/me", patToken);
    expect(me.status).toBe(200);
    expect(me.body).toEqual({ id: "pat", kind: "family", displayName: "Pat Nguyen" });
  });

  it("matter scoping: the family token lists ONLY its matter; staff sees both", async () => {
    const pat = await get("/v1/matters", patToken);
    expect(pat.body.matters.map((m: { id: string }) => m.id)).toEqual([M1]);
    const casey = await get("/v1/matters", caseyToken);
    expect(casey.body.matters.map((m: { id: string }) => m.id).sort()).toEqual([M1, M2]);
    // The DTO is the versioned promise — no identifiers (SIS linkage) ride along.
    expect(Object.keys(pat.body.matters[0]).sort()).toEqual(["createdAt", "id", "title", "type", "updatedAt"]);
  });

  it("an unreadable matter and a nonexistent matter are BYTE-IDENTICAL 404s", async () => {
    const denied = await get(`/v1/matters/${M2}`, patToken);
    const missing = await get("/v1/matters/m-does-not-exist", patToken);
    expect(denied.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(denied.body).toEqual(missing.body);
  });

  it("the matter gate holds on the SUB-resources too: another matter's timeline/documents are 404", async () => {
    expect((await get(`/v1/matters/${M2}/timeline`, patToken)).status).toBe(404);
    expect((await get(`/v1/matters/${M2}/documents`, patToken)).status).toBe(404);
  });

  it("the timeline is visibility-scoped AND byte-equal to the SPA projection (parity)", async () => {
    const familyView = await get(`/v1/matters/${M1}/timeline`, patToken);
    expect(familyView.body.events.map((e: { title: string }) => e.title)).toEqual(["Evaluation proposed"]);
    const staffView = await get(`/v1/matters/${M1}/timeline`, caseyToken);
    expect(staffView.body.events.map((e: { title: string }) => e.title)).toEqual(["Evaluation proposed", "Internal staffing note"]);

    // PARITY: the same person through the SPA's tRPC surface gets the same rail.
    const spa = await t.client<MessagesRouter>("messages", patPersona).getMatterEvents.query({ matterId: M1 });
    expect(familyView.body.events.map((e: { id: string; at: string; title: string }) => [e.id, e.at, e.title])).toEqual(
      spa.map((e) => [e.id, e.at, e.title]),
    );
  });

  it("documents are status-level + policy-filtered: family never sees drafts, NOBODY sees messages, no content fields", async () => {
    const fam = await get(`/v1/matters/${M1}/documents`, patToken);
    expect(fam.body.documents.map((d: { id: string }) => d.id)).toEqual(["d-active"]);
    const staff = await get(`/v1/matters/${M1}/documents`, caseyToken);
    expect(staff.body.documents.map((d: { id: string }) => d.id).sort()).toEqual(["d-active", "d-draft"]);
    // The message document appears for NO ONE (recipient-scoped, not matter-scoped).
    expect(JSON.stringify(staff.body)).not.toContain("d-msg");
    expect(JSON.stringify(staff.body)).not.toContain("PRIVATE");
    // Status-level only: no profile/preview/blob content anywhere in the payload.
    expect(JSON.stringify(fam.body)).not.toContain("CONTENT");
    const doc = fam.body.documents[0];
    expect(Object.keys(doc).sort()).toEqual(["createdAt", "id", "signatures", "state", "title", "type", "updatedAt"]);
    expect(doc.signatures).toEqual(
      expect.arrayContaining([
        { role: "parent", signedAt: expect.any(String), posture: "agree", stale: false },
        { role: "case_manager", signedAt: null, posture: null, stale: false },
      ]),
    );
    expect(JSON.stringify(doc)).not.toContain("signatureBlob");
  });

  it("the surface is READ-ONLY: a write verb finds no route", async () => {
    const res = await t.backend.app.fetch(
      new Request(`http://localhost/api/public/v1/matters/${M1}`, {
        method: "POST",
        headers: { authorization: `Bearer ${caseyToken}` },
      }),
    );
    expect(res.status).toBe(404);
  });

  it("REVOCATION kills a token immediately (and is idempotent server-side)", async () => {
    const admin = t.client<PublicApiRouter>("public", avery);
    await admin.revokeToken.mutate({ tokenId: patTokenId });
    expect((await get("/v1/me", patToken)).status).toBe(401);
    await admin.revokeToken.mutate({ tokenId: patTokenId }); // still ok
    await expect(admin.revokeToken.mutate({ tokenId: "nope" })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });
  });

  it("DEACTIVATING the person kills their token (the roster-sync interlock)", async () => {
    expect((await get("/v1/me", caseyToken)).status).toBe(200);
    directory.updatePerson("casey", { active: false });
    expect((await get("/v1/me", caseyToken)).status).toBe(401);
    directory.updatePerson("casey", { active: true }); // restore for any later reads
    expect((await get("/v1/me", caseyToken)).status).toBe(200);
  });
});
