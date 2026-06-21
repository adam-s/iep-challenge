// Headless test of the deadlinesView selector (component-logic-separation.md):
// assert the bucketed deadline view model without rendering.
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
  deadlinesView,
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

describe("deadlinesView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → empty, no buckets", async () => {
    const vm = await deadlinesView(ctxFor(host, null));
    expect(vm.isEmpty).toBe(true);
    expect(vm.subtitle).toBeUndefined();
    expect(vm.overdue.length + vm.thisWeek.length + vm.thisMonth.length + vm.later.length).toBe(0);
  });

  it("case manager: deadlines bucket by daysFromNow and every row is render-ready", async () => {
    const vm = await deadlinesView(ctxFor(host, "casey-liu", "case_manager"));
    expect(vm.copy.eyebrow).toBe("Caseload");
    const all = [...vm.overdue, ...vm.thisWeek, ...vm.thisMonth, ...vm.later];
    // bucket invariants
    for (const r of vm.overdue) expect(r.deadline.daysFromNow).toBeLessThan(0);
    for (const r of vm.thisWeek) {
      expect(r.deadline.daysFromNow).toBeGreaterThanOrEqual(0);
      expect(r.deadline.daysFromNow).toBeLessThanOrEqual(7);
    }
    for (const r of vm.thisMonth) {
      expect(r.deadline.daysFromNow).toBeGreaterThan(7);
      expect(r.deadline.daysFromNow).toBeLessThanOrEqual(30);
    }
    for (const r of vm.later) expect(r.deadline.daysFromNow).toBeGreaterThan(30);
    // render-ready rows carry a resolved matter title + a deadline label
    for (const r of all) {
      expect(r.matterTitle.length).toBeGreaterThan(0);
      expect(r.deadline.label.length).toBeGreaterThan(0);
    }
    // isEmpty/subtitle agree with the row count
    expect(vm.isEmpty).toBe(all.length === 0);
    if (all.length > 0) expect(vm.subtitle).toMatch(/across \d+ student/);
  });

  it("family copy differs ('Upcoming dates')", async () => {
    const vm = await deadlinesView(ctxFor(host, "pat-rivera", "family"));
    expect(vm.copy.title).toBe("Upcoming dates");
  });
});
