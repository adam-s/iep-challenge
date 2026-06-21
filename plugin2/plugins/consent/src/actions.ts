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
  CONSENT_MACHINE_ID,
  type ConsentContext,
  type ConsentEvent,
  type ConsentPurpose,
} from "./consentFlow.js";

const storeBinding = createSnapshotStoreBinding("consent");
export const bindConsentStore = storeBinding.bind;

const DEPS = { workflows: workflowApiRef } as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof DEPS>>;

const flow = defineFlow<ConsentContext, ConsentEvent>(
  {
    machineId: CONSENT_MACHINE_ID,
    workflowType: "consent",
    initialState: "requested",
    hydrate: (row: Workflow) => {
      const meta = row.metadata as Readonly<Record<string, unknown>>;
      return {
        purpose:
          typeof meta["purpose"] === "string"
            ? (meta["purpose"] as ConsentPurpose)
            : "other",
        summary: typeof meta["summary"] === "string" ? meta["summary"] : "",
        sentAt: row.createdAt,
      };
    },
    mirror: (snap) => {
      const metadata: Record<string, unknown> = {};
      if (snap.grantedAt !== undefined) metadata["grantedAt"] = snap.grantedAt;
      if (snap.refusedAt !== undefined) metadata["refusedAt"] = snap.refusedAt;
      if (snap.revokedAt !== undefined) metadata["revokedAt"] = snap.revokedAt;
      if (snap.responderPartyId !== undefined) {
        metadata["responderPartyId"] = snap.responderPartyId;
      }
      return { metadata };
    },
  },
  storeBinding,
);

async function advance(workflowId: string, event: ConsentEvent, ctx: Ctx) {
  const r = await flow.advance(workflowId, event, ctx);
  if (r.fromState === r.toState) {
    throw new Error(
      `consent: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
    );
  }
  return { fromState: r.fromState, toState: r.toState };
}

export interface RequestConsentInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly purpose: ConsentPurpose;
  readonly summary: string;
}

export const requestConsentAction = defineServerAction<
  RequestConsentInput,
  { readonly workflowId: string },
  typeof DEPS
>({
  name: "request",
  policy: "consent.request",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "consent.request");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    const purpose = r["purpose"];
    const summary = r["summary"];
    const validPurposes: readonly ConsentPurpose[] = [
      "initial_evaluation",
      "reevaluation",
      "initial_placement",
      "release_of_records",
      "other",
    ];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("consent.request: matterId required");
    }
    if (
      typeof purpose !== "string" ||
      !validPurposes.includes(purpose as ConsentPurpose)
    ) {
      throw new Error(
        `consent.request: purpose must be one of ${validPurposes.join(" / ")}`,
      );
    }
    if (typeof summary !== "string" || summary.trim().length === 0) {
      throw new Error("consent.request: summary required");
    }
    return {
      workflowId,
      matterId,
      purpose: purpose as ConsentPurpose,
      summary: summary.trim(),
    };
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "consent",
      machineId: CONSENT_MACHINE_ID,
      state: "requested",
      requiredRoles: [],
      metadata: { purpose: input.purpose, summary: input.summary },
    });
    return { workflowId: input.workflowId };
  },
});

function familyAction(name: "grant" | "refuse" | "revoke") {
  return defineServerAction<
    { readonly workflowId: string },
    { readonly toState: string },
    typeof DEPS
  >({
    name,
    policy: `consent.${name}`,
    targetShape: { workflowId: "string", matterId: "string" },
    deps: DEPS,
    async normalize(input, ctx) {
      return workflowTarget(ctx.deps.workflows, input.workflowId, `consent.${name}`);
    },
    validateInput(raw) {
      return { workflowId: requireWorkflowId(raw, `consent.${name}`) };
    },
    async handler(input, ctx) {
      if (ctx.principal === undefined) {
        throw new Error(`consent.${name}: principal required`);
      }
      const r = await advance(
        input.workflowId,
        {
          type: name,
          at: new Date().toISOString(),
          partyId: ctx.principal.personId,
        } as ConsentEvent,
        ctx,
      );
      return { toState: r.toState };
    },
  });
}

export const grantAction = familyAction("grant");
export const refuseAction = familyAction("refuse");
export const revokeAction = familyAction("revoke");
