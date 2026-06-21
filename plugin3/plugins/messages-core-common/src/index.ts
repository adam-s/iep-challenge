/**
 * @keystone/plugin-messages-core-common — the messages-core contract. A message
 * is a document (type "message", classification B_communication) whose body +
 * thread links live in the profile; recipients live in a msg_recipients table.
 * This package carries the profile shape, policies, and zod inputs. The inbox UI
 * + thread assembly are deferred. Pure.
 */
import { z } from "zod";
import { all, any, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const MESSAGES_PLUGIN_ID = "messages";
export const MESSAGE_DOC_TYPE = "message";

/** The message body + thread links, stored in the document profile. */
export interface MessageProfile {
  readonly body: string;
  readonly recipientPartyIds: readonly string[];
  readonly parentDocumentId?: string;
  readonly threadRootDocumentId?: string;
  readonly attachedDocumentIds?: readonly string[];
}

// ── policies ─────────────────────────────────────────────────────────────────
/** Any HUMAN role may author (not system/auditor); + matter access. */
const humanAuthor = all(
  kindIn(
    "case_manager",
    "special_ed_teacher",
    "gen_ed_teacher",
    "related_service_provider",
    "family",
    "student",
    "administrator",
    "evaluator",
  ),
  matterAccessExpr,
);
export const messagesSendPolicy: Policy = policy("messages.send", humanAuthor);
/** Any role (incl. auditor) may mark-read; the recipient-row scoping does the real gating. */
export const messagesMarkReadPolicy: Policy = policy(
  "messages.markRead",
  any(
    kindIn(
      "case_manager",
      "special_ed_teacher",
      "gen_ed_teacher",
      "related_service_provider",
      "family",
      "student",
      "administrator",
      "evaluator",
      "auditor",
    ),
  ),
);

/** One realtime topic; subscribers filter by recipient (signal-only). */
export const MESSAGES_TOPIC = "messages/inbox";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const SendMessageInput = z.object({
  matterId: z.string().min(1),
  recipientPartyIds: z.array(z.string().min(1)).min(1),
  subject: z.string().max(200).optional(),
  body: z.string().min(1).max(20000),
  parentDocumentId: z.string().optional(),
  attachedDocumentIds: z.array(z.string().min(1)).optional(),
});
export type SendMessageInput = z.infer<typeof SendMessageInput>;

export const MessageIdInput = z.object({ messageId: z.string().min(1) });
export type MessageIdInput = z.infer<typeof MessageIdInput>;

export const ThreadIdInput = z.object({ threadRootId: z.string().min(1) });
export type ThreadIdInput = z.infer<typeof ThreadIdInput>;

/**
 * Comment on a document (any type — an IEP, a PWN, …): a message threaded on the
 * target document, delivered to the matter team. The target's id becomes the
 * thread root, so `getThread(documentId)` reads the document's comment thread.
 */
export const CommentOnDocumentInput = z.object({
  documentId: z.string().min(1),
  body: z.string().min(1).max(20000),
  attachedDocumentIds: z.array(z.string().min(1)).optional(),
});
export type CommentOnDocumentInput = z.infer<typeof CommentOnDocumentInput>;

export const DocumentIdInput = z.object({ documentId: z.string().min(1) });
export type DocumentIdInput = z.infer<typeof DocumentIdInput>;

/** Resolve a matter's newest document of a given type (e.g. its IEP) — the doc a
 *  matter-scoped surface (the student Change tab) hangs its conversation off. */
export const FindMatterDocumentInput = z.object({
  matterId: z.string().min(1),
  docType: z.string().min(1),
});
export type FindMatterDocumentInput = z.infer<typeof FindMatterDocumentInput>;

export interface MessageView {
  readonly id: string;
  readonly matterId: string;
  readonly authorPartyId: string;
  readonly subject: string;
  readonly body: string;
  readonly recipientPartyIds: readonly string[];
  readonly threadRootId: string;
  readonly parentDocumentId?: string;
  readonly createdAt: string;
}

/** An inbox row — the message view + the viewer's own delivery/read state. */
export interface InboxItem extends MessageView {
  readonly deliveredAt: string;
  readonly readAt: string | undefined;
}

/**
 * A typed, non-comment event on a document's timeline — the pull-request's
 * lifecycle, interleaved with comments on the Change page (oldest-first, merged
 * by timestamp). Reconstructed backend-side from already-persisted facts: the
 * document itself (opened), its signatures (signed), and its terminal state
 * (state_change). Meaning is carried by kind + text, never color alone.
 */
export type TimelineEventKind = "opened" | "signed" | "signature_revoked" | "state_change" | "milestone";

export interface TimelineEvent {
  readonly id: string;
  readonly kind: TimelineEventKind;
  readonly at: string;
  /** Who acted — the author (opened), the signer (signed), or the actor (milestone). */
  readonly actor?: string;
  /** signed: the role the party signed under (e.g. "parent", "case_manager"). */
  readonly role?: string;
  /** signed: the §300.321(a)(4) posture (agree | agree_with_exceptions | disagree). */
  readonly posture?: string;
  /** state_change: the state the IEP entered (e.g. "active"). */
  readonly toState?: string;
  /** milestone: the workflow event sentence (e.g. "Evaluation proposed"). */
  readonly title?: string;
  /** milestone: the associated message/data for this step (e.g. the consent ask, the
   *  proposal summary, the REED note, the report text) — a one-line subtitle. */
  readonly detail?: string;
}

/** Input for the matter's workflow milestone events (the pre-IEP + interleaved PR events). */
export const MatterEventsInput = z.object({ matterId: z.string().min(1) });
export type MatterEventsInput = z.infer<typeof MatterEventsInput>;

// ── the timeline envelope (the contributed milestone contract) ────────────────
/**
 * Who may see a milestone on the Change timeline. Fail-closed: an audit row with
 * no (or an invalid) envelope is NOT a timeline fact and never renders; a family
 * or student viewer sees ONLY `visibility: "family"` events. Staff see all.
 */
export const TIMELINE_VISIBILITIES = ["family", "staff"] as const;
export type TimelineVisibility = (typeof TIMELINE_VISIBILITIES)[number];

/**
 * The milestone sentence a plugin AUTHORS AT EMIT TIME, riding inside the audit
 * payload under `timeline`. Emit-time (not a read-time projector) keeps history
 * self-describing: re-labeling code can never retroactively change what an old
 * event says it was. Plain language only — this renders on family surfaces.
 */
export const TimelineEnvelope = z.object({
  title: z.string().min(1).max(200),
  detail: z.string().min(1).max(500).optional(),
  visibility: z.enum(TIMELINE_VISIBILITIES),
});
export type TimelineEnvelope = z.infer<typeof TimelineEnvelope>;

/** The audit-payload key the envelope rides under. */
export const TIMELINE_PAYLOAD_KEY = "timeline";

/**
 * The ExtensionPoint registry a flow plugin's module adds its audit CHANNEL to —
 * the owner (messages-core) reads registered channels instead of hardcoding the
 * workflow list. Same owner-declares-a-slot shape as caseload's contributors.
 */
export interface TimelineChannelRegistry {
  addChannel(channel: string): void;
}

/**
 * The root document a comment thread hangs off — the "pull request" itself. Its
 * `state` is the IEP's lifecycle state (the PR state, e.g. draft → active); it
 * rides along with the thread so the Change page can surface it.
 */
export interface DocumentRef {
  readonly id: string;
  readonly matterId: string;
  readonly type: string;
  readonly state: string;
  readonly title: string;
  readonly authorPartyId: string;
  readonly previewLine: string;
  readonly createdAt: string;
}

/**
 * A document's conversation: the root document (the "main message"), its
 * comments, and the typed timeline events that interleave with them (merged by
 * timestamp on the client).
 */
export interface DocumentThread {
  readonly document: DocumentRef;
  readonly comments: readonly MessageView[];
  readonly events: readonly TimelineEvent[];
}

export interface SendResult {
  readonly messageId: string;
  readonly threadRootId: string;
}
