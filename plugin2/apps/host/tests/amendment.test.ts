import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import amendmentPlugin from "@plugin/plugin-amendment";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const PAT: AccessPrincipal = { personId: "pat-rivera", kind: "family" };
const SAM: AccessPrincipal = {
  personId: "sam-davies",
  kind: "special_ed_teacher",
};

interface Booted {
  readonly host: HostInstance;
  readonly workflows: WorkflowApi;
}

async function boot(): Promise<Booted> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const dbClient = drizzle(sqlite);
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      workflowPlugin,
      documentPlugin,
      pwnPlugin,
      iepPlugin,
      iepMeetingPlugin,
      amendmentPlugin,
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, workflows: host.apiRegistry.get(workflowApiRef) };
}

describe("amendment workflow", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  it("parent files → case manager responds → consents → applied", async () => {
    const id = "amend-" + Math.random().toString(36).slice(2, 8);
    const filed = await booted.host.serverActionRegistry.run(
      "amendment.file",
      {
        workflowId: id,
        matterId: "demo-001",
        initiator: "parent",
        summary: "Increase counseling from 30 to 45 min/wk.",
      },
      { actor: PAT.personId, principal: PAT },
    );
    expect(filed.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("requested");

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "amendment.respond",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("under_review");

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "amendment.consent",
          { workflowId: id, note: "Approved at supervisor sign-off" },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("applied");
  });

  it("router-to-meeting opens an ARD workflow and stamps the link", async () => {
    const amendId = "amend-rtm-" + Math.random().toString(36).slice(2, 6);
    const ardId = "ard-rtm-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "amendment.file",
      {
        workflowId: amendId,
        matterId: "demo-001",
        initiator: "parent",
        summary: "Material change to placement; we want a meeting.",
      },
      { actor: PAT.personId, principal: PAT },
    );
    await booted.host.serverActionRegistry.run(
      "amendment.respond",
      { workflowId: amendId },
      { actor: CASEY.personId, principal: CASEY },
    );
    // Create the ARD the amendment is routing to.
    await booted.host.serverActionRegistry.run(
      "iep-meeting.createArd",
      {
        workflowId: ardId,
        matterId: "demo-001",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const route = await booted.host.serverActionRegistry.run(
      "amendment.routeToMeeting",
      { workflowId: amendId, routedToArdWorkflowId: ardId },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(route.ok).toBe(true);
    expect(booted.workflows.getWorkflow(amendId)?.state).toBe(
      "routed_to_meeting",
    );
    const meta = booted.workflows.getWorkflow(amendId)?.metadata as
      | Record<string, unknown>
      | undefined;
    expect(meta?.["routedToArdWorkflowId"]).toBe(ardId);
  });

  it("parent can withdraw before response", async () => {
    const id = "amend-wd-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "amendment.file",
      {
        workflowId: id,
        matterId: "demo-001",
        initiator: "parent",
        summary: "Never mind",
      },
      { actor: PAT.personId, principal: PAT },
    );
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "amendment.withdraw",
          { workflowId: id },
          { actor: PAT.personId, principal: PAT },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("withdrawn");
  });

  it("consent before respond is refused (machine ordering)", async () => {
    const id = "amend-bad-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "amendment.file",
      {
        workflowId: id,
        matterId: "demo-001",
        initiator: "district",
        summary: "Add tutoring",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "amendment.consent",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("requested");
  });

  it("sped teacher attempts respond — denied (case_manager/admin only)", async () => {
    const id = "amend-deny-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "amendment.file",
      {
        workflowId: id,
        matterId: "demo-001",
        initiator: "parent",
        summary: "x",
      },
      { actor: PAT.personId, principal: PAT },
    );
    const r = await booted.host.serverActionRegistry.run(
      "amendment.respond",
      { workflowId: id },
      { actor: SAM.personId, principal: SAM },
    );
    expect(r.ok).toBe(false);
  });
});
