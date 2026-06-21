// Headless test of the iepComposerView selector (component-logic-separation.md):
// assert the IEP composer's view model — the iep.updateSections policy gate,
// the IEP-editable lifecycle gate, profile parsing, and the breadcrumb
// segments — without rendering.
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
  iepComposerView,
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

describe("iepComposerView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await iepComposerView(
      ctxFor(host, null, "", "matter-jimin", "doc-iep-jimin"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("non-iep document → not-found", async () => {
    const vm = await iepComposerView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-pwn-draft"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("policy gate: family cannot edit an IEP → not-found", async () => {
    const vm = await iepComposerView(
      ctxFor(host, "pat-rivera", "family", "matter-jimin", "doc-iep-jimin"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("lifecycle gate: an active-ARD IEP is not editable → not-found", async () => {
    // demo-001's ARD (wf-jasmine-ard-2025) is `active`, outside the editable
    // draft states — even for the case manager who holds the edit policy.
    const vm = await iepComposerView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "doc-iep-2025"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager + proposed ARD → ready, profile parsed, breadcrumb trail", async () => {
    const vm = await iepComposerView(
      ctxFor(host, "casey-liu", "case_manager", "matter-jimin", "doc-iep-jimin"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.docId).toBe("doc-iep-jimin");
    // parseProfile yields the §300.320 shape (arrays present, not undefined).
    expect(Array.isArray(vm.profile.annualGoals)).toBe(true);
    expect(Array.isArray(vm.profile.services)).toBe(true);
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Edit" });
  });
});
