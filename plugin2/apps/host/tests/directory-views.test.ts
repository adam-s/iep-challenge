// Headless tests of the directory page selectors (component-logic-separation.md):
// peopleListView, personProfileView, addPersonView, editPersonView — the FERPA
// visibility scope + the add/update gates — without rendering.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { identityApiRef, type ApiRef } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import type { PageRenderContext } from "@plugin/ui";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin, {
  addPersonView,
  editPersonView,
  peopleListView,
  personProfileView,
} from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import meetingPlugin from "@plugin/plugin-meeting";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";
import matterWorkspacePlugin from "@plugin/plugin-matter-workspace";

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
  opts: { params?: Record<string, string>; search?: string } = {},
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: opts.params ?? {},
    searchParams: new URLSearchParams(opts.search ?? ""),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("peopleListView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → empty", async () => {
    const vm = await peopleListView(ctxFor(host, null, ""));
    expect(vm.isEmpty).toBe(true);
    expect(vm.rows).toHaveLength(0);
  });

  it("staff sees the whole directory; family sees a narrower, scoped set", async () => {
    const staff = await peopleListView(
      ctxFor(host, "casey-liu", "case_manager"),
    );
    expect(staff.isStaff).toBe(true);
    expect(staff.rows.length).toBeGreaterThan(0);

    const family = await peopleListView(ctxFor(host, "pat-rivera", "family"));
    expect(family.isStaff).toBe(false);
    // FERPA scope: a parent never sees more people than staff do.
    expect(family.rows.length).toBeLessThanOrEqual(staff.rows.length);
  });
});

describe("personProfileView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("unknown party → not-found", async () => {
    const vm = await personProfileView(
      ctxFor(host, "casey-liu", "case_manager", { params: { partyId: "nope" } }),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("staff → ready with scoped linked matters", async () => {
    const vm = await personProfileView(
      ctxFor(host, "casey-liu", "case_manager", {
        params: { partyId: "casey-liu" },
      }),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.displayName.length).toBeGreaterThan(0);
    expect(vm.trail[0]).toEqual({ label: "People", href: "/people" });
  });

  it("FERPA gate: a parent can view themselves", async () => {
    const self = await personProfileView(
      ctxFor(host, "pat-rivera", "family", { params: { partyId: "pat-rivera" } }),
    );
    expect(self.kind).toBe("ready");
  });
});

describe("addPersonView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → denied", async () => {
    const vm = await addPersonView(ctxFor(host, null, ""));
    expect(vm.decision.ok).toBe(false);
  });

  it("administrator → allowed; ?matterId resolves link + guardian candidates", async () => {
    const vm = await addPersonView(
      ctxFor(host, "avery-singh", "administrator", {
        search: "matterId=demo-001",
      }),
    );
    expect(vm.decision.ok).toBe(true);
    expect(vm.linkToMatter?.matterId).toBe("demo-001");
    expect(Array.isArray(vm.assignableGuardians)).toBe(true);
  });
});

describe("editPersonView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("unknown party → not-found", async () => {
    const vm = await editPersonView(
      ctxFor(host, "avery-singh", "administrator", { params: { partyId: "nope" } }),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("seed party → ready but flagged isSeed (district-locked)", async () => {
    const vm = await editPersonView(
      ctxFor(host, "avery-singh", "administrator", {
        params: { partyId: "casey-liu" },
      }),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.isSeed).toBe(true);
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Edit" });
  });
});
