// PWN server actions — §300.503 Prior Written Notice.
//
// Lifted onto the workflow substrate so PWN runs through the same
// `defineFlow` orchestrator as every other state-chart plugin
// (consent, evaluation, eligibility, amendment, manifestation, sig
// ceremony, ARD). The PWN document remains the rendered artifact
// (title + the seven §300.503 body fields); the workflow row holds
// the lifecycle state.
//
// Convention: workflow.id === document.id for every PWN. The plugin
// creates the paired workflow row at activate time (idempotent on
// workflow.id presence), so a fresh PWN document and a long-lived
// one both end up with a workflow row to advance.
//
// After flow.advance, the new state is mirrored to doc.state via
// docs.advanceState — one-way (workflow → doc) — so UI surfaces that
// still read doc.state (FilesTab, the lifecycle ribbon in
// DocumentPage) stay correct. The advanceState call also writes the
// audit emitter rows (pwn.sent / pwn.acknowledged / pwn.objected /
// pwn.voided) that other plugins subscribe to.

import { defineServerAction } from "@plugin/core";
import type { ResolvedDeps, ServerActionContext } from "@plugin/core";
import { createSnapshotStoreBinding } from "@plugin/runtime";
import { documentApiRef } from "@plugin/document";
import { defineFlow, workflowApiRef, workflowTarget } from "@plugin/workflow";

import { PWN_MACHINE_ID, type PwnContext, type PwnEvent } from "./pwnFlow.js";
import {
  PWN_BODY_KEYS,
  PWN_BODY_LABELS,
  missingPwnBodyFields,
  type PwnBodyKey,
} from "./body.js";

const storeBinding = createSnapshotStoreBinding("pwn");
export const bindPwnStore = storeBinding.bind;

const PWN_DEPS = {
  workflows: workflowApiRef,
  docs: documentApiRef,
} as const;
type Ctx = ServerActionContext<ResolvedDeps<typeof PWN_DEPS>>;

export interface PwnAdvanceResult {
  readonly workflowId: string;
  readonly newState: string;
}

const flow = defineFlow<PwnContext, PwnEvent>(
  {
    machineId: PWN_MACHINE_ID,
    workflowType: "pwn",
    initialState: "drafted",
    // PWN has no seed-input fields — all timestamps stamp on event.
    hydrate: () => ({}),
    mirror: (snap) => {
      const metadata: Record<string, unknown> = {};
      if (snap.sentAt !== undefined) metadata["sentAt"] = snap.sentAt;
      if (snap.acknowledgedAt !== undefined) {
        metadata["acknowledgedAt"] = snap.acknowledgedAt;
      }
      if (snap.objectedAt !== undefined) {
        metadata["objectedAt"] = snap.objectedAt;
      }
      if (snap.voidedAt !== undefined) metadata["voidedAt"] = snap.voidedAt;
      return { metadata };
    },
  },
  storeBinding,
);

// Lazy-pair: every PWN document has a workflow row at `workflow.id ===
// document.id`. If the row is missing (test setup creates the doc but
// not the workflow; seed data hasn't run; HMR reloaded fresh DB) we
// create it on first action, hydrating its state from doc.state so the
// machine fast-forwards correctly. Idempotent.
function ensurePairedWorkflow(workflowId: string, ctx: Ctx): void {
  if (ctx.deps.workflows.getWorkflow(workflowId) !== undefined) return;
  const doc = ctx.deps.docs.getDocument(workflowId);
  if (doc === undefined) {
    throw new Error(`pwn action: unknown document "${workflowId}"`);
  }
  if (doc.type !== "pwn") {
    throw new Error(
      `pwn action: document "${workflowId}" has type "${doc.type}", not "pwn"`,
    );
  }
  ctx.deps.workflows.createWorkflow({
    id: workflowId,
    matterId: doc.matterId,
    type: "pwn",
    machineId: PWN_MACHINE_ID,
    state: doc.state,
    requiredRoles: [],
    metadata: {},
  });
}

async function advance(
  event: PwnEvent,
  workflowId: string,
  ctx: Ctx,
  eventId: "pwn.sent" | "pwn.acknowledged" | "pwn.objected" | "pwn.voided",
  summary: (title: string) => string,
): Promise<PwnAdvanceResult> {
  ensurePairedWorkflow(workflowId, ctx);
  const audit = ctx.auditor.createEvent({
    eventId,
    severityLevel: "low",
    meta: { workflowId, event: event.type },
  });
  try {
    const r = await flow.advance(workflowId, event, ctx);
    if (r.fromState === r.toState) {
      throw new Error(
        `pwn action: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard was not met`,
      );
    }
    // Mirror to the paired PWN document so doc.state stays in sync
    // with workflow.state, and so doc-substrate audit emitters fire
    // (other plugins subscribe to pwn.* events on the doc audit log).
    const doc = ctx.deps.docs.getDocument(workflowId);
    if (doc !== undefined && doc.type === "pwn") {
      ctx.deps.docs.advanceState({
        documentId: workflowId,
        matterId: doc.matterId,
        newState: r.toState,
        pluginId: "pwn",
        eventId: `pwn.${event.type}`,
        summary: summary(doc.title),
      });
    }
    await audit.success({ newState: r.toState });
    return { workflowId, newState: r.toState };
  } catch (err) {
    await audit.fail(err);
    throw err;
  }
}

interface WorkflowIdInput {
  readonly workflowId: string;
}

// PWN's id convention: workflowId === documentId. Accept either key
// for the same value so legacy callers (passing `documentId`) and
// new callers (passing `workflowId`) both work without an alias
// translation layer in the consumers.
function requirePwnTargetId(raw: unknown, action: string): string {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: input must be an object`);
  }
  const r = raw as Record<string, unknown>;
  const wf = r["workflowId"];
  if (typeof wf === "string" && wf.length > 0) return wf;
  const doc = r["documentId"];
  if (typeof doc === "string" && doc.length > 0) return doc;
  throw new Error(`${action}: workflowId (or documentId) is required`);
}

export const sendAction = defineServerAction<
  WorkflowIdInput,
  PwnAdvanceResult,
  typeof PWN_DEPS
>({
  name: "send",
  policy: "pwn.send",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: PWN_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "pwn.send");
  },
  validateInput(raw) {
    return { workflowId: requirePwnTargetId(raw, "pwn.send") };
  },
  async handler(input, ctx): Promise<PwnAdvanceResult> {
    const doc = ctx.deps.docs.getDocument(input.workflowId);
    const title = doc?.title ?? "Prior Written Notice";
    // §300.503(b) completeness floor: a PWN may not be sent to the parent
    // until all seven content elements are present. Enforced at the send
    // boundary (not just the composer) so a crafted POST or a stale page
    // cannot deliver a blank notice that starts the parent's response
    // clock without telling them what is being proposed or why.
    const missing = doc ? missingPwnBodyFields(doc.profile) : PWN_BODY_KEYS;
    if (missing.length > 0) {
      throw new Error(
        `pwn.send: this Prior Written Notice is missing required §300.503 content and cannot be sent — complete: ${missing
          .map((k) => PWN_BODY_LABELS[k])
          .join(", ")}.`,
      );
    }
    return advance(
      { type: "send", at: new Date().toISOString() },
      input.workflowId,
      ctx,
      "pwn.sent",
      () => `Sent ${title}`,
    );
  },
});

export const acknowledgeAction = defineServerAction<
  WorkflowIdInput,
  PwnAdvanceResult,
  typeof PWN_DEPS
>({
  name: "acknowledge",
  policy: "pwn.acknowledge",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: PWN_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "pwn.acknowledge",
    );
  },
  validateInput(raw) {
    return { workflowId: requirePwnTargetId(raw, "pwn.acknowledge") };
  },
  async handler(input, ctx): Promise<PwnAdvanceResult> {
    const doc = ctx.deps.docs.getDocument(input.workflowId);
    const title = doc?.title ?? "Prior Written Notice";
    return advance(
      { type: "acknowledge", at: new Date().toISOString() },
      input.workflowId,
      ctx,
      "pwn.acknowledged",
      () => `Acknowledged receipt of ${title}`,
    );
  },
});

// §300.503-adjacent: parents can record an objection to the proposed
// action without rejecting the document itself. Same policy as
// acknowledge (family-only).
//
// Downstream: in addition to advancing the PWN machine, the handler
// writes an iep.amendment_requested audit row against the matter's
// active IEP — the case manager sees it on the matter overview as a
// pending amendment request.
export const objectAction = defineServerAction<
  WorkflowIdInput,
  PwnAdvanceResult,
  typeof PWN_DEPS
>({
  name: "object",
  policy: "pwn.object",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: PWN_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "pwn.object");
  },
  validateInput(raw) {
    return { workflowId: requirePwnTargetId(raw, "pwn.object") };
  },
  async handler(input, ctx): Promise<PwnAdvanceResult> {
    const doc = ctx.deps.docs.getDocument(input.workflowId);
    const title = doc?.title ?? "Prior Written Notice";
    const result = await advance(
      { type: "object", at: new Date().toISOString() },
      input.workflowId,
      ctx,
      "pwn.objected",
      () => `Recorded an objection to ${title}`,
    );

    // Sibling effect: surface the objection on the matter's active
    // IEP as a pending amendment request.
    if (doc !== undefined) {
      const activeIep = ctx.deps.docs
        .listDocumentsForMatter(doc.matterId)
        .filter((d) => d.type === "iep")
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
      if (activeIep !== undefined) {
        ctx.deps.docs.recordAudit({
          documentId: activeIep.id,
          matterId: doc.matterId,
          pluginId: "iep",
          eventId: "iep.amendment_requested",
          outcome: "success",
          actorPartyId: ctx.actor,
          summary: `Objection filed on "${doc.title}". The parent disagrees with the proposed action; please review and either consent to a revised plan or schedule a meeting.`,
          meta: {
            initiator: "parent",
            sourcePwnId: input.workflowId,
            source: "pwn.objection",
          },
        });
      }
    }

    return result;
  },
});

// Persists edits to the seven §300.503 body fields on a PWN while
// the workflow is still in "drafted". Lifecycle gate is enforced here
// — sent / acknowledged / objected PWNs are locked; any change goes
// through void + new draft. Body fields are stringly typed and all
// optional in the input so the composer can save individual sections
// without re-sending the whole body. The field keys + labels live in
// ./body.ts so this, the send-completeness gate, and the renderer share
// one definition of "the seven §300.503 elements."
export type PwnUpdateBodyInput = {
  readonly workflowId: string;
} & {
  readonly [K in PwnBodyKey]?: string;
};

export const updateBodyAction = defineServerAction<
  PwnUpdateBodyInput,
  { readonly ok: true },
  typeof PWN_DEPS
>({
  name: "updateBody",
  policy: "pwn.updateBody",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: PWN_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "pwn.updateBody",
    );
  },
  validateInput(raw) {
    if (raw === null || typeof raw !== "object") {
      throw new Error("pwn.updateBody: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const workflowId = requirePwnTargetId(raw, "pwn.updateBody");
    const out: PwnUpdateBodyInput = { workflowId };
    for (const key of PWN_BODY_KEYS) {
      const v = r[key];
      if (typeof v === "string") {
        (out as Record<string, unknown>)[key] = v;
      } else if (v !== undefined) {
        throw new Error(
          `pwn.updateBody: ${key} must be a string when provided`,
        );
      }
    }
    return out;
  },
  async handler(input, ctx): Promise<{ readonly ok: true }> {
    ensurePairedWorkflow(input.workflowId, ctx);
    const doc = ctx.deps.docs.getDocument(input.workflowId);
    if (doc === undefined) {
      throw new Error(`pwn.updateBody: unknown document "${input.workflowId}"`);
    }
    if (doc.type !== "pwn") {
      throw new Error(
        `pwn.updateBody: document "${input.workflowId}" has type "${doc.type}", not "pwn"`,
      );
    }
    if (doc.state !== "drafted") {
      throw new Error(
        `pwn.updateBody: document "${input.workflowId}" is in state "${doc.state}"; only drafted PWNs are editable. Void and recreate to amend.`,
      );
    }
    const next: Record<string, unknown> = {
      ...(doc.profile as Readonly<Record<string, unknown>>),
    };
    for (const key of PWN_BODY_KEYS) {
      const v = (input as Record<string, unknown>)[key];
      if (typeof v === "string") next[key] = v;
    }
    ctx.deps.docs.updateDocumentProfile(input.workflowId, next);
    ctx.deps.docs.recordAudit({
      documentId: input.workflowId,
      matterId: doc.matterId,
      pluginId: "pwn",
      eventId: "pwn.updated",
      outcome: "success",
      actorPartyId: ctx.actor,
      summary: `Edited the body of "${doc.title}"`,
    });
    return { ok: true };
  },
});

export const voidAction = defineServerAction<
  WorkflowIdInput,
  PwnAdvanceResult,
  typeof PWN_DEPS
>({
  name: "void",
  policy: "pwn.void",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: PWN_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "pwn.void");
  },
  validateInput(raw) {
    return { workflowId: requirePwnTargetId(raw, "pwn.void") };
  },
  async handler(input, ctx): Promise<PwnAdvanceResult> {
    const doc = ctx.deps.docs.getDocument(input.workflowId);
    const title = doc?.title ?? "Prior Written Notice";
    return advance(
      { type: "void", at: new Date().toISOString() },
      input.workflowId,
      ctx,
      "pwn.voided",
      () => `Voided ${title}`,
    );
  },
});
