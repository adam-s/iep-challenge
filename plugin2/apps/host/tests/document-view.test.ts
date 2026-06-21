// Headless test of the documentView selector (component-logic-separation.md):
// assert the document detail page's view model — the document.read FERPA gate,
// PWN lifecycle gates, the IEP signature-panel flag, and the workflow-derived
// state pill — without rendering.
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
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";
import matterWorkspacePlugin, {
  documentView,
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
  search = "",
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: { matterId, documentId },
    searchParams: new URLSearchParams(search),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("documentView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await documentView(
      ctxFor(host, null, "", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("unknown doc → not-found", async () => {
    const vm = await documentView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "no-such-doc"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("FERPA floor: family cannot read a drafted PWN (not-found)", async () => {
    const vm = await documentView(
      ctxFor(host, "pat-rivera", "family", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager reads the drafted PWN → ready with 4 lifecycle gates", async () => {
    const vm = await documentView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.isPwn).toBe(true);
    expect(vm.pwnGates.map((g) => g.event).sort()).toEqual([
      "ACKNOWLEDGE",
      "OBJECT",
      "SEND",
      "VOID",
    ]);
    expect(vm.summary.id).toBe("doc-pwn-draft");
    // A case manager can send a drafted PWN.
    expect(vm.pwnGates.find((g) => g.event === "SEND")?.allowed).toBe(true);
  });

  it("IEP doc → ready, signature panel + comment rail flagged on the live view", async () => {
    const vm = await documentView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-iep-2025"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.docType).toBe("iep");
    expect(vm.showSignaturePanel).toBe(true);
    expect(vm.showCommentRail).toBe(true);
    expect(vm.isPwn).toBe(false);
  });
});
