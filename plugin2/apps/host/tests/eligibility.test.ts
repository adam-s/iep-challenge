import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import eligibilityPlugin from "@plugin/plugin-eligibility";
import evaluationPlugin from "@plugin/plugin-evaluation";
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
      eligibilityPlugin,
      evaluationPlugin,
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, workflows: host.apiRegistry.get(workflowApiRef) };
}

describe("eligibility workflow", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
  });

  it("open → convene → determine_eligible (SLD)", async () => {
    const id = "elig-" + Math.random().toString(36).slice(2, 8);
    await booted.host.serverActionRegistry.run(
      "eligibility.open",
      {
        workflowId: id,
        matterId: "demo-001",
        evaluationWorkflowId: "eval-paired",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(booted.workflows.getWorkflow(id)?.state).toBe("pending");

    await booted.host.serverActionRegistry.run(
      "eligibility.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_meeting");

    const det = await booted.host.serverActionRegistry.run(
      "eligibility.determineEligible",
      {
        workflowId: id,
        category: "specific_learning_disability",
        basis: "Pattern of strengths and weaknesses; adverse educational impact.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(det.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("eligible");
    const meta = booted.workflows.getWorkflow(id)?.metadata as
      | Record<string, unknown>
      | undefined;
    expect(meta?.["category"]).toBe("specific_learning_disability");
    expect(meta?.["evaluationWorkflowId"]).toBe("eval-paired");
  });

  it("open → convene → determine_not_eligible (final, with basis)", async () => {
    const id = "elig-no-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "eligibility.open",
      { workflowId: id, matterId: "demo-001" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "eligibility.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "eligibility.determineNotEligible",
      {
        workflowId: id,
        basis: "No adverse educational impact; supports met via 504 plan.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("not_eligible");
  });

  it("cannot determine before convene (machine ordering)", async () => {
    const id = "elig-bad-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "eligibility.open",
      { workflowId: id, matterId: "demo-001" },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "eligibility.determineEligible",
      {
        workflowId: id,
        category: "autism",
        basis: "x",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("pending");
  });

  it("invalid disability category rejected by validator", async () => {
    const id = "elig-cat-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "eligibility.open",
      { workflowId: id, matterId: "demo-001" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "eligibility.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "eligibility.determineEligible",
      { workflowId: id, category: "made_up", basis: "x" },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_meeting");
  });

  it("parent cannot determine eligibility alone (policy: qualified staff)", async () => {
    const id = "elig-pol-" + Math.random().toString(36).slice(2, 6);
    await booted.host.serverActionRegistry.run(
      "eligibility.open",
      { workflowId: id, matterId: "demo-001" },
      { actor: CASEY.personId, principal: CASEY },
    );
    await booted.host.serverActionRegistry.run(
      "eligibility.convene",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    const r = await booted.host.serverActionRegistry.run(
      "eligibility.determineEligible",
      { workflowId: id, category: "autism", basis: "x" },
      { actor: PAT.personId, principal: PAT },
    );
    expect(r.ok).toBe(false);
  });

  it("SPED teacher cannot open eligibility (case_manager/admin only)", async () => {
    const r = await booted.host.serverActionRegistry.run(
      "eligibility.open",
      { workflowId: "elig-deny", matterId: "demo-001" },
      { actor: SAM.personId, principal: SAM },
    );
    expect(r.ok).toBe(false);
  });

  // HANDOFF §3 + §5 #2: handing an evaluation off to eligibility must
  // SPAWN a real eligibility workflow, not stamp a dangling id. Drives
  // an initial eval to report_ready, then hands off, and asserts the
  // eligibility workflow now exists in `pending`, back-linked to the
  // evaluation it came from.
  it("hand-off to eligibility auto-creates the eligibility workflow, back-linked", async () => {
    const run = (name: string, input: object, p: AccessPrincipal) =>
      booted.host.serverActionRegistry.run(name, input, {
        actor: p.personId,
        principal: p,
      });
    const evalId = "eval-handoff";
    const eligId = "elig-spawned";

    expect(
      (
        await run(
          "evaluation.propose",
          {
            workflowId: evalId,
            matterId: "demo-001",
            kind: "initial",
            summary: "Initial eval — parent referral for reading concern.",
          },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    await run("evaluation.skipReed", { workflowId: evalId }, CASEY);
    await run("evaluation.consentGranted", { workflowId: evalId }, CASEY);
    await run(
      "evaluation.submitReport",
      { workflowId: evalId, summary: "Cognitive + academic battery complete." },
      CASEY,
    );
    expect(booted.workflows.getWorkflow(evalId)?.state).toBe("report_ready");

    // Eligibility workflow does not exist before the hand-off.
    expect(booted.workflows.getWorkflow(eligId)).toBeUndefined();

    const handoff = await run(
      "evaluation.handOffToEligibility",
      { workflowId: evalId, eligibilityWorkflowId: eligId },
      CASEY,
    );
    expect(handoff.ok).toBe(true);
    expect(booted.workflows.getWorkflow(evalId)?.state).toBe(
      "eligibility_handoff",
    );

    // The eligibility determination now exists, pending, and cites the
    // evaluation it was handed.
    const elig = booted.workflows.getWorkflow(eligId);
    expect(elig?.type).toBe("eligibility");
    expect(elig?.state).toBe("pending");
    expect(
      (elig?.metadata as Record<string, unknown> | undefined)?.[
        "evaluationWorkflowId"
      ],
    ).toBe(evalId);
  });

  it("hand-off from a non-report_ready evaluation is rejected and orphans no eligibility workflow", async () => {
    const run = (name: string, input: object, p: AccessPrincipal) =>
      booted.host.serverActionRegistry.run(name, input, {
        actor: p.personId,
        principal: p,
      });
    const evalId = "eval-premature";
    const eligId = "elig-orphan";
    // Evaluation sits in `proposed` — hand_off_to_eligibility is only valid
    // in report_ready.
    expect(
      (
        await run(
          "evaluation.propose",
          {
            workflowId: evalId,
            matterId: "demo-001",
            kind: "initial",
            summary: "Initial eval — not yet reported.",
          },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(evalId)?.state).toBe("proposed");

    const handoff = await run(
      "evaluation.handOffToEligibility",
      { workflowId: evalId, eligibilityWorkflowId: eligId },
      CASEY,
    );
    expect(handoff.ok).toBe(false);
    // The advance ran (and was rejected) BEFORE eligibility.open, so no
    // dangling eligibility workflow was created.
    expect(booted.workflows.getWorkflow(eligId)).toBeUndefined();
    // The evaluation is untouched — still proposed, not handed off.
    expect(booted.workflows.getWorkflow(evalId)?.state).toBe("proposed");
  });
});
