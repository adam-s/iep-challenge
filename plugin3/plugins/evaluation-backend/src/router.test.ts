/**
 * The evaluation/REED FLOW over a real boot. Covers the happy pipeline
 * (propose → reed → consent → testing → report → handoff), the §300.305 skip-REED
 * initial-only floor, and the evaluation→eligibility SPAWN on handoff (an
 * eligibility workflow row appears, back-linked to the evaluation).
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { coreServices, type DeadlinesService } from "@keystone/backend-plugin-api";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import {
  directoryServiceFactory,
  directoryServiceRef,
  type DirectoryService,
} from "@keystone/plugin-directory-backend";
import { workflowServiceFactory, workflowServiceRef, type WorkflowService } from "@keystone/plugin-workflow-backend";
import { evaluationBackendPlugin, type EvaluationRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const evaluator = { id: "priya", kind: "evaluator" };
const parent = { id: "pat", kind: "family" };

async function boot(): Promise<{ t: TestBackend; workflows: WorkflowService; deadlines: DeadlinesService }> {
  let dir: DirectoryService | undefined;
  let wf: WorkflowService | undefined;
  let dl: DeadlinesService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, workflows: workflowServiceRef, deadlines: coreServices.deadlines },
        init: ({ directory, workflows, deadlines }) => {
          dir = directory;
          wf = workflows;
          dl = deadlines;
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, evaluationBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.EVALUATES, subject: "priya", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return { t, workflows: wf!, deadlines: dl! };
}

describe("evaluation/REED FLOW — full chain over a real boot", () => {
  it("propose → reed → consent → testing → report → handoff (spawns eligibility)", async () => {
    const { t, workflows } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    const psych = t.client<EvaluationRouter>("evaluation", evaluator);
    const family = t.client<EvaluationRouter>("evaluation", parent);
    try {
      const proposed = await staff.propose.mutate({ matterId: M, kind: "reevaluation", summary: "triennial" });
      expect(proposed.state).toBe("proposed");
      const id = proposed.id;

      // family can't propose/start; reeval can't skip REED (initial-only floor)
      await expect(family.startReed.mutate({ workflowId: id })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      await expect(staff.skipReed.mutate({ workflowId: id })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });

      await staff.startReed.mutate({ workflowId: id });
      await staff.completeReed.mutate({ workflowId: id, note: "more data needed" });
      // the parent mirrors their consent decision
      await family.consentGranted.mutate({ workflowId: id });
      // the evaluator submits the report
      const reported = await psych.submitReport.mutate({ workflowId: id, summary: "WISC-V administered" });
      expect(reported.state).toBe("report_ready");

      // handoff spawns the eligibility workflow row, back-linked
      const eligId = "elig-1";
      const handed = await staff.handOffToEligibility.mutate({ workflowId: id, eligibilityWorkflowId: eligId });
      expect(handed.state).toBe("eligibility_handoff");
      expect(handed.handedOffEligibilityWorkflowId).toBe(eligId);

      const spawned = workflows.getWorkflow(eligId);
      expect(spawned?.type).toBe("eligibility");
      expect(spawned?.state).toBe("pending");
      expect(spawned?.metadata["evaluationWorkflowId"]).toBe(id);
    } finally {
      await t.stop();
    }
  });

  it("handoff to a colliding non-eligibility id is rejected (CONFLICT), rolling back the handoff", async () => {
    const { t, workflows } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    try {
      const { id } = await staff.propose.mutate({ matterId: M, kind: "initial", summary: "s" });
      await staff.skipReed.mutate({ workflowId: id });
      await staff.consentGranted.mutate({ workflowId: id });
      await staff.submitReport.mutate({ workflowId: id });
      // Hand off using the EVALUATION's own id (a non-eligibility collision).
      await expect(
        staff.handOffToEligibility.mutate({ workflowId: id, eligibilityWorkflowId: id }),
      ).rejects.toMatchObject({ data: { code: "CONFLICT" } });
      // Rolled back: the evaluation is still report_ready, not handed off.
      expect(workflows.getWorkflow(id)?.state).toBe("report_ready");
    } finally {
      await t.stop();
    }
  });

  it("initial evaluation may skip REED straight to consent_pending", async () => {
    const { t } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    try {
      const { id } = await staff.propose.mutate({ matterId: M, kind: "initial", summary: "first eval" });
      const skipped = await staff.skipReed.mutate({ workflowId: id });
      expect(skipped.state).toBe("consent_pending");
    } finally {
      await t.stop();
    }
  });

  it("§300.305(d): reed_in_progress can determine no additional data needed (terminal)", async () => {
    const { t } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    try {
      const { id } = await staff.propose.mutate({ matterId: M, kind: "reevaluation", summary: "s" });
      await staff.startReed.mutate({ workflowId: id });
      const done = await staff.determineNoMoreData.mutate({ workflowId: id, note: "existing data sufficient" });
      expect(done.state).toBe("no_additional_data_needed");
    } finally {
      await t.stop();
    }
  });

  it("propose publishes the shared workflow signal (matter-wide views refetch live)", async () => {
    // Regression: a two-tab/live test caught propose NOT signalling — the State-timeline
    // tree + Change-tab journey didn't update until reload. advance() publishes; propose must too.
    const { t } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    try {
      const res = await t.backend.app.fetch(new Request("http://x/api/events?topics=workflow/changed"));
      const reader = res.body?.getReader();
      if (reader === undefined) throw new Error("no SSE body");
      await readSSEUntil(reader, "event: ready");
      await staff.propose.mutate({ matterId: M, kind: "initial", summary: "Reading concerns" });
      const frame = await readSSEUntil(reader, "event: workflow/changed");
      expect(frame).toContain("workflow/changed");
    } finally {
      await t.stop();
    }
  });
});

/** Read an SSE body stream until `marker` appears (or time out); returns the buffer. */
async function readSSEUntil(reader: ReadableStreamDefaultReader<Uint8Array>, marker: string, budgetMs = 3000): Promise<string> {
  const decoder = new TextDecoder();
  let buf = "";
  const start = performance.now();
  while (performance.now() - start < budgetMs) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    if (buf.includes(marker)) return buf;
  }
  throw new Error(`SSE: never saw "${marker}"; got: ${buf}`);
}

describe("the §300.301(c) evaluation-completion clock", () => {
  it("consent arms the 60-day clock; the report satisfies it", async () => {
    const { t, deadlines } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    const psych = t.client<EvaluationRouter>("evaluation", evaluator);
    const family = t.client<EvaluationRouter>("evaluation", parent);
    try {
      const proposed = await staff.propose.mutate({ matterId: M, kind: "reevaluation", summary: "triennial" });
      await staff.startReed.mutate({ workflowId: proposed.id });
      await staff.completeReed.mutate({ workflowId: proposed.id });
      expect(deadlines.listForTargets([proposed.id])).toHaveLength(0); // not armed pre-consent
      await family.consentGranted.mutate({ workflowId: proposed.id });
      const armed = deadlines.listForTargets([proposed.id]);
      expect(armed).toHaveLength(1);
      expect(armed[0]).toMatchObject({ clockId: "report", channel: "evaluation", satisfiedAt: null });
      expect(armed[0]?.notice).toMatchObject({ visibility: "family", title: "Evaluation past due" });
      await psych.submitReport.mutate({ workflowId: proposed.id, summary: "WISC-V administered" });
      expect(deadlines.listForTargets([proposed.id])[0]?.satisfiedAt).not.toBeNull();
    } finally {
      await t.stop();
    }
  });

  it("withdrawing the evaluation satisfies the clock (no orphan lapse)", async () => {
    const { t, deadlines } = await boot();
    const staff = t.client<EvaluationRouter>("evaluation", cm);
    const family = t.client<EvaluationRouter>("evaluation", parent);
    try {
      const proposed = await staff.propose.mutate({ matterId: M, kind: "reevaluation", summary: "triennial" });
      await staff.startReed.mutate({ workflowId: proposed.id });
      await staff.completeReed.mutate({ workflowId: proposed.id });
      await family.consentGranted.mutate({ workflowId: proposed.id });
      await staff.withdraw.mutate({ workflowId: proposed.id });
      expect(deadlines.listForTargets([proposed.id])[0]?.satisfiedAt).not.toBeNull();
    } finally {
      await t.stop();
    }
  });
});
