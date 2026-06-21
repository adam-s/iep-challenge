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
  DISABILITY_CATEGORIES,
  ELIGIBILITY_MACHINE_ID,
  type DisabilityCategory,
  type EligibilityContext,
  type EligibilityEvent,
} from "./eligibilityFlow.js";

const storeBinding = createSnapshotStoreBinding("eligibility");
export const bindEligibilityStore = storeBinding.bind;

const DEPS = { workflows: workflowApiRef } as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof DEPS>>;

const flow = defineFlow<EligibilityContext, EligibilityEvent>(
  {
    machineId: ELIGIBILITY_MACHINE_ID,
    workflowType: "eligibility",
    initialState: "pending",
    hydrate: (row: Workflow) => {
      const meta = row.metadata as Readonly<Record<string, unknown>>;
      return {
        evaluationWorkflowId:
          typeof meta["evaluationWorkflowId"] === "string"
            ? meta["evaluationWorkflowId"]
            : undefined,
      };
    },
    mirror: (snap) => {
      const metadata: Record<string, unknown> = {};
      if (snap.convenedAt !== undefined) metadata["convenedAt"] = snap.convenedAt;
      if (snap.determinedAt !== undefined) {
        metadata["determinedAt"] = snap.determinedAt;
      }
      if (snap.category !== undefined) metadata["category"] = snap.category;
      if (snap.basis !== undefined) metadata["basis"] = snap.basis;
      if (snap.withdrawnAt !== undefined) {
        metadata["withdrawnAt"] = snap.withdrawnAt;
      }
      return { metadata };
    },
  },
  storeBinding,
);

async function advance(workflowId: string, event: EligibilityEvent, ctx: Ctx) {
  const r = await flow.advance(workflowId, event, ctx);
  if (r.fromState === r.toState) {
    throw new Error(
      `eligibility: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
    );
  }
  return { fromState: r.fromState, toState: r.toState };
}

export interface OpenEligibilityInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly evaluationWorkflowId?: string;
}

export const openAction = defineServerAction<
  OpenEligibilityInput,
  { readonly workflowId: string },
  typeof DEPS
>({
  name: "open",
  policy: "eligibility.open",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "eligibility.open");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    const evaluationWorkflowId = r["evaluationWorkflowId"];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("eligibility.open: matterId required");
    }
    return {
      workflowId,
      matterId,
      ...(typeof evaluationWorkflowId === "string" &&
      evaluationWorkflowId.length > 0
        ? { evaluationWorkflowId }
        : {}),
    };
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    const meta: Record<string, unknown> = {};
    if (input.evaluationWorkflowId !== undefined) {
      meta["evaluationWorkflowId"] = input.evaluationWorkflowId;
    }
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "eligibility",
      machineId: ELIGIBILITY_MACHINE_ID,
      state: "pending",
      requiredRoles: [],
      metadata: meta,
    });
    return { workflowId: input.workflowId };
  },
});

export const conveneAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "convene",
  policy: "eligibility.convene",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "eligibility.convene");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "eligibility.convene") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "convene", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface DetermineEligibleInput {
  readonly workflowId: string;
  readonly category: DisabilityCategory;
  readonly basis: string;
}

export const determineEligibleAction = defineServerAction<
  DetermineEligibleInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "determineEligible",
  policy: "eligibility.determineEligible",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "eligibility.determineEligible");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "eligibility.determineEligible");
    const r = raw as Record<string, unknown>;
    const category = r["category"];
    const basis = r["basis"];
    if (
      typeof category !== "string" ||
      !DISABILITY_CATEGORIES.includes(category as DisabilityCategory)
    ) {
      throw new Error(
        `eligibility.determineEligible: category must be one of ${DISABILITY_CATEGORIES.join(" / ")}`,
      );
    }
    if (typeof basis !== "string" || basis.trim().length === 0) {
      throw new Error("eligibility.determineEligible: basis required");
    }
    return {
      workflowId,
      category: category as DisabilityCategory,
      basis: basis.trim(),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "determine_eligible",
        at: new Date().toISOString(),
        category: input.category,
        basis: input.basis,
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface DetermineNotEligibleInput {
  readonly workflowId: string;
  readonly basis: string;
}

export const determineNotEligibleAction = defineServerAction<
  DetermineNotEligibleInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "determineNotEligible",
  policy: "eligibility.determineNotEligible",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "eligibility.determineNotEligible");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(
      raw,
      "eligibility.determineNotEligible",
    );
    const r = raw as Record<string, unknown>;
    const basis = r["basis"];
    if (typeof basis !== "string" || basis.trim().length === 0) {
      throw new Error("eligibility.determineNotEligible: basis required");
    }
    return { workflowId, basis: basis.trim() };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "determine_not_eligible",
        at: new Date().toISOString(),
        basis: input.basis,
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export const withdrawAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "withdraw",
  policy: "eligibility.withdraw",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "eligibility.withdraw");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "eligibility.withdraw") };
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
