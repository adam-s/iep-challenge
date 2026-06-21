/**
 * @plugin/plugin-feed — typed refs.
 *
 * The feed plugin owns the canonical post store across the
 * plugin ecosystem. Every relevant event in the system —
 * meeting milestone, decision, consent decision, notice,
 * safeguards delivery, audit-significant action, human-
 * authored message — is a FeedPost in this plugin's store.
 *
 * ARCHITECTURE: PURE INFRASTRUCTURE.
 *
 * The feed plugin knows nothing about PWN, consent, IEPs,
 * meetings, or any IEP-domain concept. It owns: the table,
 * the push API, persona-visibility filtering, threading
 * (parentPostId lineage), pin / snooze / archive
 * mechanics, search, query. `kind` is typed as `string` —
 * NOT an enum. Each domain plugin documents its own kind
 * vocabulary (meetings → "meeting.proposed",
 * "pwn.drafted", "consent.granted"; future eval plugin →
 * "eval.consent-pending"). The feed plugin sees all kinds
 * as opaque strings.
 *
 * The ONE domain concept it enforces is `studentId` —
 * every post is anchored to a child. That's a system-wide
 * invariant, not a feed-specific decision.
 *
 * Other plugins PUSH posts here via the symmetric push API:
 * publishPost / updatePost / deletePost /
 * deletePostsBySource / resetSourcePlugin (mirrors the
 * calendar plugin's pattern). Source plugins manage their
 * own posts; the feed plugin is the medium, not the source
 * of truth. The combination `(sourcePlugin, sourceId)` is
 * unique and acts as the upsert key on `publishPost`.
 *
 * Three user-facing surfaces all read from the same
 * `listPosts` query with different filters:
 *
 *   - `/students/:id` Feed tab: filter `studentId == :id`.
 *   - `/` homepage activity stream: filter
 *     `studentIds IN viewer-scope`.
 *   - `/feed` messaging inbox: filter `kinds includes "message"
 *     AND (recipientPersonIds includes viewer OR studentId IN
 *     viewer-scope)`.
 */
import { createActionRef, createApiRef, createRouteRef } from "@plugin/core";

/**
 * Visual tone for the post — drives the kind-chip color in
 * the ActivityCard primitive. Free-form so domain plugins
 * can mint new tones if needed; the primitive falls back
 * to "neutral" for unknown tones.
 */
export type FeedPostTone =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "info";

/**
 * The unified post shape every contributor produces.
 *
 * Note: `kind` is `string` — the feed plugin does NOT
 * enumerate valid kinds. Each domain plugin documents its
 * own (meetings → "meeting.proposed", "pwn.drafted",
 * "consent.granted", "signature.recorded"; future plugins
 * mint their own). Other plugins NEVER look at those
 * tokens — they flow through `listPosts` as opaque
 * strings.
 */
export interface FeedPost {
  /** Feed-internal id. Conventionally
   *  `<sourcePlugin>:<sourceId>` so publishers can derive
   *  it deterministically. */
  readonly id: string;
  /** Which plugin published this post. Used for
   *  accountability, cross-plugin upsert, and filtering. */
  readonly sourcePlugin: string;
  /** Source plugin's identifier for the underlying entity. */
  readonly sourceId: string;
  /** CANONICAL ANCHOR — every post belongs to exactly one
   *  student. */
  readonly studentId: string;
  /** Free-form domain kind token. The feed plugin treats
   *  this as opaque. */
  readonly kind: string;
  /** Person id of the human author, or null when the post
   *  is system-emitted. */
  readonly authorPersonId: string | null;
  /** Override for the author display label. Used when
   *  authorPersonId is null — surfaces "Casework system",
   *  "Compliance system", etc. */
  readonly authorLabel?: string;
  /** Optional eyebrow / one-liner above the body. */
  readonly summary?: string;
  /** Main content. Sentence-shaped, never a slug. */
  readonly body: string;
  /** Optional tag chips. */
  readonly tags?: readonly string[];
  /** Optional statute / regulation citations. */
  readonly citations?: readonly string[];
  /** Optional route the post drills into when clicked. */
  readonly drillRoute?: string;
  /** Recipient persona ids — for direct-message scoping. */
  readonly recipientPersonIds?: readonly string[];
  /** Persona-kind visibility allowlist. */
  readonly visibility?: readonly string[];
  /** Parent post id when this is a reply. */
  readonly parentPostId?: string;
  readonly tone: FeedPostTone;
  /** ISO timestamp the post was authored / event occurred. */
  readonly publishedAt: string;
  /** ISO timestamp when pinned (null = not pinned). */
  readonly pinnedAt?: string;
  /** ISO timestamp until which the post is snoozed. */
  readonly snoozedUntilAt?: string;
  /** ISO timestamp when archived. */
  readonly archivedAt?: string;
  /** Person ids who have explicitly acknowledged this post. */
  readonly acknowledgedByPersonIds?: readonly string[];
}

/**
 * Input shape for publishPost — drops the feed-managed
 * `id` field (computed from sourcePlugin + sourceId).
 */
export type PublishPostInput = Omit<FeedPost, "id">;

export interface ListPostsOptions {
  readonly personaId: string;
  readonly personaKind: string;
  /** Filter to a single student. */
  readonly studentId?: string;
  /** Filter to multiple students (homepage stream — caller
   *  passes the viewer-scope student set). */
  readonly studentIds?: readonly string[];
  /** Filter to specific kinds. */
  readonly kinds?: readonly string[];
  /** Filter to direct messages addressed to a specific
   *  person. */
  readonly recipientPersonId?: string;
  /** ISO start of the time window (inclusive). */
  readonly from?: string;
  /** ISO end of the time window (exclusive). */
  readonly to?: string;
  /** Filter to posts from a specific source plugin. */
  readonly sourcePlugin?: string;
  /** Case-insensitive substring search on body + summary. */
  readonly search?: string;
  /** Only root posts (parentPostId IS NULL). Used by /feed
   *  thread-list view. */
  readonly rootPostsOnly?: boolean;
  /** Only posts with a non-null parentPostId. */
  readonly repliesOnly?: boolean;
  /** When true, include archived. Default false. */
  readonly includeArchived?: boolean;
  /** When true, include posts whose snoozedUntilAt is in
   *  the future. Default false. */
  readonly includeSnoozed?: boolean;
  /** Cap on returned posts. Default 200. */
  readonly limit?: number;
}

export interface FeedApi {
  /**
   * Push (upsert) a post into the feed. Idempotent on
   * (sourcePlugin, sourceId). Returns the canonical post
   * with the feed-assigned id.
   */
  publishPost(input: PublishPostInput): FeedPost;
  /**
   * Patch a post in place. Source plugin must match.
   */
  updatePost(
    id: string,
    patch: Partial<Omit<PublishPostInput, "sourcePlugin" | "sourceId">>,
    fromSourcePlugin: string,
  ): FeedPost | undefined;
  /**
   * Remove a post. Source plugin must match.
   */
  deletePost(id: string, fromSourcePlugin: string): boolean;
  /**
   * Remove every post matching the given (sourcePlugin,
   * sourceId) pairs.
   */
  deletePostsBySource(
    sourcePlugin: string,
    sourceIds: readonly string[],
  ): number;
  /**
   * Wipe every post published by `sourcePlugin`. Used on
   * seed reset.
   */
  resetSourcePlugin(sourcePlugin: string): number;
  /**
   * Query posts with the given filters. Results sorted by
   * `publishedAt desc` (most recent first).
   */
  listPosts(opts: ListPostsOptions): readonly FeedPost[];
  /**
   * Resolve a thread — every post in the `parentPostId`
   * lineage rooted at `rootPostId`, sorted asc so root
   * comes first.
   */
  getThread(rootPostId: string): readonly FeedPost[];
  /**
   * Convenience: derive the canonical post id from a
   * `(sourcePlugin, sourceId)` pair without first calling
   * publishPost. Returns `${sourcePlugin}:${sourceId}`.
   */
  postIdFor(sourcePlugin: string, sourceId: string): string;

  /* ─── M5b inbox-management gestures ──────────────────── */

  /**
   * Pin (or unpin) a post. `pinnedAt = null` clears the pin.
   * Pin state is GLOBAL (everyone in the post's visibility
   * scope sees the pin) — per-viewer pinning is a future
   * refinement.
   */
  pinPost(id: string, pinnedAt: string | null): FeedPost | undefined;
  /**
   * Snooze a post until the given ISO timestamp.
   * `snoozedUntilAt = null` clears the snooze immediately.
   * Snoozed posts are hidden by listPosts unless
   * `includeSnoozed: true`.
   */
  snoozePost(
    id: string,
    snoozedUntilAt: string | null,
  ): FeedPost | undefined;
  /**
   * Archive (or unarchive) a post. `archivedAt = null`
   * restores it to the active inbox. Archived posts are
   * hidden by listPosts unless `includeArchived: true`.
   */
  archivePost(
    id: string,
    archivedAt: string | null,
  ): FeedPost | undefined;
  /**
   * Mark a post read by the given person — pushes the id
   * into `acknowledgedByPersonIds`. Idempotent.
   */
  markPostRead(id: string, personaId: string): FeedPost | undefined;

  /* ─── M5c drafts ─────────────────────────────────────── */

  /**
   * Save (upsert) a composition draft. `threadId = null`
   * means a fresh-thread draft; `studentId` is required for
   * fresh-thread drafts (so the eventual publish has an
   * anchor) and ignored for replies.
   */
  saveDraft(input: FeedDraft): FeedDraft;
  /**
   * Drafts the viewer has in flight. Most recent first.
   */
  listDraftsForPersona(personaId: string): readonly FeedDraft[];
  /**
   * Read one draft. Returns undefined when no draft exists
   * for the (personaId, threadId | null, studentId) tuple.
   */
  readDraft(
    personaId: string,
    threadId: string | null,
    studentId: string | null,
  ): FeedDraft | undefined;
  /**
   * Discard a draft. Returns true when something was removed.
   */
  deleteDraft(
    personaId: string,
    threadId: string | null,
    studentId: string | null,
  ): boolean;
}

/**
 * Composer draft — one in-flight composition per viewer per
 * thread. The id is derived
 * `${personaId}:${threadId ?? "new"}:${studentId ?? "new"}`.
 */
export interface FeedDraft {
  readonly id: string;
  readonly personaId: string;
  readonly threadId: string | null;
  readonly studentId: string | null;
  readonly body: string;
  readonly recipientPersonIds?: readonly string[];
  /** Composer mode persisted with the draft. */
  readonly mode:
    | "compose"
    | "reply"
    | "reply-all"
    | "forward";
  readonly updatedAt: string;
}

export const feedApiRef = createApiRef<FeedApi>({
  id: "feed",
});

export const feedIndexRouteRef = createRouteRef({
  id: "feed.index",
});

export const threadDetailRouteRef = createRouteRef({
  id: "feed.thread",
});

/* ─── M5a server-action contracts ─────────────────────────── */

/**
 * Compose a NEW root post in the human-message namespace. The
 * action publishes a post via `feedApi.publishPost` with
 * sourcePlugin `feed.compose` and a generated sourceId. The
 * studentId is required (every post anchors to a child); the
 * recipientPersonIds optional list narrows visibility.
 */
export interface ComposePostInput {
  readonly studentId: string;
  readonly body: string;
  readonly summary?: string;
  readonly recipientPersonIds?: readonly string[];
}

export interface ComposePostOutput {
  readonly postId: string;
}

/**
 * Reply to an existing post. The reply inherits the root's
 * studentId + recipient set (callers may override
 * recipientPersonIds to broaden / narrow); parentPostId is
 * set to the post being replied to.
 */
export interface ReplyToPostInput {
  readonly parentPostId: string;
  readonly body: string;
  readonly recipientPersonIds?: readonly string[];
}

export interface ReplyToPostOutput {
  readonly postId: string;
}

export const composePostActionRef = createActionRef<
  ComposePostInput,
  ComposePostOutput
>({ id: "feed.composePost" });

export const replyToPostActionRef = createActionRef<
  ReplyToPostInput,
  ReplyToPostOutput
>({ id: "feed.replyToPost" });

/* ─── M5b inbox-gesture action refs ──────────────────────── */

export interface PinPostInput {
  readonly postId: string;
  readonly pin: boolean;
}
export interface SnoozePostInput {
  readonly postId: string;
  /** Hours from now to snooze. `0` clears the snooze. */
  readonly hours: number;
}
export interface ArchivePostInput {
  readonly postId: string;
  readonly archive: boolean;
}
export interface MarkPostReadInput {
  readonly postId: string;
}
export interface PostLifecycleOutput {
  readonly postId: string;
}

export const pinPostActionRef = createActionRef<
  PinPostInput,
  PostLifecycleOutput
>({ id: "feed.pinPost" });

export const snoozePostActionRef = createActionRef<
  SnoozePostInput,
  PostLifecycleOutput
>({ id: "feed.snoozePost" });

export const archivePostActionRef = createActionRef<
  ArchivePostInput,
  PostLifecycleOutput
>({ id: "feed.archivePost" });

export const markPostReadActionRef = createActionRef<
  MarkPostReadInput,
  PostLifecycleOutput
>({ id: "feed.markPostRead" });

/* ─── M5c drafts + recipients ────────────────────────────── */

export interface SaveDraftInput {
  readonly threadId: string | null;
  readonly studentId: string | null;
  readonly body: string;
  readonly recipientPersonIds?: readonly string[];
  readonly mode: "compose" | "reply" | "reply-all" | "forward";
}
export interface DraftOutput {
  readonly id: string;
}
export interface DeleteDraftInput {
  readonly threadId: string | null;
  readonly studentId: string | null;
}

export const saveDraftActionRef = createActionRef<
  SaveDraftInput,
  DraftOutput
>({ id: "feed.saveDraft" });

export const deleteDraftActionRef = createActionRef<
  DeleteDraftInput,
  DraftOutput
>({ id: "feed.deleteDraft" });

/**
 * Compose / reply / reply-all / forward — the existing
 * composePost + replyToPost actions already accept
 * recipientPersonIds. M5c adds the FORWARD action which
 * carries the parent's body forward into a new thread.
 */
export interface ForwardPostInput {
  readonly sourcePostId: string;
  readonly studentId: string;
  readonly body: string;
  readonly recipientPersonIds: readonly string[];
}
export interface ForwardPostOutput {
  readonly postId: string;
}
export const forwardPostActionRef = createActionRef<
  ForwardPostInput,
  ForwardPostOutput
>({ id: "feed.forwardPost" });

/* ─── Narrow cross-plugin reads the InboxPage needs ──────── */

/**
 * Narrow projection of the meetings plugin's MeetingsApi —
 * just the methods the feed InboxPage needs to compute
 * viewer-scope + render student names. Sharing the same
 * apiRef id (`plugin.meetings`) means the host registry
 * resolves this ref to the same impl the meetings plugin
 * registers; the feed plugin does NOT import the meetings
 * package directly, which keeps the dependency graph
 * acyclic. The shape is a structural subset — adding
 * methods to MeetingsApi (or removing the ones used here)
 * surfaces immediately at typecheck against the feed
 * surface.
 */
export interface StudentsScopeApi {
  listStudents(): readonly {
    readonly id: string;
    readonly firstName: string;
    readonly lastName: string;
  }[];
  listAccessibleStudentIds(
    personaId: string,
    personaKind: string,
  ): readonly string[];
}

export const studentsScopeApiRef = createApiRef<StudentsScopeApi>({
  id: "plugin.meetings",
});
