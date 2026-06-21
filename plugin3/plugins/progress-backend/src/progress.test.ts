/**
 * Progress reporting over a real boot — the doc-type arc (draft → send freezes
 * a version + flips POST-SHARE) and the RECURRING CLOCK CHAIN this plugin
 * exists to prove: sending period N satisfies progress:<n> and arms
 * progress:<n+1>; the period index derives from the record. Authoring is
 * provider-gated; a family principal can neither draft nor send.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { coreServices, createBackendPlugin, type DeadlinesService } from "@keystone/backend-plugin-api";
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
import { progressClockId } from "@keystone/plugin-progress-common";
import { progressBackendPlugin, progressTimelineModule, type ProgressRouter } from "./index.js";

const M = "m-1";
const casey = { id: "casey", kind: "case_manager" };
const pat = { id: "pat", kind: "family" };

describe("progress reporting — the recurring artifact over a real boot", () => {
  let t: TestBackend;
  let documents: DocumentService;
  let deadlines: DeadlinesService;

  beforeAll(async () => {
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    let matters: MatterService | undefined;
    let dl: DeadlinesService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed",
      register(reg) {
        reg.registerInit({
          deps: {
            directory: directoryServiceRef,
            documents: documentServiceRef,
            matters: matterServiceRef,
            deadlines: coreServices.deadlines,
          },
          init: ({ directory, documents: d, matters: m, deadlines: dlx }) => {
            dir = directory;
            docs = d;
            matters = m;
            dl = dlx;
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
        progressTimelineModule,
        progressBackendPlugin,
        seed,
      ],
    });
    documents = docs!;
    deadlines = dl!;
    matters!.createMatter({ id: M, type: "iep", title: "Quinn Rivera" });
    dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
    dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  });

  afterAll(async () => {
    await t.stop();
  });

  it("a FAMILY principal cannot author progress reports (provider-gated)", async () => {
    await expect(
      t.client<ProgressRouter>("progress", pat).create.mutate({ matterId: M, title: "nope" }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  });

  it("draft → body → SEND: freezes a version, goes post-share, lands family-visible on the rail", async () => {
    const cm = t.client<ProgressRouter>("progress", casey);
    const draft = await cm.create.mutate({ matterId: M, title: "Progress — Fall 2026" });
    expect(draft.state).toBe("drafted");
    await cm.updateBody.mutate({ reportId: draft.id, period: "Fall 2026", narrative: "Strong decoding growth.", status: "on_track" });
    const sent = await cm.send.mutate({ reportId: draft.id });
    expect(sent.state).toBe("sent");
    // The sent report froze a version (the record, like any instrument).
    expect(documents.listVersionsForDocument(draft.id).map((v) => v.changeSummary)).toEqual(["Shared with the family"]);
    // A sent report is a frozen record — no further edits.
    await expect(cm.updateBody.mutate({ reportId: draft.id, narrative: "x" })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    // Family rail: the plain-language milestone with the status detail.
    const events = await t.client<MessagesRouter>("messages", pat).getMatterEvents.query({ matterId: M });
    const shared = events.find((e) => e.title === "Progress update shared");
    expect(shared?.detail).toBe("On track");
  });

  it("the RECURRING CHAIN: send N satisfies progress:<n> and arms progress:<n+1>", async () => {
    // After the first send: progress:1 satisfied (no-op if never armed), progress:2 armed.
    const after1 = deadlines.listForTargets([M]);
    const p2 = after1.find((d) => d.clockId === progressClockId(2));
    expect(p2).toMatchObject({ channel: "progress", satisfiedAt: null, firedAt: null });
    expect(p2?.notice).toMatchObject({ visibility: "family", title: "A progress update is due" });

    const cm = t.client<ProgressRouter>("progress", casey);
    const second = await cm.create.mutate({ matterId: M, title: "Progress — Winter 2027" });
    await cm.send.mutate({ reportId: second.id });

    const after2 = deadlines.listForTargets([M]);
    expect(after2.find((d) => d.clockId === progressClockId(2))?.satisfiedAt).not.toBeNull();
    expect(after2.find((d) => d.clockId === progressClockId(3))).toMatchObject({ satisfiedAt: null, firedAt: null });
  });
});
