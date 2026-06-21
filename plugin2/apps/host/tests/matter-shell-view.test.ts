// Headless test of the matterShellView selector (component-logic-separation.md):
// assert the matter shell's view model — matter.read gate, tab/body selection,
// breadcrumb segments, and the document.read FERPA floor on the ?doc=
// ProfilePane — without rendering.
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
  matterShellView,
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
  search = "",
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: { matterId },
    searchParams: new URLSearchParams(search),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("matterShellView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found (no existence leak)", async () => {
    const vm = await matterShellView(ctxFor(host, null, "", "demo-001"));
    expect(vm.kind).toBe("not-found");
  });

  it("unknown matter → not-found", async () => {
    const vm = await matterShellView(
      ctxFor(host, "casey-liu", "case_manager", "no-such-matter"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager → ready overview body + breadcrumb trail", async () => {
    const vm = await matterShellView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.tab).toBe("overview");
    expect(vm.body.kind).toBe("overview");
    expect(vm.trail[0]).toEqual({ label: "Matters", href: "/" });
    // Overview tab → the matter segment carries no href (it's the current page).
    expect(vm.trail[vm.trail.length - 1]?.href).toBeUndefined();
  });

  it("?tab=files → files body, Files breadcrumb leaf, documents array", async () => {
    const vm = await matterShellView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "tab=files"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.body.kind).toBe("files");
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Files" });
    if (vm.body.kind === "files") {
      expect(Array.isArray(vm.body.documents)).toBe(true);
    }
  });

  it("FERPA floor: ?doc=<drafted pwn> opens the ProfilePane for staff but NOT family", async () => {
    const staff = await matterShellView(
      ctxFor(
        host,
        "casey-liu",
        "case_manager",
        "demo-001",
        "tab=files&doc=doc-pwn-draft",
      ),
    );
    expect(staff.kind).toBe("ready");
    if (staff.kind === "ready") {
      expect(staff.rightRail?.document.id).toBe("doc-pwn-draft");
    }

    const family = await matterShellView(
      ctxFor(host, "pat-rivera", "family", "demo-001", "tab=files&doc=doc-pwn-draft"),
    );
    // A guardian CAN read the matter (ready), but the drafted PWN is
    // pre-share — the ProfilePane must not render its body for them.
    expect(family.kind).toBe("ready");
    if (family.kind === "ready") {
      expect(family.rightRail).toBeUndefined();
    }
  });
});
