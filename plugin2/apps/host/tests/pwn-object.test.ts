// PWN objection → amendment-request chain (HANDOFF §3).
//
// §300.503-adjacent: when a parent records an objection to a sent
// PWN, the system surfaces it on the matter's active IEP as an
// iep.amendment_requested audit row (initiator: parent). This test
// locks that sibling effect — the data side of "the parent disagrees,
// so an amendment request is now pending."
//
// NOTE: a dedicated "Pending amendment requests" card on the matter
// overview is NOT yet wired (the overview rebuild is deferred); today
// the request shows in the raw matter activity feed only. This test
// covers the audit emission, not that card.

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { documentApiRef, type DocumentApi } from "@plugin/document";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const PAT: AccessPrincipal = { personId: "pat-rivera", kind: "family" };

// A PWN body with all seven §300.503(b) content elements populated — the
// completeness floor pwn.send now enforces. Tests whose subject is the
// objection chain (not the send gate) use this so the send legitimately
// reaches "sent".
const COMPLETE_PWN_BODY = {
  proposedAction: "Change placement to the resource room for 2 periods/day.",
  reasonForAction: "Reading data shows the current setting is insufficient.",
  evaluationSources: "WIAT-4, curriculum-based measures, teacher reports.",
  proceduralSafeguards: "Procedural-safeguards notice provided; see attached.",
  parentResources: "Parent center contact and an offer to meet were included.",
  alternativesConsidered: "Push-in support was considered and rejected.",
  otherFactors: "None.",
} as const;

interface Booted {
  readonly host: HostInstance;
  readonly docs: DocumentApi;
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
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return {
    host,
    docs: host.apiRegistry.get(documentApiRef),
    workflows: host.apiRegistry.get(workflowApiRef),
  };
}

describe("pwn objection → amendment request", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  const run = (b: Booted, name: string, input: object, p: AccessPrincipal) =>
    b.host.serverActionRegistry.run(name, input, {
      actor: p.personId,
      principal: p,
    });

  it("parent objection on a sent PWN files an iep.amendment_requested row on the matter's IEP", async () => {
    // The active IEP the objection should attach to.
    booted.docs.createDocument({
      id: "iep-obj",
      matterId: "demo-001",
      type: "iep",
      title: "Current IEP",
      profile: {},
      state: "active",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    // A PWN doc + its paired workflow (workflow.id === doc.id).
    booted.docs.createDocument({
      id: "pwn-obj",
      matterId: "demo-001",
      type: "pwn",
      title: "PWN — proposed placement change",
      profile: { ...COMPLETE_PWN_BODY },
      state: "drafted",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    booted.workflows.createWorkflow({
      id: "pwn-obj",
      matterId: "demo-001",
      type: "pwn",
      machineId: "pwn.pwn",
      state: "drafted",
      requiredRoles: [],
      metadata: {},
    });

    // Casey sends; Pat objects.
    expect((await run(booted, "pwn.send", { workflowId: "pwn-obj" }, CASEY)).ok).toBe(
      true,
    );
    expect(booted.workflows.getWorkflow("pwn-obj")?.state).toBe("sent");

    const obj = await run(booted, "pwn.object", { workflowId: "pwn-obj" }, PAT);
    expect(obj.ok).toBe(true);
    expect(booted.workflows.getWorkflow("pwn-obj")?.state).toBe("objected");

    // The sibling effect: an amendment request now sits on the IEP.
    const iepAudit = booted.docs.getAuditForDocument("iep-obj");
    const request = iepAudit.find((r) => r.eventId === "iep.amendment_requested");
    expect(request).toBeDefined();
    const meta = request?.meta as Record<string, unknown> | undefined;
    expect(meta?.["initiator"]).toBe("parent");
    expect(meta?.["source"]).toBe("pwn.objection");
    expect(meta?.["sourcePwnId"]).toBe("pwn-obj");
  });

  it("a case manager cannot object on the parent's behalf (policy: family/student only)", async () => {
    booted.docs.createDocument({
      id: "pwn-cm",
      matterId: "demo-001",
      type: "pwn",
      title: "PWN",
      profile: { ...COMPLETE_PWN_BODY },
      state: "drafted",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    booted.workflows.createWorkflow({
      id: "pwn-cm",
      matterId: "demo-001",
      type: "pwn",
      machineId: "pwn.pwn",
      state: "drafted",
      requiredRoles: [],
      metadata: {},
    });
    await run(booted, "pwn.send", { workflowId: "pwn-cm" }, CASEY);
    const r = await run(booted, "pwn.object", { workflowId: "pwn-cm" }, CASEY);
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow("pwn-cm")?.state).toBe("sent");
  });
});

// §300.503(b): a PWN must contain all seven content elements before it is
// delivered to the parent. The floor is enforced at the send boundary, so a
// blank or partial notice cannot start the parent's response clock without
// telling them what is proposed and why. (This replaces the prior behavior
// where an empty-body PWN sent successfully.)
describe("pwn.send §300.503 completeness floor", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  const run = (b: Booted, name: string, input: object, p: AccessPrincipal) =>
    b.host.serverActionRegistry.run(name, input, {
      actor: p.personId,
      principal: p,
    });

  const draftPwn = (profile: Readonly<Record<string, unknown>>) => {
    booted.docs.createDocument({
      id: "pwn-floor",
      matterId: "demo-001",
      type: "pwn",
      title: "PWN — placement change",
      profile,
      state: "drafted",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    booted.workflows.createWorkflow({
      id: "pwn-floor",
      matterId: "demo-001",
      type: "pwn",
      machineId: "pwn.pwn",
      state: "drafted",
      requiredRoles: [],
      metadata: {},
    });
  };

  it("an empty-body PWN cannot be sent; the workflow stays drafted", async () => {
    draftPwn({});
    const r = await run(booted, "pwn.send", { workflowId: "pwn-floor" }, CASEY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("§300.503");
    // It names the missing statutory elements rather than failing opaquely.
    expect(r.error).toContain("Proposed action");
    expect(r.error).toContain("Basis for action");
    // And the notice was NOT delivered — no half-sent state.
    expect(booted.workflows.getWorkflow("pwn-floor")?.state).toBe("drafted");
  });

  it("a PWN missing a single element is rejected and names that element", async () => {
    const { otherFactors: _omit, ...partial } = COMPLETE_PWN_BODY;
    void _omit;
    draftPwn(partial);
    const r = await run(booted, "pwn.send", { workflowId: "pwn-floor" }, CASEY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("Other relevant factors");
    // The six present elements are not falsely reported missing.
    expect(r.error).not.toContain("Proposed action");
    expect(booted.workflows.getWorkflow("pwn-floor")?.state).toBe("drafted");
  });

  it("whitespace-only content does not satisfy the floor", async () => {
    draftPwn({ ...COMPLETE_PWN_BODY, reasonForAction: "   " });
    const r = await run(booted, "pwn.send", { workflowId: "pwn-floor" }, CASEY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("Basis for action");
  });

  it("a complete PWN sends and reaches the sent state", async () => {
    draftPwn({ ...COMPLETE_PWN_BODY });
    const r = await run(booted, "pwn.send", { workflowId: "pwn-floor" }, CASEY);
    expect(r.ok).toBe(true);
    expect(booted.workflows.getWorkflow("pwn-floor")?.state).toBe("sent");
  });
});
