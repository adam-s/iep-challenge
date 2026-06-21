// Headless test of the meetingDetailView selector (component-logic-separation.md):
// assert the meeting detail page's view model — the matter.read gate, attendee
// name resolution, the status pill, and the breadcrumb segments — without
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
  meetingDetailView,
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
  meetingId: string,
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: { matterId, meetingId },
    searchParams: new URLSearchParams(""),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("meetingDetailView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await meetingDetailView(
      ctxFor(host, null, "", "matter-diego", "mtg-diego-annual-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("meeting from another matter → not-found", async () => {
    const vm = await meetingDetailView(
      ctxFor(host, "casey-liu", "case_manager", "matter-aaliyah", "mtg-diego-annual-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("matter.read gate: a guardian of another child cannot open the meeting", async () => {
    // pat-rivera guards matter-aaliyah, not matter-diego.
    const vm = await meetingDetailView(
      ctxFor(host, "pat-rivera", "family", "matter-diego", "mtg-diego-annual-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager → ready, attendee names resolved, pill + trail derived", async () => {
    const vm = await meetingDetailView(
      ctxFor(host, "casey-liu", "case_manager", "matter-diego", "mtg-diego-annual-2026"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.workflowHref).toBe(
      "/matters/matter-diego/workflows/wf-diego-ard-2026",
    );
    expect(vm.trail[vm.trail.length - 1]).toEqual({ label: "Meeting" });
    // Attendee names are resolved off raw party ids (no "party-..." leaks).
    for (const a of vm.attendees) {
      expect(a.name.length).toBeGreaterThan(0);
      expect(a.key).toContain(a.role);
    }
    expect(["Scheduled", "In progress", "Recessed", "Adjourned"]).toContain(
      vm.pill.label,
    );
  });
});
