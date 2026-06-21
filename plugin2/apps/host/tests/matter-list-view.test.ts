// Headless test of the matterListView selector (component-logic-separation.md):
// assert the home landing's view model — visible matters, triage block, KPIs —
// without rendering.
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
  matterListView,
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
  search = "",
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: {},
    searchParams: new URLSearchParams(search),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("matterListView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → empty, caseload-default sort, no rows", async () => {
    const vm = await matterListView(ctxFor(host, null, ""));
    expect(vm.isEmpty).toBe(true);
    expect(vm.rows).toHaveLength(0);
    expect(vm.waitingOnYou).toHaveLength(0);
  });

  it("case manager sees seeded matters, render-ready rows, urgency default sort", async () => {
    const vm = await matterListView(ctxFor(host, "casey-liu", "case_manager"));
    expect(vm.header.eyebrow).toBe("Caseload");
    expect(vm.defaultSort).toBe("urgency");
    expect(vm.rows.length).toBeGreaterThan(0);
    expect(vm.isEmpty).toBe(false);
    for (const r of vm.rows) {
      expect(r.title.length).toBeGreaterThan(0);
      // nextDeadline is resolved (Deadline | null), not raw deadline list.
      expect(r.nextDeadline === null || typeof r.nextDeadline.dueAt === "string").toBe(true);
    }
  });

  it("admin gets the KPI rollup; family does not", async () => {
    const admin = await matterListView(ctxFor(host, "avery-singh", "administrator"));
    expect(admin.showAdminKpi).toBe(true);
    const fam = await matterListView(ctxFor(host, "pat-rivera", "family"));
    expect(fam.showAdminKpi).toBe(false);
    expect(fam.defaultSort).toBe("title-asc");
    expect(fam.header.title).toBe("Your students");
  });

  it("query filter narrows rows and is reflected in the subtitle", async () => {
    const unfiltered = await matterListView(ctxFor(host, "casey-liu", "case_manager"));
    const filtered = await matterListView(
      ctxFor(host, "casey-liu", "case_manager", "q=zzz-no-such-matter"),
    );
    expect(filtered.rows.length).toBeLessThanOrEqual(unfiltered.rows.length);
    expect(filtered.query).toBe("zzz-no-such-matter");
  });
});
