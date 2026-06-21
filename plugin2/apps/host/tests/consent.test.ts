import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import consentPlugin from "@plugin/plugin-consent";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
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
      iepPlugin,
      consentPlugin,
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, workflows: host.apiRegistry.get(workflowApiRef) };
}

describe("consent workflow", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  it("LEA requests → parent grants → parent revokes", async () => {
    const id = "consent-" + Math.random().toString(36).slice(2, 8);
    const req = await booted.host.serverActionRegistry.run(
      "consent.request",
      {
        workflowId: id,
        matterId: "demo-001",
        purpose: "initial_evaluation",
        summary: "Initial evaluation in reading and math.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(req.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("requested");

    const grant = await booted.host.serverActionRegistry.run(
      "consent.grant",
      { workflowId: id },
      { actor: PAT.personId, principal: PAT },
    );
    expect(grant.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("granted");
    const grantedMeta = booted.workflows.getWorkflow(id)?.metadata as
      | Record<string, unknown>
      | undefined;
    expect(grantedMeta?.["grantedAt"]).toBeTypeOf("string");
    expect(grantedMeta?.["responderPartyId"]).toBe(PAT.personId);

    const revoke = await booted.host.serverActionRegistry.run(
      "consent.revoke",
      { workflowId: id },
      { actor: PAT.personId, principal: PAT },
    );
    expect(revoke.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("revoked");
  });

  it("parent refuses — no further events accepted (refused is final)", async () => {
    const id = "consent-r-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "consent.request",
      {
        workflowId: id,
        matterId: "demo-001",
        purpose: "reevaluation",
        summary: "Three-year reevaluation.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const refuse = await booted.host.serverActionRegistry.run(
      "consent.refuse",
      { workflowId: id },
      { actor: PAT.personId, principal: PAT },
    );
    expect(refuse.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("refused");

    // No transition out of refused.
    const tryRevoke = await booted.host.serverActionRegistry.run(
      "consent.revoke",
      { workflowId: id },
      { actor: PAT.personId, principal: PAT },
    );
    expect(tryRevoke.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("refused");
  });

  it("revoke before grant is refused by the machine", async () => {
    const id = "consent-bad-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "consent.request",
      {
        workflowId: id,
        matterId: "demo-001",
        purpose: "initial_placement",
        summary: "Initial placement in resource room.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "consent.revoke",
      { workflowId: id },
      { actor: PAT.personId, principal: PAT },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("requested");
  });

  it("case manager cannot grant on the parent's behalf (policy denies)", async () => {
    const id = "consent-pol-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "consent.request",
      {
        workflowId: id,
        matterId: "demo-001",
        purpose: "release_of_records",
        summary: "Records transfer to new district.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "consent.grant",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("requested");
  });

  it("SPED teacher cannot request consent (case_manager/admin only)", async () => {
    const r = await booted.host.serverActionRegistry.run(
      "consent.request",
      {
        workflowId: "consent-deny",
        matterId: "demo-001",
        purpose: "other",
        summary: "x",
      },
      { actor: SAM.personId, principal: SAM },
    );
    expect(r.ok).toBe(false);
  });
});
