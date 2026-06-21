/**
 * Server actions for plugin-feed (M5a).
 *
 * Two actions:
 *   - composePost  — root post (parentPostId undefined)
 *   - replyToPost  — reply to an existing post
 *
 * Both end up at `feedApi.publishPost` with the
 * `feed.compose` source plugin namespace. Source IDs are
 * `compose:${uuid}` (root) / `reply:${uuid}` (reply); the
 * compound `feed.compose:compose:${uuid}` becomes the
 * canonical post id.
 *
 * Encapsulation: human-authored posts share the same store
 * with system-emit posts, but their `sourcePlugin` namespace
 * (`feed.compose`) is distinct from domain-event publishers
 * (`plugin-meetings`, etc.) — so resetting one source never
 * wipes the other's content. The feed plugin owns its own
 * compose namespace.
 *
 * Policies are OPEN for M5a — the auth fence is the
 * persona-visibility filter on `listPosts` + the page's
 * relationship gate. Hardened policies (e.g. "must have a
 * relationship to this student") land in a later tranche.
 */
import {
  defineServerAction,
  identityApiRef,
  type PolicyRef,
} from "@plugin/core";
import {
  archivePostActionRef,
  composePostActionRef,
  deleteDraftActionRef,
  feedApiRef,
  forwardPostActionRef,
  markPostReadActionRef,
  pinPostActionRef,
  replyToPostActionRef,
  saveDraftActionRef,
  snoozePostActionRef,
  type ArchivePostInput,
  type ComposePostInput,
  type ComposePostOutput,
  type DeleteDraftInput,
  type DraftOutput,
  type ForwardPostInput,
  type ForwardPostOutput,
  type MarkPostReadInput,
  type PinPostInput,
  type PostLifecycleOutput,
  type ReplyToPostInput,
  type ReplyToPostOutput,
  type SaveDraftInput,
  type SnoozePostInput,
} from "./apiRefs.js";

const KIND_MESSAGE = "feed.message";
const FEED_COMPOSE_SOURCE = "feed.compose";

const OPEN_M5: PolicyRef = {
  kind: "open",
  reason:
    "M5a — compose/reply rely on page-level relationship gate + " +
    "persona-visibility filter; hardened policy lands with M5c.",
};

function requireString(
  v: unknown,
  field: string,
  ctx: string,
): string {
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`${ctx}: input.${field} must be a non-empty string`);
  }
  return v;
}

function optionalStringArray(
  v: unknown,
  field: string,
  ctx: string,
): readonly string[] | undefined {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v)) {
    throw new Error(`${ctx}: input.${field} must be an array if provided`);
  }
  return v.map((entry, i) =>
    requireString(entry, `${field}[${String(i)}]`, ctx),
  );
}

export const composePost = defineServerAction({
  name: "composePost",
  ref: composePostActionRef,
  policy: OPEN_M5,
  targetShape: { studentId: "string" },
  validateInput(raw): ComposePostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("composePost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const studentId = requireString(r.studentId, "studentId", "composePost");
    const body = requireString(r.body, "body", "composePost");
    const summary =
      typeof r.summary === "string" && r.summary.length > 0
        ? r.summary
        : undefined;
    const recipientPersonIds = optionalStringArray(
      r.recipientPersonIds,
      "recipientPersonIds",
      "composePost",
    );
    return {
      studentId,
      body,
      ...(summary !== undefined ? { summary } : {}),
      ...(recipientPersonIds !== undefined ? { recipientPersonIds } : {}),
    };
  },
  async handler(input, ctx): Promise<ComposePostOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona = identity !== undefined
      ? await identity.getActivePersona()
      : undefined;
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("composePost: feed api not registered");
    }
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_composed",
      severityLevel: "low",
      meta: {
        studentId: input.studentId,
        byActor: ctx.actor,
      },
    });
    try {
      const sourceId = `compose:${crypto.randomUUID()}`;
      const post = feed.publishPost({
        sourcePlugin: FEED_COMPOSE_SOURCE,
        sourceId,
        studentId: input.studentId,
        kind: KIND_MESSAGE,
        authorPersonId: persona?.id ?? null,
        ...(persona === undefined ? { authorLabel: "Unknown sender" } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        body: input.body,
        ...(input.recipientPersonIds !== undefined
          ? { recipientPersonIds: input.recipientPersonIds }
          : {}),
        tone: "neutral",
        publishedAt: new Date().toISOString(),
      });
      await evt.success({ postId: post.id });
      return { postId: post.id };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

function requireBoolean(
  v: unknown,
  field: string,
  ctx: string,
): boolean {
  if (typeof v !== "boolean") {
    throw new Error(`${ctx}: input.${field} must be a boolean`);
  }
  return v;
}

function requireNumber(v: unknown, field: string, ctx: string): number {
  if (typeof v !== "number" || Number.isNaN(v)) {
    throw new Error(`${ctx}: input.${field} must be a number`);
  }
  return v;
}


export const pinPost = defineServerAction({
  name: "pinPost",
  ref: pinPostActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): PinPostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("pinPost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      postId: requireString(r.postId, "postId", "pinPost"),
      pin: requireBoolean(r.pin, "pin", "pinPost"),
    };
  },
  async handler(input, ctx): Promise<PostLifecycleOutput> {
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("feed api not registered");
    }
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_pinned",
      severityLevel: "low",
      meta: { postId: input.postId, pin: input.pin, byActor: ctx.actor },
    });
    try {
      const updated = feed.pinPost(
        input.postId,
        input.pin ? new Date().toISOString() : null,
      );
      if (updated === undefined) {
        throw new Error(`pinPost: post "${input.postId}" not found`);
      }
      await evt.success({ postId: input.postId });
      return { postId: input.postId };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const snoozePost = defineServerAction({
  name: "snoozePost",
  ref: snoozePostActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): SnoozePostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("snoozePost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      postId: requireString(r.postId, "postId", "snoozePost"),
      hours: requireNumber(r.hours, "hours", "snoozePost"),
    };
  },
  async handler(input, ctx): Promise<PostLifecycleOutput> {
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("feed api not registered");
    }
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_snoozed",
      severityLevel: "low",
      meta: {
        postId: input.postId,
        hours: input.hours,
        byActor: ctx.actor,
      },
    });
    try {
      const until =
        input.hours <= 0
          ? null
          : new Date(Date.now() + input.hours * 3600 * 1000).toISOString();
      const updated = feed.snoozePost(input.postId, until);
      if (updated === undefined) {
        throw new Error(`snoozePost: post "${input.postId}" not found`);
      }
      await evt.success({ postId: input.postId });
      return { postId: input.postId };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const archivePost = defineServerAction({
  name: "archivePost",
  ref: archivePostActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): ArchivePostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("archivePost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      postId: requireString(r.postId, "postId", "archivePost"),
      archive: requireBoolean(r.archive, "archive", "archivePost"),
    };
  },
  async handler(input, ctx): Promise<PostLifecycleOutput> {
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("feed api not registered");
    }
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_archived",
      severityLevel: "low",
      meta: {
        postId: input.postId,
        archive: input.archive,
        byActor: ctx.actor,
      },
    });
    try {
      const updated = feed.archivePost(
        input.postId,
        input.archive ? new Date().toISOString() : null,
      );
      if (updated === undefined) {
        throw new Error(`archivePost: post "${input.postId}" not found`);
      }
      await evt.success({ postId: input.postId });
      return { postId: input.postId };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const markPostRead = defineServerAction({
  name: "markPostRead",
  ref: markPostReadActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): MarkPostReadInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("markPostRead: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      postId: requireString(r.postId, "postId", "markPostRead"),
    };
  },
  async handler(input, ctx): Promise<PostLifecycleOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona =
      identity !== undefined ? await identity.getActivePersona() : undefined;
    if (persona === undefined || persona === null) {
      throw new Error("markPostRead: no active persona");
    }
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("feed api not registered");
    }
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_read",
      severityLevel: "low",
      meta: { postId: input.postId, personaId: persona.id },
    });
    try {
      const updated = feed.markPostRead(input.postId, persona.id);
      if (updated === undefined) {
        throw new Error(`markPostRead: post "${input.postId}" not found`);
      }
      await evt.success({ postId: input.postId });
      return { postId: input.postId };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const forwardPost = defineServerAction({
  name: "forwardPost",
  ref: forwardPostActionRef,
  policy: OPEN_M5,
  targetShape: { studentId: "string" },
  validateInput(raw): ForwardPostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("forwardPost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const recipientPersonIds = optionalStringArray(
      r.recipientPersonIds,
      "recipientPersonIds",
      "forwardPost",
    );
    return {
      sourcePostId: requireString(r.sourcePostId, "sourcePostId", "forwardPost"),
      studentId: requireString(r.studentId, "studentId", "forwardPost"),
      body: requireString(r.body, "body", "forwardPost"),
      recipientPersonIds: recipientPersonIds ?? [],
    };
  },
  async handler(input, ctx): Promise<ForwardPostOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona =
      identity !== undefined ? await identity.getActivePersona() : undefined;
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) throw new Error("forwardPost: feed api not registered");
    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_forwarded",
      severityLevel: "low",
      meta: {
        sourcePostId: input.sourcePostId,
        studentId: input.studentId,
        byActor: ctx.actor,
      },
    });
    try {
      const sourceId = `forward:${crypto.randomUUID()}`;
      const post = feed.publishPost({
        sourcePlugin: FEED_COMPOSE_SOURCE,
        sourceId,
        studentId: input.studentId,
        kind: KIND_MESSAGE,
        authorPersonId: persona?.id ?? null,
        ...(persona === undefined ? { authorLabel: "Unknown sender" } : {}),
        body: input.body,
        ...(input.recipientPersonIds.length > 0
          ? { recipientPersonIds: input.recipientPersonIds }
          : {}),
        tone: "neutral",
        publishedAt: new Date().toISOString(),
        tags: ["forward"],
      });
      await evt.success({ postId: post.id });
      return { postId: post.id };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const saveDraft = defineServerAction({
  name: "saveDraft",
  ref: saveDraftActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): SaveDraftInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("saveDraft: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const threadId =
      typeof r.threadId === "string" && r.threadId.length > 0
        ? r.threadId
        : null;
    const studentId =
      typeof r.studentId === "string" && r.studentId.length > 0
        ? r.studentId
        : null;
    const body = typeof r.body === "string" ? r.body : "";
    const recipientPersonIds = optionalStringArray(
      r.recipientPersonIds,
      "recipientPersonIds",
      "saveDraft",
    );
    const modeRaw = r.mode;
    const mode =
      modeRaw === "compose" ||
      modeRaw === "reply" ||
      modeRaw === "reply-all" ||
      modeRaw === "forward"
        ? modeRaw
        : "compose";
    return {
      threadId,
      studentId,
      body,
      ...(recipientPersonIds !== undefined ? { recipientPersonIds } : {}),
      mode,
    };
  },
  async handler(input, ctx): Promise<DraftOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona =
      identity !== undefined ? await identity.getActivePersona() : undefined;
    if (persona === undefined || persona === null) {
      throw new Error("saveDraft: no active persona");
    }
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) throw new Error("saveDraft: feed api not registered");
    const now = new Date().toISOString();
    const draft = feed.saveDraft({
      id: `${persona.id}:${input.threadId ?? "new"}:${input.studentId ?? "new"}`,
      personaId: persona.id,
      threadId: input.threadId,
      studentId: input.studentId,
      body: input.body,
      ...(input.recipientPersonIds !== undefined
        ? { recipientPersonIds: input.recipientPersonIds }
        : {}),
      mode: input.mode,
      updatedAt: now,
    });
    return { id: draft.id };
  },
});

export const deleteDraft = defineServerAction({
  name: "deleteDraft",
  ref: deleteDraftActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): DeleteDraftInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("deleteDraft: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      threadId:
        typeof r.threadId === "string" && r.threadId.length > 0
          ? r.threadId
          : null,
      studentId:
        typeof r.studentId === "string" && r.studentId.length > 0
          ? r.studentId
          : null,
    };
  },
  async handler(input, ctx): Promise<DraftOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona =
      identity !== undefined ? await identity.getActivePersona() : undefined;
    if (persona === undefined || persona === null) {
      throw new Error("deleteDraft: no active persona");
    }
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined)
      throw new Error("deleteDraft: feed api not registered");
    feed.deleteDraft(persona.id, input.threadId, input.studentId);
    return {
      id: `${persona.id}:${input.threadId ?? "new"}:${input.studentId ?? "new"}`,
    };
  },
});

export const replyToPost = defineServerAction({
  name: "replyToPost",
  ref: replyToPostActionRef,
  policy: OPEN_M5,
  targetShape: {},
  validateInput(raw): ReplyToPostInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("replyToPost: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const parentPostId = requireString(
      r.parentPostId,
      "parentPostId",
      "replyToPost",
    );
    const body = requireString(r.body, "body", "replyToPost");
    const recipientPersonIds = optionalStringArray(
      r.recipientPersonIds,
      "recipientPersonIds",
      "replyToPost",
    );
    return {
      parentPostId,
      body,
      ...(recipientPersonIds !== undefined ? { recipientPersonIds } : {}),
    };
  },
  async handler(input, ctx): Promise<ReplyToPostOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    const persona = identity !== undefined
      ? await identity.getActivePersona()
      : undefined;
    const feed = ctx.api.getOptional(feedApiRef);
    if (feed === undefined) {
      throw new Error("replyToPost: feed api not registered");
    }

    // Resolve the parent post to inherit studentId + recipient set.
    const thread = feed.getThread(input.parentPostId);
    const parent = thread.find((p) => p.id === input.parentPostId);
    if (parent === undefined) {
      throw new Error(
        `replyToPost: parent post "${input.parentPostId}" not found`,
      );
    }

    const evt = ctx.auditor.createEvent({
      eventId: "feed.post_replied",
      severityLevel: "low",
      meta: {
        studentId: parent.studentId,
        parentPostId: input.parentPostId,
        byActor: ctx.actor,
      },
    });
    try {
      const sourceId = `reply:${crypto.randomUUID()}`;
      const recipients =
        input.recipientPersonIds ?? parent.recipientPersonIds;
      const post = feed.publishPost({
        sourcePlugin: FEED_COMPOSE_SOURCE,
        sourceId,
        studentId: parent.studentId,
        kind: KIND_MESSAGE,
        authorPersonId: persona?.id ?? null,
        ...(persona === undefined ? { authorLabel: "Unknown sender" } : {}),
        body: input.body,
        ...(recipients !== undefined ? { recipientPersonIds: recipients } : {}),
        parentPostId: input.parentPostId,
        tone: "neutral",
        publishedAt: new Date().toISOString(),
      });
      await evt.success({ postId: post.id });
      return { postId: post.id };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});
