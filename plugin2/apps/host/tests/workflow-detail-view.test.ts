// Headless test of the workflowDetailView selector (component-logic-separation.md):
// assert the workflow commit surface's view model — the matter.read gate, the
// rights-engine-derived affordances (compose-notice), and the breadcrumb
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
import eligibilityPlugin from "@plugin/plugin-eligibility";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import matterPlugin from "@plugin/plugin-matter";
import meetingPlugin from "@plugin/plugin-meeting";
import meetingNoticePlugin from "@plugin/plugin-meeting-notice";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";
import matterWorkspacePlugin, {
  workflowDetailView,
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
      iepMeetingPlugin,
      eligibilityPlugin,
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
  workflowId: string,
): PageRenderContext {
  const persona =
    personaId === null ? undefined : { id: personaId, kind, displayName: "X" };
  const identity = { getActivePersona: async () => persona };
  return {
    params: { matterId, workflowId },
    searchParams: new URLSearchParams(""),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("workflowDetailView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no persona → not-found", async () => {
    const vm = await workflowDetailView(
      ctxFor(host, null, "", "demo-001", "wf-jasmine-ard-2025"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("unknown workflow → not-found", async () => {
    const vm = await workflowDetailView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "wf-nope"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("workflow id from another matter → not-found", async () => {
    const vm = await workflowDetailView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "wf-jimin-ard-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("matter.read gate: a guardian of another child cannot open the workflow", async () => {
    // pat-rivera guards only matter-aaliyah, not matter-jimin.
    const vm = await workflowDetailView(
      ctxFor(host, "pat-rivera", "family", "matter-jimin", "wf-jimin-ard-2026"),
    );
    expect(vm.kind).toBe("not-found");
  });

  it("case manager → ready, breadcrumb trail, workflow echoed", async () => {
    const vm = await workflowDetailView(
      ctxFor(host, "casey-liu", "case_manager", "demo-001", "wf-jasmine-ard-2025"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.workflow.id).toBe("wf-jasmine-ard-2025");
    expect(vm.trail[0]).toEqual({ label: "Matters", href: "/" });
    expect(vm.trail[vm.trail.length - 1]?.href).toBeUndefined();
  });

  it("proposed ARD → the case manager gets the compose-notice affordance", async () => {
    const vm = await workflowDetailView(
      ctxFor(host, "casey-liu", "case_manager", "matter-jimin", "wf-jimin-ard-2026"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.composeNotice).toBeDefined();
    expect(vm.composeNotice?.label).toBe("Compose meeting notice");
  });
});
