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
  DISCIPLINE_KINDS,
  MANIFESTATION_MACHINE_ID,
  type DisciplineKind,
  type ManifestationContext,
  type ManifestationEvent,
} from "./manifestationFlow.js";

const storeBinding = createSnapshotStoreBinding("manifestation");
export const bindManifestationStore = storeBinding.bind;

const DEPS = { workflows: workflowApiRef } as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof DEPS>>;

const MIRRORED_KEYS = [
  "scheduledFor",
  "convenedAt",
  "determinedAt",
  "relatednessIsManifestation",
  "implementationFailureCausedIt",
  "relatednessBasis",
  "implementationBasis",
  "withdrawnAt",
] as const satisfies readonly (keyof ManifestationContext)[];

const flow = defineFlow<ManifestationContext, ManifestationEvent>(
  {
    machineId: MANIFESTATION_MACHINE_ID,
    workflowType: "manifestation",
    initialState: "triggered",
    hydrate: (row: Workflow) => {
      const meta = row.metadata as Readonly<Record<string, unknown>>;
      return {
        disciplineKind: DISCIPLINE_KINDS.includes(
          meta["disciplineKind"] as DisciplineKind,
        )
          ? (meta["disciplineKind"] as DisciplineKind)
          : "other",
        incidentDate:
          typeof meta["incidentDate"] === "string"
            ? (meta["incidentDate"] as string)
            : undefined,
        summary: typeof meta["summary"] === "string" ? meta["summary"] : "",
        triggeredAt: row.createdAt,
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

async function advance(workflowId: string, event: ManifestationEvent, ctx: Ctx) {
  const r = await flow.advance(workflowId, event, ctx);
  if (r.fromState === r.toState) {
    throw new Error(
      `manifestation: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
    );
  }
  return { fromState: r.fromState, toState: r.toState };
}

export interface TriggerManifestationInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly disciplineKind: DisciplineKind;
  readonly incidentDate: string;
  readonly summary: string;
}

export const triggerAction = defineServerAction<
  TriggerManifestationInput,
  { readonly workflowId: string },
  typeof DEPS
>({
  name: "trigger",
  policy: "manifestation.trigger",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "manifestation.trigger");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    const disciplineKind = r["disciplineKind"];
    const incidentDate = r["incidentDate"];
    const summary = r["summary"];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("manifestation.trigger: matterId required");
    }
    if (
      typeof disciplineKind !== "string" ||
      !DISCIPLINE_KINDS.includes(disciplineKind as DisciplineKind)
    ) {
      throw new Error(
        `manifestation.trigger: disciplineKind must be one of ${DISCIPLINE_KINDS.join(" / ")}`,
      );
    }
    if (typeof incidentDate !== "string" || incidentDate.length === 0) {
      throw new Error("manifestation.trigger: incidentDate required");
    }
    if (typeof summary !== "string" || summary.trim().length === 0) {
      throw new Error("manifestation.trigger: summary required");
    }
    return {
      workflowId,
      matterId,
      disciplineKind: disciplineKind as DisciplineKind,
      incidentDate,
      summary: summary.trim(),
    };
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "manifestation",
      machineId: MANIFESTATION_MACHINE_ID,
      state: "triggered",
      requiredRoles: [],
      metadata: {
        disciplineKind: input.disciplineKind,
        incidentDate: input.incidentDate,
        summary: input.summary,
      },
    });
    return { workflowId: input.workflowId };
  },
});

export interface ScheduleMeetingInput {
  readonly workflowId: string;
  readonly scheduledFor: string;
}

export const scheduleMeetingAction = defineServerAction<
  ScheduleMeetingInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "scheduleMeeting",
  policy: "manifestation.scheduleMeeting",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "manifestation.scheduleMeeting",
    );
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "manifestation.scheduleMeeting");
    const r = raw as Record<string, unknown>;
    const scheduledFor = r["scheduledFor"];
    if (typeof scheduledFor !== "string" || scheduledFor.length === 0) {
      throw new Error("manifestation.scheduleMeeting: scheduledFor required");
    }
    return { workflowId, scheduledFor };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "schedule_meeting",
        at: new Date().toISOString(),
        scheduledFor: input.scheduledFor,
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export const conveneAction = defineServerAction<
  { readonly workflowId: string },
  { readonly toState: string },
  typeof DEPS
>({
  name: "convene",
  policy: "manifestation.convene",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "manifestation.convene",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "manifestation.convene") };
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

export interface DetermineIsManifestationInput {
  readonly workflowId: string;
  readonly relatednessIsManifestation: boolean;
  readonly implementationFailureCausedIt: boolean;
  readonly relatednessBasis: string;
  readonly implementationBasis: string;
}

export const determineIsManifestationAction = defineServerAction<
  DetermineIsManifestationInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "determineIsManifestation",
  policy: "manifestation.determineIsManifestation",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "manifestation.determineIsManifestation",
    );
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(
      raw,
      "manifestation.determineIsManifestation",
    );
    const r = raw as Record<string, unknown>;
    const relatednessIsManifestation = r["relatednessIsManifestation"];
    const implementationFailureCausedIt = r["implementationFailureCausedIt"];
    const relatednessBasis = r["relatednessBasis"];
    const implementationBasis = r["implementationBasis"];
    if (typeof relatednessIsManifestation !== "boolean") {
      throw new Error(
        "manifestation.determineIsManifestation: relatednessIsManifestation must be boolean",
      );
    }
    if (typeof implementationFailureCausedIt !== "boolean") {
      throw new Error(
        "manifestation.determineIsManifestation: implementationFailureCausedIt must be boolean",
      );
    }
    if (
      typeof relatednessBasis !== "string" ||
      relatednessBasis.trim().length === 0
    ) {
      throw new Error(
        "manifestation.determineIsManifestation: relatednessBasis required",
      );
    }
    if (
      typeof implementationBasis !== "string" ||
      implementationBasis.trim().length === 0
    ) {
      throw new Error(
        "manifestation.determineIsManifestation: implementationBasis required",
      );
    }
    return {
      workflowId,
      relatednessIsManifestation,
      implementationFailureCausedIt,
      relatednessBasis: relatednessBasis.trim(),
      implementationBasis: implementationBasis.trim(),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "determine_is_manifestation",
        at: new Date().toISOString(),
        relatednessIsManifestation: input.relatednessIsManifestation,
        implementationFailureCausedIt: input.implementationFailureCausedIt,
        relatednessBasis: input.relatednessBasis,
        implementationBasis: input.implementationBasis,
      },
      ctx,
    );
    return { toState: r.toState };
  },
});

export interface DetermineNotManifestationInput {
  readonly workflowId: string;
  readonly relatednessBasis: string;
  readonly implementationBasis: string;
}

export const determineNotManifestationAction = defineServerAction<
  DetermineNotManifestationInput,
  { readonly toState: string },
  typeof DEPS
>({
  name: "determineNotManifestation",
  policy: "manifestation.determineNotManifestation",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "manifestation.determineNotManifestation",
    );
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(
      raw,
      "manifestation.determineNotManifestation",
    );
    const r = raw as Record<string, unknown>;
    const relatednessBasis = r["relatednessBasis"];
    const implementationBasis = r["implementationBasis"];
    if (
      typeof relatednessBasis !== "string" ||
      relatednessBasis.trim().length === 0
    ) {
      throw new Error(
        "manifestation.determineNotManifestation: relatednessBasis required",
      );
    }
    if (
      typeof implementationBasis !== "string" ||
      implementationBasis.trim().length === 0
    ) {
      throw new Error(
        "manifestation.determineNotManifestation: implementationBasis required",
      );
    }
    return {
      workflowId,
      relatednessBasis: relatednessBasis.trim(),
      implementationBasis: implementationBasis.trim(),
    };
  },
  async handler(input, ctx) {
    const r = await advance(
      input.workflowId,
      {
        type: "determine_not_manifestation",
        at: new Date().toISOString(),
        relatednessBasis: input.relatednessBasis,
        implementationBasis: input.implementationBasis,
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
  policy: "manifestation.withdraw",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "manifestation.withdraw",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "manifestation.withdraw") };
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
