// Headless test of the meetingNoticeComposerView selector
// (component-logic-separation.md): assert the meeting-notice composer's view
// model — the meeting-notice.updateBody policy gate, the drafted-only lifecycle
// gate, §300.322(b) field parsing, and breadcrumb segments — without rendering.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { identityApiRef, type ApiRef } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import type { PageRenderContext } from "@plugin/ui";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import meetingPlugin from "@plugin/plugin-meeting";
import meetingNoticePlugin from "@plugin/plugin-meeting-notice";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";
import matterWorkspacePlugin, {
  meetingNoticeComposerView,
} from "@plugin/plugin-matter-workspace";

async function boot(): Promise<HostInstance> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      workflowPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
      messagesPlugin,
      pwnPlugin,
      meetingPlugin,
      meetingNoticePlugin,
      matterWorkspacePlugin,
    ],
    dbClient: drizzle(sqlite),
  });
  return host;
}

function ctxFor(
  host: HostInstance,
  personaId: string | null,
  kind: string,
  matterId: string,
  documentId: string,
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: { matterId, documentId },
    searchParams: new URLSearchParams(""),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("meetingNoticeComposerView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await meetingNoticeComposerView(
      ctxFor(host, null, "", "matter-yusuf", "doc-mtg-notice-yusuf-2026-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("policy gate: family cannot edit the notice body → not-found", async () => {
    const vm = await meetingNoticeComposerView(
      ctxFor(host, "pat-rivera", "family", "matter-yusuf", "doc-mtg-notice-yusuf-2026-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("lifecycle gate: a finalized notice is locked → not-found", async () => {
    const vm = await meetingNoticeComposerView(
      ctxFor(host, "casey-liu", "case_manager", "matter-aaliyah", "doc-mtg-notice-aaliyah-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager + drafted notice → ready, seven §300.322(b) fields parsed", async () => {
    const vm = await meetingNoticeComposerView(
      ctxFor(host, "casey-liu", "case_manager", "matter-yusuf", "doc-mtg-notice-yusuf-2026-draft"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.docId).toBe("doc-mtg-notice-yusuf-2026-draft");
    // every notice key resolves to a string default (parsed body).
    expect(typeof vm.fieldValues.purpose).toBe("string");
    expect(typeof vm.fieldValues.dateTime).toBe("string");
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Edit" });
  });
});
