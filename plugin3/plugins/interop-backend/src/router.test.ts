/**
 * The interop sync over a REAL boot + a REAL (local) OneRoster fixture portal:
 * config → bearer-authed HTTP fetch → zod validation → one-transaction
 * reconcile → audit. The capstone is the FERPA arc: the SYNCED guardian edge is
 * what lets the family principal read the matter — and an SIS removal revokes
 * that access on the next sync. Staff-only timeline visibility is asserted
 * through messages-core (the P1 spine), exactly as the app reads it.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer, type Server } from "node:http";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { documentServiceFactory } from "@keystone/plugin-document-backend";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { matterServiceFactory, matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { messagesCoreBackendPlugin, timelineReadServiceFactory, type MessagesRouter } from "@keystone/plugin-messages-core-backend";
import { interopBackendPlugin, interopTimelineModule } from "./index.js";
import type { InteropRouter } from "./router.js";

const TOKEN = "fixture-token";
const avery = { id: "avery", kind: "administrator" };
const stranger = { id: "rae", kind: "family" };
/** The guardian the SYNC creates — their access comes from the synced edge alone. */
const syncedGuardian = { id: "or-par-1", kind: "family" };

/** A mutable Skyward-shaped roster the fixture portal serves. */
let roster = {
  users: [
    { sourcedId: "stu-1", status: "active", role: "student", givenName: "Quinn", familyName: "Rivera", email: "quinn@school.k12", agents: [{ sourcedId: "par-1" }] },
    { sourcedId: "par-1", status: "active", role: "parent", givenName: "Pat", familyName: "Nguyen", email: "pat@home.net", agents: [] },
  ],
};

function startFixturePortal(): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${TOKEN}`) {
      res.writeHead(401).end();
      return;
    }
    if (req.url?.startsWith("/users")) {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(roster));
      return;
    }
    res.writeHead(404).end();
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr !== null ? addr.port : 0;
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

describe("interop sync — real boot, fixture OneRoster portal", () => {
  let t: TestBackend;
  let portal: Server;
  let directory: DirectoryService | undefined;
  let matters: MatterService | undefined;

  beforeAll(async () => {
    const fixture = await startFixturePortal();
    portal = fixture.server;
    const seed = createBackendPlugin({
      pluginId: "seed",
      register(reg) {
        reg.registerInit({
          deps: { directory: directoryServiceRef, matters: matterServiceRef, db: coreServices.database },
          init: ({ directory: d, matters: m }) => {
            directory = d;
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
        timelineReadServiceFactory,
        messagesCoreBackendPlugin,
        interopTimelineModule,
        interopBackendPlugin,
        seed,
      ],
      config: { interop: { oneRosterBaseUrl: fixture.url, oneRosterToken: TOKEN } },
    });
    matters!.createMatter({ id: "m-1", type: "iep", title: "Quinn Rivera", identifiers: { onerosterSourcedId: "stu-1" } });
  });

  afterAll(async () => {
    await t.stop();
    portal.close();
  });

  it("a family principal may NOT run the sync (admin-only, district-level)", async () => {
    await expect(t.client<InteropRouter>("interop", stranger).sync.mutate()).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  });

  it("the admin sync fetches, reconciles, audits — and the SYNCED edge is what grants the family access", async () => {
    const report = await t.client<InteropRouter>("interop", avery).sync.mutate();
    expect(report).toMatchObject({ peopleCreated: 2, edgesAdded: 2, edgesEnded: 0, mattersChanged: ["m-1"] });
    expect(directory!.findPersonByExternalId("oneroster", "par-1")).toMatchObject({ kind: "family", source: "oneroster" });

    // The FERPA half: BEFORE any manual grant, the synced GUARDIAN_OF edge alone
    // lets the guardian read the matter timeline; a stranger family stays denied.
    const events = await t.client<MessagesRouter>("messages", syncedGuardian).getMatterEvents.query({ matterId: "m-1" });
    expect(Array.isArray(events)).toBe(true);
    await expect(t.client<MessagesRouter>("messages", stranger).getMatterEvents.query({ matterId: "m-1" })).rejects.toMatchObject({
      data: { code: "FORBIDDEN" },
    });
  });

  it("the roster-sync milestone is STAFF-visible only (the family never sees roster plumbing)", async () => {
    const staffEvents = await t.client<MessagesRouter>("messages", avery).getMatterEvents.query({ matterId: "m-1" });
    expect(staffEvents.map((e) => e.title)).toContain("Student roster synced");
    const familyEvents = await t.client<MessagesRouter>("messages", syncedGuardian).getMatterEvents.query({ matterId: "m-1" });
    expect(familyEvents.map((e) => e.title)).not.toContain("Student roster synced");
  });

  it("MATTER ISOLATION: matter-targeted milestones never bleed across matters (the getMatterEvents widening guard)", async () => {
    // m-2 has no SIS link and no workflows — its rail must NOT show m-1's
    // roster milestone (the widened target list is [matterId, ...workflowIds],
    // both halves matter-scoped).
    matters!.createMatter({ id: "m-2", type: "iep", title: "Other Student" });
    const events = await t.client<MessagesRouter>("messages", avery).getMatterEvents.query({ matterId: "m-2" });
    expect(events).toEqual([]);
  });

  it("a second sync against the same roster is a no-op (all-zero report)", async () => {
    const report = await t.client<InteropRouter>("interop", avery).sync.mutate();
    expect(report).toMatchObject({ peopleCreated: 0, peopleUpdated: 0, peopleDeactivated: 0, edgesAdded: 0, edgesEnded: 0, mattersChanged: [] });
  });

  it("an SIS removal REVOKES the family's access on the next sync (soft-end, history intact)", async () => {
    roster = { users: roster.users.map((u) => (u.sourcedId === "stu-1" ? { ...u, agents: [] } : u)) };
    const report = await t.client<InteropRouter>("interop", avery).sync.mutate();
    expect(report).toMatchObject({ edgesEnded: 1 });
    await expect(t.client<MessagesRouter>("messages", syncedGuardian).getMatterEvents.query({ matterId: "m-1" })).rejects.toMatchObject({
      data: { code: "FORBIDDEN" },
    });
    // Soft-ended: the relationship's history survives for the record.
    expect(directory!.listActiveEdgesBySource("oneroster").map((e) => e.predicate)).toEqual(["directory.IS_STUDENT"]);
  });
});

describe("interop sync — unconfigured portal", () => {
  it("refuses with a precondition error (no accidental outbound calls)", async () => {
    const t2 = await bootTestBackend({
      features: [workflowServiceFactory, documentServiceFactory, directoryServiceFactory, matterServiceFactory, interopBackendPlugin],
    });
    try {
      await expect(t2.client<InteropRouter>("interop", avery).sync.mutate()).rejects.toMatchObject({
        data: { code: "PRECONDITION_FAILED" },
      });
    } finally {
      await t2.stop();
    }
  });
});
