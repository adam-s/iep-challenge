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
  AMENDMENT_MACHINE_ID,
  type AmendmentContext,
  type AmendmentEvent,
  type Initiator,
} from "./amendmentFlow.js";

const storeBinding = createSnapshotStoreBinding("amendment");
export const bindAmendmentStore = storeBinding.bind;

const DEPS = { workflows: workflowApiRef } as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof DEPS>>;

const flow = defineFlow<AmendmentContext, AmendmentEvent>(
  {
    machineId: AMENDMENT_MACHINE_ID,
    workflowType: "amendment",
    initialState: "requested",
    hydrate: (row: Workflow) => {
      const meta = row.metadata as Readonly<Record<string, unknown>>;
      return {
        initiator:
          typeof meta["initiator"] === "string"
            ? (meta["initiator"] as Initiator)
            : undefined,
        summary: typeof meta["summary"] === "string" ? meta["summary"] : "",
        filedAt: row.createdAt,
      };
    },
    mirror: (snap) => {
      const metadata: Record<string, unknown> = {};
      if (snap.respondedAt !== undefined) {
        metadata["respondedAt"] = snap.respondedAt;
      }
      if (snap.consentedAt !== undefined) {
        metadata["consentedAt"] = snap.consentedAt;
      }
      if (snap.routedAt !== undefined) metadata["routedAt"] = snap.routedAt;
      if (snap.routedToArdWorkflowId !== undefined) {
        metadata["routedToArdWorkflowId"] = snap.routedToArdWorkflowId;
      }
      if (snap.withdrawnAt !== undefined) {
        metadata["withdrawnAt"] = snap.withdrawnAt;
      }
      if (snap.responseNote !== undefined) {
        metadata["responseNote"] = snap.responseNote;
      }
      return { metadata };
    },
  },
  storeBinding,
);

async function advance(workflowId: string, event: AmendmentEvent, ctx: Ctx) {
  const r = await flow.advance(workflowId, event, ctx);
  if (r.fromState === r.toState) {
    throw new Error(
      `amendment: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
    );
  }
  return { fromState: r.fromState, toState: r.toState };
}


export interface FileAmendmentInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly initiator: Initiator;
  readonly summary: string;
}

export const fileAmendmentAction = defineServerAction<
  FileAmendmentInput,
  { readonly workflowId: string },
  typeof DEPS
>({
  name: "file",
  policy: "amendment.file",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "amendment.file");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    const initiator = r["initiator"];
    const summary = r["summary"];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("amendment.file: matterId required");
    }
    if (
      initiator !== "parent" &&
      initiator !== "district" &&
      initiator !== "student"
    ) {
      throw new Error(
        "amendment.file: initiator must be parent / district / student",
      );
    }
    if (
      typeof summary !== "string" ||
      summary.trim().length === 0 ||
      summary.length > 2000
    ) {
      throw new Error(
        "amendment.file: summary required (non-empty, ≤ 2000 chars)",
      );
    }
    return { workflowId, matterId, initiator, summary: summary.trim() };
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "amendment",
      machineId: AMENDMENT_MACHINE_ID,
      state: "requested",
      requiredRoles: [],
      metadata: {
        initiator: input.initiator,
        summary: input.summary,
      },
    });
    return { workflowId: input.workflowId };
  },
});

export const respondAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "respond",
  policy: "amendment.respond",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "amendment.respond");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "amendment.respond") };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      { type: "respond", at: new Date().toISOString() },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface ConsentInput {
  readonly workflowId: string;
  readonly note?: string;
}

export const consentAction = defineServerAction<
  ConsentInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "consent",
  policy: "amendment.consent",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "amendment.consent");
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "amendment.consent");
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
        type: "consent",
        at: new Date().toISOString(),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface RouteToMeetingInput {
  readonly workflowId: string;
  readonly routedToArdWorkflowId: string;
  readonly note?: string;
}

export const routeToMeetingAction = defineServerAction<
  RouteToMeetingInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "routeToMeeting",
  policy: "amendment.routeToMeeting",
  targetShape: {
    workflowId: "string",
    routedToArdWorkflowId: "string",
    matterId: "string",
  },
  deps: DEPS,
  async normalize(input, ctx) {
    return {
      ...workflowTarget(ctx.deps.workflows, input.workflowId, "amendment.routeToMeeting"),
      routedToArdWorkflowId: input.routedToArdWorkflowId,
    };
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "amendment.routeToMeeting");
    const r = raw as Record<string, unknown>;
    const routedToArdWorkflowId = r["routedToArdWorkflowId"];
    if (
      typeof routedToArdWorkflowId !== "string" ||
      routedToArdWorkflowId.length === 0
    ) {
      throw new Error(
        "amendment.routeToMeeting: routedToArdWorkflowId required",
      );
    }
    const note = r["note"];
    return {
      workflowId,
      routedToArdWorkflowId,
      ...(typeof note === "string" && note.length > 0 ? { note } : {}),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "route_to_meeting",
        at: new Date().toISOString(),
        routedToArdWorkflowId: input.routedToArdWorkflowId,
        ...(input.note !== undefined ? { note: input.note } : {}),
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
  policy: "amendment.withdraw",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "amendment.withdraw");
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "amendment.withdraw") };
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
