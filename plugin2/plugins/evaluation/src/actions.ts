import { defineServerAction } from "@plugin/core";
import type { ResolvedDeps, ServerActionContext } from "@plugin/core";
import { createSnapshotStoreBinding } from "@plugin/runtime";
import {
  defineFlow,
  requireWorkflowId,
  workflowApiRef,
  workflowTarget,
  type Workflow,
  type WorkflowApi,
} from "@plugin/workflow";

import {
  EVALUATION_MACHINE_ID,
  type EvaluationContext,
  type EvaluationEvent,
  type EvaluationKind,
} from "./evaluationFlow.js";

const storeBinding = createSnapshotStoreBinding("evaluation");
export const bindEvaluationStore = storeBinding.bind;

const DEPS = { workflows: workflowApiRef } as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof DEPS>>;

const MIRRORED_KEYS = [
  "reedStartedAt",
  "reedCompletedAt",
  "consentRequestedAt",
  "consentGrantedAt",
  "consentRefusedAt",
  "testingStartedAt",
  "reportReadyAt",
  "handedOffToEligibilityAt",
  "handedOffEligibilityWorkflowId",
  "consentWorkflowId",
  "withdrawnAt",
  "reedNote",
  "reportSummary",
] as const satisfies readonly (keyof EvaluationContext)[];

const flow = defineFlow<EvaluationContext, EvaluationEvent>(
  {
    machineId: EVALUATION_MACHINE_ID,
    workflowType: "evaluation",
    initialState: "proposed",
    hydrate: (row: Workflow) => {
      const meta = row.metadata as Readonly<Record<string, unknown>>;
      return {
        kind:
          meta["kind"] === "reevaluation" || meta["kind"] === "initial"
            ? (meta["kind"] as EvaluationKind)
            : "initial",
        summary: typeof meta["summary"] === "string" ? meta["summary"] : "",
        proposedAt: row.createdAt,
      };
    },
    mirror: (snap) => {
      const metadata: Record<string, unknown> = {};
      for (const k of MIRRORED_KEYS) {
        const v = snap[k];
        if (v !== undefined) metadata[k] = v;
      }
      return { metadata };
    },
  },
  storeBinding,
);

async function advance(workflowId: string, event: EvaluationEvent, ctx: Ctx) {
  const r = await flow.advance(workflowId, event, ctx);
  if (r.fromState === r.toState) {
    throw new Error(
      `evaluation: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
    );
  }
  return { fromState: r.fromState, toState: r.toState };
}


export interface ProposeEvaluationInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly kind: EvaluationKind;
  readonly summary: string;
}

export const proposeAction = defineServerAction<
  ProposeEvaluationInput,
  { readonly workflowId: string },
  typeof DEPS
>({
  name: "propose",
  policy: "evaluation.propose",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.propose");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    const kind = r["kind"];
    const summary = r["summary"];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("evaluation.propose: matterId required");
    }
    if (kind !== "initial" && kind !== "reevaluation") {
      throw new Error(
        "evaluation.propose: kind must be initial / reevaluation",
      );
    }
    if (typeof summary !== "string" || summary.trim().length === 0) {
      throw new Error("evaluation.propose: summary required");
    }
    return { workflowId, matterId, kind, summary: summary.trim() };
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "evaluation",
      machineId: EVALUATION_MACHINE_ID,
      state: "proposed",
      requiredRoles: [],
      metadata: { kind: input.kind, summary: input.summary },
    });
    return { workflowId: input.workflowId };
  },
});

export const startReedAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "startReed",
  policy: "evaluation.startReed",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.startReed");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "evaluation.startReed") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "start_reed", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface SkipReedInput {
  readonly workflowId: string;
  readonly consentWorkflowId?: string;
}

export const skipReedAction = defineServerAction<
  SkipReedInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "skipReed",
  policy: "evaluation.skipReed",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.skipReed");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.skipReed");
    const r = raw as Record<string, unknown>;
    const cwf = r["consentWorkflowId"];
    return {
      workflowId,
      ...(typeof cwf === "string" && cwf.length > 0
        ? { consentWorkflowId: cwf }
        : {}),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "skip_reed",
        at: new Date().toISOString(),
        ...(input.consentWorkflowId !== undefined
          ? { consentWorkflowId: input.consentWorkflowId }
          : {}),
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface CompleteReedInput {
  readonly workflowId: string;
  readonly note?: string;
  readonly consentWorkflowId?: string;
}

export const completeReedAction = defineServerAction<
  CompleteReedInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "completeReed",
  policy: "evaluation.completeReed",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.completeReed");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.completeReed");
    const r = raw as Record<string, unknown>;
    const note = r["note"];
    const cwf = r["consentWorkflowId"];
    return {
      workflowId,
      ...(typeof note === "string" && note.length > 0 ? { note } : {}),
      ...(typeof cwf === "string" && cwf.length > 0
        ? { consentWorkflowId: cwf }
        : {}),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "complete_reed",
        at: new Date().toISOString(),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.consentWorkflowId !== undefined
          ? { consentWorkflowId: input.consentWorkflowId }
          : {}),
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface DetermineNoMoreDataInput {
  readonly workflowId: string;
  readonly note?: string;
}

export const determineNoMoreDataAction = defineServerAction<
  DetermineNoMoreDataInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "determineNoMoreData",
  policy: "evaluation.determineNoMoreData",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.determineNoMoreData");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.determineNoMoreData");
    const r = raw as Record<string, unknown>;
    const note = r["note"];
    return {
      workflowId,
      ...(typeof note === "string" && note.length > 0 ? { note } : {}),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "determine_no_more_data",
        at: new Date().toISOString(),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export const consentGrantedAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "consentGranted",
  policy: "evaluation.consentGranted",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.consentGranted");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "evaluation.consentGranted") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "consent_granted", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});

export const consentRefusedAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "consentRefused",
  policy: "evaluation.consentRefused",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.consentRefused");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "evaluation.consentRefused") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "consent_refused", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface SubmitReportInput {
  readonly workflowId: string;
  readonly summary?: string;
}

export const submitReportAction = defineServerAction<
  SubmitReportInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "submitReport",
  policy: "evaluation.submitReport",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.submitReport");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.submitReport");
    const r = raw as Record<string, unknown>;
    const summary = r["summary"];
    return {
      workflowId,
      ...(typeof summary === "string" && summary.trim().length > 0
        ? { summary: summary.trim() }
        : {}),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "submit_report",
        at: new Date().toISOString(),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface HandOffToEligibilityInput {
  readonly workflowId: string;
  readonly eligibilityWorkflowId: string;
}

export const handOffToEligibilityAction = defineServerAction<
  HandOffToEligibilityInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "handOffToEligibility",
  policy: "evaluation.handOffToEligibility",
  targetShape: {
    workflowId: "string",
    eligibilityWorkflowId: "string",
    matterId: "string",
  },
  deps: DEPS,
  async normalize(input, ctx) {
    return {
      ...workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.handOffToEligibility"),
      eligibilityWorkflowId: input.eligibilityWorkflowId,
    };
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "evaluation.handOffToEligibility");
    const r = raw as Record<string, unknown>;
    const eligibilityWorkflowId = r["eligibilityWorkflowId"];
    if (
      typeof eligibilityWorkflowId !== "string" ||
      eligibilityWorkflowId.length === 0
    ) {
      throw new Error(
        "evaluation.handOffToEligibility: eligibilityWorkflowId required",
      );
    }
    return { workflowId, eligibilityWorkflowId };
  },
  async handler(input, ctx) {
    // Advance the evaluation FIRST. The hand_off_to_eligibility transition
    // is only valid in report_ready; the machine guard is the source-state
    // check. Doing it before we create anything means a stale page, a
    // double-submit, or a withdrawn/wrong-state evaluation throws here and
    // leaves NO dangling eligibility workflow. (Previously eligibility.open
    // ran first, so a failed advance orphaned a freshly-created eligibility
    // workflow on the matter.)
    const r = await advance(
      input.workflowId,
      {
        type: "hand_off_to_eligibility",
        at: new Date().toISOString(),
        eligibilityWorkflowId: input.eligibilityWorkflowId,
      },
      ctx,
    );
    // Only once the hand-off has committed do we spawn the eligibility
    // determination the team acts on. Idempotent: if the caller already
    // opened it, reuse it. The back-link (evaluationWorkflowId) lets the
    // eligibility surface cite the report it was handed. eligibility.open
    // inherits this handler's principal (case_manager/admin), which its own
    // policy also requires.
    const existing = ctx.deps.workflows.getWorkflow(
      input.eligibilityWorkflowId,
    );
    if (existing === undefined) {
      const wf = ctx.deps.workflows.getWorkflow(input.workflowId);
      const opened = await ctx.actions.run("eligibility.open", {
        workflowId: input.eligibilityWorkflowId,
        matterId: wf?.matterId ?? "",
        evaluationWorkflowId: input.workflowId,
      });
      if (!opened.ok) {
        throw new Error(
          `evaluation.handOffToEligibility: could not open eligibility workflow: ${opened.error}`,
        );
      }
    }
    return { toState: r.toState };
  },
});

export const withdrawAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "withdraw",
  policy: "evaluation.withdraw",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "evaluation.withdraw");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "evaluation.withdraw") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "withdraw", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});
