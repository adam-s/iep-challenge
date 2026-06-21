// meeting-notice server actions — compose (create), update body, and send.
//
// Casey writes a §300.322(b) notice body (the seven required
// fields) via the composer surface. updateBody merges the
// submitted fields into the document profile; the renderer reads
// from the same profile. Lifecycle gate: only `drafted` notices
// are editable — once a notice is sent or finalized, body
// changes go through a new amended notice.

import { defineServerAction } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { directoryApiRef } from "@plugin/plugin-directory";
import { workflowApiRef, workflowTarget } from "@plugin/workflow";
import { MEETING_NOTICE_KEYS } from "./types.js";

const DEPS = { docs: documentApiRef } as const;
const CREATE_DEPS = {
  docs: documentApiRef,
  workflows: workflowApiRef,
} as const;
// Send needs the directory to deliver the notice to the matter's
// parents — a §300.322(b) notice that never reaches the parent's
// inbox is the kind of silent dead-end this product exists to remove.
const SEND_DEPS = {
  docs: documentApiRef,
  directory: directoryApiRef,
} as const;

// §300.322(b) elements that MUST be present before a notice can
// be sent. stateAssessmentNotice is excluded — it's only relevant
// for IEPs at certain cycles and the rule treats it as
// situational.
const SEND_REQUIRED_KEYS = [
  "purpose",
  "dateTime",
  "location",
  "requiredAttendees",
  "alternativeMeans",
  "parentRights",
  "parentRequestedItems",
] as const;

export interface UpdateBodyInput {
  readonly documentId: string;
  readonly matterId: string;
  readonly purpose?: string;
  readonly dateTime?: string;
  readonly location?: string;
  readonly requiredAttendees?: string;
  readonly alternativeMeans?: string;
  readonly parentRights?: string;
  readonly parentRequestedItems?: string;
  readonly stateAssessmentNotice?: string;
}

function asObject(raw: unknown, name: string): Record<string, unknown> {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${name}: input must be an object`);
  }
  return raw as Record<string, unknown>;
}

function requireString(value: unknown, name: string, ctx: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${ctx}: ${name} is required (string)`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export const updateBodyAction = defineServerAction<
  UpdateBodyInput,
  { readonly documentId: string },
  typeof DEPS
>({
  name: "updateBody",
  policy: "meeting-notice.updateBody",
  targetShape: { documentId: "string", matterId: "string" },
  deps: DEPS,
  validateInput(raw) {
    const r = asObject(raw, "meeting-notice.updateBody");
    const out: Record<string, unknown> = {
      documentId: requireString(
        r["documentId"],
        "documentId",
        "meeting-notice.updateBody",
      ),
      matterId: requireString(
        r["matterId"],
        "matterId",
        "meeting-notice.updateBody",
      ),
    };
    for (const key of MEETING_NOTICE_KEYS) {
      const v = optionalString(r[key]);
      if (v !== undefined) out[key] = v;
    }
    return out as unknown as UpdateBodyInput;
  },
  async handler(input, ctx) {
    const doc = ctx.deps.docs.getDocument(input.documentId);
    if (doc === undefined || doc.type !== "meeting_notice") {
      throw new Error(
        `meeting-notice.updateBody: document "${input.documentId}" is not a meeting notice`,
      );
    }
    if (doc.state !== "drafted") {
      throw new Error(
        `meeting-notice.updateBody: this notice is no longer in draft (state="${doc.state}"). Amend by composing a new notice.`,
      );
    }
    const priorProfile = (doc.profile ?? {}) as Record<string, unknown>;
    const priorBody = (priorProfile["body"] ?? {}) as Record<string, unknown>;
    const nextBody: Record<string, unknown> = { ...priorBody };
    for (const key of MEETING_NOTICE_KEYS) {
      const v = input[key];
      if (v !== undefined) nextBody[key] = v;
    }
    ctx.deps.docs.updateDocumentProfile(input.documentId, {
      ...priorProfile,
      body: nextBody,
    });
    return { documentId: input.documentId };
  },
});

export interface CreateNoticeInput {
  readonly workflowId: string;
  readonly matterId: string;
}

export interface CreateNoticeResult {
  readonly documentId: string;
  readonly matterId: string;
}

export const createNoticeAction = defineServerAction<
  CreateNoticeInput,
  CreateNoticeResult,
  typeof CREATE_DEPS
>({
  name: "create",
  policy: "meeting-notice.create",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: CREATE_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(ctx.deps.workflows, input.workflowId, "meeting-notice.create");
  },
  validateInput(raw) {
    const r = asObject(raw, "meeting-notice.create");
    return {
      workflowId: requireString(
        r["workflowId"],
        "workflowId",
        "meeting-notice.create",
      ),
      matterId: "",
    };
  },
  async handler(input, ctx): Promise<CreateNoticeResult> {
    const wf = ctx.deps.workflows.getWorkflow(input.workflowId);
    if (wf === undefined) {
      throw new Error(
        `meeting-notice.create: workflow "${input.workflowId}" not found`,
      );
    }
    if (wf.type !== "ard" && wf.type !== "annual_review") {
      throw new Error(
        `meeting-notice.create: workflow "${input.workflowId}" is ${wf.type}, not ard / annual_review`,
      );
    }
    if (wf.state !== "proposed") {
      throw new Error(
        `meeting-notice.create: workflow state is "${wf.state}"; notice creation is only valid at proposed`,
      );
    }
    // Reuse the linked-workflow id as the notice id seed — one
    // notice per ARD at a time. The case manager who created
    // this draft owns it (ctx.principal); the seed body carries
    // iepWorkflowId so meeting-notice.send can dispatch
    // iep-meeting.sendNotice against the right ARD.
    const noticeId = `mtg-notice-${input.workflowId}`;
    const existing = ctx.deps.docs.getDocument(noticeId);
    if (existing !== undefined) {
      // Idempotent — if Casey clicks Compose twice, return the
      // existing draft instead of crashing.
      return { documentId: noticeId, matterId: wf.matterId };
    }
    const actor = ctx.principal?.personId ?? "system";
    const now = new Date().toISOString();
    ctx.deps.docs.createDocument({
      id: noticeId,
      matterId: wf.matterId,
      type: "meeting_notice",
      title: "Meeting notice (draft)",
      state: "drafted",
      source: "district",
      authorPartyId: actor,
      previewLine: "Draft — fill the §300.322(b) fields, then send.",
      profile: {
        body: {
          iepWorkflowId: input.workflowId,
        },
      },
      createdAt: now,
      updatedAt: now,
    });
    return { documentId: noticeId, matterId: wf.matterId };
  },
});

export interface SendNoticeInput {
  readonly documentId: string;
  readonly matterId: string;
}

export const sendNoticeAction = defineServerAction<
  SendNoticeInput,
  { readonly documentId: string },
  typeof SEND_DEPS
>({
  name: "send",
  policy: "meeting-notice.send",
  targetShape: { documentId: "string", matterId: "string" },
  deps: SEND_DEPS,
  validateInput(raw) {
    const r = asObject(raw, "meeting-notice.send");
    return {
      documentId: requireString(
        r["documentId"],
        "documentId",
        "meeting-notice.send",
      ),
      matterId: requireString(
        r["matterId"],
        "matterId",
        "meeting-notice.send",
      ),
    };
  },
  async handler(input, ctx) {
    const doc = ctx.deps.docs.getDocument(input.documentId);
    if (doc === undefined || doc.type !== "meeting_notice") {
      throw new Error(
        `meeting-notice.send: document "${input.documentId}" is not a meeting notice`,
      );
    }
    if (doc.state !== "drafted") {
      throw new Error(
        `meeting-notice.send: notice is in state "${doc.state}", not drafted`,
      );
    }
    // Body-completeness gate. The MANDATORY-binding-with-body
    // contract: Casey can't send a §300.322(b) notice with missing
    // required elements. All seven SEND_REQUIRED_KEYS are hard-required;
    // stateAssessmentNotice is excluded (situational, not gated).
    const profile = (doc.profile ?? {}) as Record<string, unknown>;
    const body = (profile["body"] ?? {}) as Record<string, unknown>;
    const missing = SEND_REQUIRED_KEYS.filter(
      (k) => typeof body[k] !== "string" || (body[k] as string).length === 0,
    );
    if (missing.length > 0) {
      throw new Error(
        `meeting-notice.send: §300.322(b) requires every element — missing: ${missing.join(", ")}. Edit the notice and fill these fields.`,
      );
    }
    // Advance notice.state: drafted → sent. Mirror PWN's pattern
    // — the document substrate owns the lifecycle for the
    // artifact; the linked ARD workflow advances separately via
    // a sibling action call below.
    ctx.deps.docs.advanceState({
      documentId: input.documentId,
      matterId: input.matterId,
      newState: "sent",
      pluginId: "meeting-notice",
      eventId: "meeting-notice.sent",
      summary: `Sent meeting notice — ${doc.title}`,
    });
    // Sibling-plugin dispatch: advance the matter's ARD if the
    // notice is linked. profile.body.iepWorkflowId carries the
    // ARD's id (createNoticeAction writes it under body so it
    // survives the composer's body-replace updates); if absent,
    // the notice is freestanding (e.g. a standalone procedural
    // notice) and we don't try to advance any workflow.
    const iepWorkflowId = (() => {
      const v = body["iepWorkflowId"];
      return typeof v === "string" && v.length > 0 ? v : undefined;
    })();
    if (iepWorkflowId !== undefined) {
      await ctx.actions.run("iep-meeting.sendNotice", {
        workflowId: iepWorkflowId,
      });
      // Materialize the Meeting Event row. The notice's body
      // already carries the scheduled time (dateTime) + location;
      // the meeting row stores them in structured form for the
      // meeting detail page + attendance tracking. iepDocId is
      // looked up by matching the matter's iep doc (one IEP per
      // matter at a time).
      const meetingId = `mtg-${iepWorkflowId}`;
      const iepDoc = ctx.deps.docs
        .listDocumentsForMatter(input.matterId)
        .find((d) => d.type === "iep");
      const dateTime = typeof body["dateTime"] === "string"
        ? (body["dateTime"] as string)
        : new Date().toISOString();
      const location = typeof body["location"] === "string"
        ? (body["location"] as string)
        : "";
      if (iepDoc !== undefined) {
        await ctx.actions.run("meeting.create", {
          id: meetingId,
          matterId: input.matterId,
          workflowId: iepWorkflowId,
          iepDocId: iepDoc.id,
          scheduledAt: dateTime,
          location,
        });
      }
    }

    // Deliver the notice to the parents' inboxes. A §300.322(b) notice
    // is only "sent" in a meaningful sense once it reaches the family —
    // advancing the document state without delivering it leaves the
    // parent to discover it by chance in the files tab. We address the
    // matter's family guardians from the rights graph (NOT the notice's
    // stored recipient list, which can name a placeholder); a matter
    // with no guardian yet (e.g. an unassigned transfer-in) simply
    // gets no delivery until one is added — never a throw. The message
    // carries the notice as an attachment, so opening it records the
    // §300.322 disclosure on the parent's read.
    const familyIds = ctx.deps.directory
      .listPartyIdsForMatter(input.matterId, ["family"])
      .filter((id) => id !== ctx.actor);
    if (familyIds.length > 0) {
      const purpose =
        typeof body["purpose"] === "string" && (body["purpose"] as string).length > 0
          ? (body["purpose"] as string)
          : "an IEP team meeting";
      const when =
        typeof body["dateTime"] === "string" ? (body["dateTime"] as string) : "";
      const where =
        typeof body["location"] === "string" ? (body["location"] as string) : "";
      const lines = [
        "A meeting notice has been sent to you — the full notice is attached below.",
        "",
        `Purpose: ${purpose}`,
        ...(when.length > 0 ? [`When: ${when}`] : []),
        ...(where.length > 0 ? [`Where: ${where}`] : []),
        "",
        "The attached notice lists who will be there, how to take part if you can't attend in person, and your rights as a parent. Reply here if you need an interpreter, a different time, or have questions.",
      ];
      await ctx.actions.run("messages.send", {
        matterId: input.matterId,
        recipientPartyIds: familyIds,
        subject: "Meeting notice — please review",
        body: lines.join("\n"),
        attachedDocumentIds: [input.documentId],
      });
    }

    return { documentId: input.documentId };
  },
});
