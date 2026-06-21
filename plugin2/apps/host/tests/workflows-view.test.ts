// Headless test of the workflowsView selector (component-logic-separation.md):
// assert the dashboard's partitioned view model without rendering. Persona is
// injected via a fake PageRenderContext (boot.ts wires it from a cookie).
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
  workflowsView,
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
  kind = "case_manager",
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: {},
    searchParams: new URLSearchParams(),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("workflowsView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → empty, fallback copy, no rows", async () => {
    const vm = await workflowsView(ctxFor(host, null));
    expect(vm.isEmpty).toBe(true);
    expect(vm.yours).toHaveLength(0);
    expect(vm.others).toHaveLength(0);
  });

  it("case manager sees seeded workflows partitioned, with caseload copy", async () => {
    const vm = await workflowsView(ctxFor(host, "casey-liu", "case_manager"));
    expect(vm.copy.eyebrow).toBe("Caseload");
    // The matter-workspace seed creates workflows across the demo matters.
    const totalShown =
      vm.yours.length + vm.others.length + vm.closedRecent.length;
    expect(totalShown).toBeGreaterThan(0);
    expect(vm.isEmpty).toBe(false);
    // Every hit is render-ready: href + humanState + matterTitle resolved.
    for (const h of [...vm.yours, ...vm.others, ...vm.closedRecent]) {
      expect(h.href).toMatch(/^\/matters\/.+\/workflows\/.+/);
      expect(h.humanState.length).toBeGreaterThan(0);
      expect(h.matterTitle.length).toBeGreaterThan(0);
    }
  });

  it("copy is persona-specific (family differs from case_manager)", async () => {
    const fam = await workflowsView(ctxFor(host, "pat-rivera", "family"));
    expect(fam.copy.eyebrow).toBe("Your students");
  });
});
