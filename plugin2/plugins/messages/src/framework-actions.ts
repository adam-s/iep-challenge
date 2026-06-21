/**
 * Messages framework actions — Phase B / T4 of the access-control
 * migration. Three `defineServerAction` entries replace the
 * hand-rolled `kind === "system"` checks inside the Next "use server"
 * wrappers; the framework's `ServerActionRegistry` is the sole
 * dispatch point.
 *
 *   messages.send                — anyone except system + auditor
 *   messages.markRead            — anyone except system (auditors read)
 *   messages.commentOnDocument   — anyone except system + auditor
 *
 * The actor's persona id arrives as `ctx.actor` (set by
 * `runHostServerAction` from the active persona's id). Authoring
 * identity uses `ctx.actor`; the kind comes through `accessorRole`
 * for markRead because the substrate's `MessageApi.markRead` uses it
 * to derive the FERPA §99.32 disclosure basis when the message
 * carries attachments.
 *
 * The handlers reach the live `MessageApiImpl` via the bind-on-
 * activate singleton in `./binding.ts` — a plugin cannot consume its
 * own ApiRef (self-loop in the activation-order graph), so deps:
 * messageApiRef would deadlock boot.
 */
import { defineServerAction } from "@plugin/core";
import { DEBUG } from "@plugin/debug";
import { documentApiRef } from "@plugin/document";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { getBoundMessageApi } from "./binding.js";
import { INBOX_TOPIC_ID } from "./realtime.js";

const COMMENT_DEPS = { documents: documentApiRef } as const;

export interface SendMessageResult {
  readonly messageId: string;
  readonly threadRootId: string;
}

export interface CommentResult {
  readonly messageId: string;
  readonly threadRootId: string;
}

interface SendInput {
  readonly matterId: string;
  readonly recipientPartyIds: readonly string[];
  readonly body: string;
  readonly subject?: string;
  readonly parentDocumentId?: string;
  readonly attachedDocumentIds?: readonly string[];
}

function validateSendInput(raw: unknown): SendInput {
  if (raw === null || typeof raw !== "object") {
    throw new Error("messages.send: input must be an object");
  }
  const r = raw as Record<string, unknown>;
  const matterId = r["matterId"];
  if (typeof matterId !== "string" || matterId.length === 0) {
    throw new Error("messages.send: matterId is required");
  }
  const recipientPartyIds = r["recipientPartyIds"];
  if (
    !Array.isArray(recipientPartyIds) ||
    recipientPartyIds.length === 0 ||
    !recipientPartyIds.every((v) => typeof v === "string")
  ) {
    throw new Error(
      "messages.send: recipientPartyIds must be a non-empty array of strings",
    );
  }
  const body = r["body"];
  if (typeof body !== "string" || body.trim().length === 0) {
    throw new Error("messages.send: body is required");
  }
  const subject = r["subject"];
  if (subject !== undefined && typeof subject !== "string") {
    throw new Error("messages.send: subject must be a string when provided");
  }
  const parentDocumentId = r["parentDocumentId"];
  if (
    parentDocumentId !== undefined &&
    typeof parentDocumentId !== "string"
  ) {
    throw new Error(
      "messages.send: parentDocumentId must be a string when provided",
    );
  }
  const attachedDocumentIds = r["attachedDocumentIds"];
  if (
    attachedDocumentIds !== undefined &&
    (!Array.isArray(attachedDocumentIds) ||
      !attachedDocumentIds.every((v) => typeof v === "string"))
  ) {
    throw new Error(
      "messages.send: attachedDocumentIds must be an array of strings when provided",
    );
  }
  const out: SendInput = {
    matterId,
    recipientPartyIds: recipientPartyIds as readonly string[],
    body,
  };
  return {
    ...out,
    ...(subject !== undefined ? { subject } : {}),
    ...(parentDocumentId !== undefined ? { parentDocumentId } : {}),
    ...(attachedDocumentIds !== undefined &&
    (attachedDocumentIds as readonly string[]).length > 0
      ? {
          attachedDocumentIds: attachedDocumentIds as readonly string[],
        }
      : {}),
  };
}

const HUMAN_AUTHOR_POLICY = {
  any: [
    { role: "case_manager" },
    { role: "special_ed_teacher" },
    { role: "gen_ed_teacher" },
    { role: "related_service_provider" },
    { role: "family" },
    { role: "student" },
    { role: "administrator" },
    { role: "evaluator" },
  ],
} as const;

const READER_POLICY = {
  any: [
    { role: "case_manager" },
    { role: "special_ed_teacher" },
    { role: "gen_ed_teacher" },
    { role: "related_service_provider" },
    { role: "family" },
    { role: "student" },
    { role: "administrator" },
    { role: "evaluator" },
    { role: "auditor" },
  ],
} as const;

export const MESSAGE_POLICIES = [
  {
    id: "messages.send",
    floor: true,
    requires: { all: [HUMAN_AUTHOR_POLICY, MATTER_ACCESS_POLICY] },
  },
  {
    id: "messages.markRead",
    floor: true,
    requires: READER_POLICY,
  },
  {
    // Comment on document requires (a) a human-author role + (b)
    // matter access. Without (b), Pat (family) could POST a comment
    // to Diego's IEP since the role-only check passes — same
    // FERPA-shape gap iter #20/#21 closed on read surfaces. The
    // matterId is resolved from documentId in normalize and stamped
    // onto the target so the policy can edge-check it.
    id: "messages.commentOnDocument",
    floor: true,
    requires: { all: [HUMAN_AUTHOR_POLICY, MATTER_ACCESS_POLICY] },
  },
] as const;

export const sendMessageFrameworkAction = defineServerAction<
  SendInput,
  SendMessageResult
>({
  name: "send",
  policy: "messages.send",
  targetShape: { matterId: "string" },
  async normalize(input) {
    return { matterId: input.matterId };
  },
  validateInput: validateSendInput,
  async handler(input, ctx): Promise<SendMessageResult> {
    const messages = getBoundMessageApi();
    if (input.recipientPartyIds.includes(ctx.actor)) {
      throw new Error(
        "messages.send: author and recipients are disjoint — remove yourself from the recipient list",
      );
    }
    const result = await messages.send({
      matterId: input.matterId,
      authorPartyId: ctx.actor,
      recipientPartyIds: input.recipientPartyIds,
      body: input.body,
      ...(input.subject !== undefined ? { subject: input.subject } : {}),
      ...(input.parentDocumentId !== undefined
        ? { parentDocumentId: input.parentDocumentId }
        : {}),
      ...(input.attachedDocumentIds !== undefined
        ? { attachedDocumentIds: input.attachedDocumentIds }
        : {}),
    });

    // Live-inbox nudge: tell subscribers a message landed for these
    // recipients. Fire-and-forget; the SSE bridge (/api/realtime) forwards
    // it to each recipient's stream, which calls router.refresh().
    DEBUG("realtime.publish", "messages.inbox", () => ({
      recipientPartyIds: input.recipientPartyIds,
      matterId: input.matterId,
      messageId: result.messageId,
    }));
    ctx.realtime.publish(INBOX_TOPIC_ID, {
      recipientPartyIds: input.recipientPartyIds,
      matterId: input.matterId,
      messageId: result.messageId,
      threadRootId: result.threadRootId,
    });

    return {
      messageId: result.messageId,
      threadRootId: result.threadRootId,
    };
  },
});

interface MarkReadInput {
  readonly messageId: string;
  readonly accessorRole?: string;
}

function validateMarkReadInput(raw: unknown): MarkReadInput {
  if (raw === null || typeof raw !== "object") {
    throw new Error("messages.markRead: input must be { messageId, accessorRole? }");
  }
  const r = raw as Record<string, unknown>;
  const messageId = r["messageId"];
  if (typeof messageId !== "string" || messageId.length === 0) {
    throw new Error("messages.markRead: messageId is required");
  }
  const accessorRole = r["accessorRole"];
  if (accessorRole !== undefined && typeof accessorRole !== "string") {
    throw new Error("messages.markRead: accessorRole must be a string when provided");
  }
  return accessorRole !== undefined
    ? { messageId, accessorRole }
    : { messageId };
}

export const markMessageReadFrameworkAction = defineServerAction<
  MarkReadInput,
  { readonly ok: true }
>({
  name: "markRead",
  policy: "messages.markRead",
  targetShape: { messageId: "string" },
  validateInput: validateMarkReadInput,
  async handler(input, ctx): Promise<{ readonly ok: true }> {
    const messages = getBoundMessageApi();
    if (input.accessorRole !== undefined) {
      await messages.markRead(input.messageId, ctx.actor, input.accessorRole);
    } else {
      await messages.markRead(input.messageId, ctx.actor);
    }
    return { ok: true };
  },
});

interface CommentInput {
  readonly documentId: string;
  readonly body: string;
}

function validateCommentInput(raw: unknown): CommentInput {
  if (raw === null || typeof raw !== "object") {
    throw new Error("messages.commentOnDocument: input must be { documentId, body }");
  }
  const r = raw as Record<string, unknown>;
  const documentId = r["documentId"];
  if (typeof documentId !== "string" || documentId.length === 0) {
    throw new Error("messages.commentOnDocument: documentId is required");
  }
  const body = r["body"];
  if (typeof body !== "string" || body.trim().length === 0) {
    throw new Error("messages.commentOnDocument: body is required");
  }
  return { documentId, body };
}

export const commentOnDocumentFrameworkAction = defineServerAction<
  CommentInput,
  CommentResult,
  typeof COMMENT_DEPS
>({
  name: "commentOnDocument",
  policy: "messages.commentOnDocument",
  targetShape: { documentId: "string", matterId: "string" },
  deps: COMMENT_DEPS,
  async normalize(input, ctx) {
    // Resolve matterId from documentId so the policy's edge predicates
    // can fire against the doc's matter. Normalize runs before the
    // policy check — deps are available, ctx.actor isn't.
    const doc = ctx.deps.documents.getDocument(input.documentId);
    return {
      documentId: input.documentId,
      matterId: doc?.matterId ?? "",
    };
  },
  validateInput: validateCommentInput,
  async handler(input, ctx): Promise<CommentResult> {
    const messages = getBoundMessageApi();
    const result = await messages.commentOnDocument({
      documentId: input.documentId,
      authorPartyId: ctx.actor,
      body: input.body,
    });
    return {
      messageId: result.messageId,
      threadRootId: result.threadRootId,
    };
  },
});
