// Headless test of the pwnComposerView selector (component-logic-separation.md):
// assert the PWN composer's view model — the pwn.updateBody policy gate, the
// drafted-only lifecycle gate, body parsing, and breadcrumb segments — without
// rendering.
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
  pwnComposerView,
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

describe("pwnComposerView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await pwnComposerView(
      ctxFor(host, null, "", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("non-pwn document → not-found", async () => {
    const vm = await pwnComposerView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-iep-2025"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("policy gate: family cannot edit the PWN body → not-found", async () => {
    const vm = await pwnComposerView(
      ctxFor(host, "pat-rivera", "family", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("lifecycle gate: a sent PWN is locked → not-found", async () => {
    const vm = await pwnComposerView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-pwn-1210"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager + drafted PWN → ready, §300.503 body parsed, trail", async () => {
    const vm = await pwnComposerView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.docId).toBe("doc-pwn-draft");
    expect(typeof vm.body.proposedAction).toBe("string");
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Edit" });
  });
});
