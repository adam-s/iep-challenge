import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import manifestationPlugin from "@plugin/plugin-manifestation";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import workflowPlugin from "@plugin/plugin-workflow";

const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const PAT: AccessPrincipal = { personId: "pat-rivera", kind: "family" };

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
      manifestationPlugin,
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, workflows: host.apiRegistry.get(workflowApiRef) };
}

describe("manifestation determination review", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  it("trigger → schedule → convene → IS manifestation (relatedness prong YES)", async () => {
    const id = "mdr-" + Math.random().toString(36).slice(2, 8);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "suspension_over_10_days",
        incidentDate: "2026-05-15",
        summary: "Verbal outburst in math; admin proposed 11-day suspension.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(booted.workflows.getWorkflow(id)?.state).toBe("triggered");

    await booted.host.serverActionRegistry.run(
      "manifestation.scheduleMeeting",
      { workflowId: id, scheduledFor: "2026-05-22" },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(booted.workflows.getWorkflow(id)?.state).toBe("scheduled");

    await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_review");

    const det = await booted.host.serverActionRegistry.run(
      "manifestation.determineIsManifestation",
      {
        workflowId: id,
        relatednessIsManifestation: true,
        implementationFailureCausedIt: false,
        relatednessBasis:
          "Outburst stems directly from emotional-regulation deficits documented in eligibility (ED).",
        implementationBasis: "IEP supports were in place and being delivered.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(det.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("is_manifestation");
    const meta = booted.workflows.getWorkflow(id)?.metadata as
      | Record<string, unknown>
      | undefined;
    expect(meta?.["relatednessIsManifestation"]).toBe(true);
    expect(meta?.["implementationFailureCausedIt"]).toBe(false);
    expect(meta?.["disciplineKind"]).toBe("suspension_over_10_days");
  });

  it("IS manifestation via the implementation-failure prong alone (§300.530(e)(2), relatedness NO)", async () => {
    // The second, independent §300.530(e) prong: even when the conduct is
    // NOT related to the disability, a failure to implement the IEP makes
    // it a manifestation. Previously untested — a regression dropping the
    // implementationFailureCausedIt disjunct would have stayed green.
    const id = "mdr-impl-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "suspension_over_10_days",
        incidentDate: "2026-05-15",
        summary: "Incident during a period when the IEP's BIP was not in place.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.scheduleMeeting",
      { workflowId: id, scheduledFor: "2026-05-22" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );

    const det = await booted.host.serverActionRegistry.run(
      "manifestation.determineIsManifestation",
      {
        workflowId: id,
        relatednessIsManifestation: false,
        implementationFailureCausedIt: true,
        relatednessBasis: "Conduct not directly related to the disability.",
        implementationBasis:
          "The IEP's behavior intervention plan was not being implemented at the time of the incident.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(det.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("is_manifestation");
    const meta = booted.workflows.getWorkflow(id)?.metadata as
      | Record<string, unknown>
      | undefined;
    expect(meta?.["relatednessIsManifestation"]).toBe(false);
    expect(meta?.["implementationFailureCausedIt"]).toBe(true);
  });

  it("is_manifestation determination with BOTH prongs NO is refused (guard)", async () => {
    const id = "mdr-bad-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "suspension_over_10_days",
        incidentDate: "2026-05-15",
        summary: "x",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.scheduleMeeting",
      { workflowId: id, scheduledFor: "2026-05-22" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );

    // Both prongs NO → use the determine_not_manifestation event instead.
    const r = await booted.host.serverActionRegistry.run(
      "manifestation.determineIsManifestation",
      {
        workflowId: id,
        relatednessIsManifestation: false,
        implementationFailureCausedIt: false,
        relatednessBasis: "no relation",
        implementationBasis: "iep delivered",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_review");
  });

  it("NOT a manifestation: both prongs NO → not_manifestation final", async () => {
    const id = "mdr-no-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "weapon_drugs_serious_injury",
        incidentDate: "2026-05-15",
        summary: "x",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.scheduleMeeting",
      { workflowId: id, scheduledFor: "2026-05-22" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "manifestation.determineNotManifestation",
      {
        workflowId: id,
        relatednessBasis: "Conduct unrelated to documented disability.",
        implementationBasis: "Services delivered with fidelity per service log.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("not_manifestation");
  });

  it("cannot convene before schedule (machine ordering)", async () => {
    const id = "mdr-ord-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "other",
        incidentDate: "2026-05-15",
        summary: "x",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("triggered");
  });

  it("parent cannot determine manifestation alone (qualified team only)", async () => {
    const id = "mdr-pol-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "manifestation.trigger",
      {
        workflowId: id,
        matterId: "demo-001",
        disciplineKind: "pattern_of_removals",
        incidentDate: "2026-05-15",
        summary: "x",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.scheduleMeeting",
      { workflowId: id, scheduledFor: "2026-05-22" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "manifestation.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "manifestation.determineIsManifestation",
      {
        workflowId: id,
        relatednessIsManifestation: true,
        implementationFailureCausedIt: false,
        relatednessBasis: "x",
        implementationBasis: "x",
      },
      { actor: PAT.personId, principal: PAT },
    );
    expect(r.ok).toBe(false);
  });
});
