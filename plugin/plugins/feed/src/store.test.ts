/**
 * Feed plugin store tests — verify the push API contract
 * against a real SQLite db.
 *
 * Coverage:
 *   - publishPost upsert (idempotency on sourcePlugin+sourceId).
 *   - cross-plugin update / delete rejection.
 *   - persona-visibility filter on listPosts:
 *       admin/auditor see everything;
 *       other personas gated by visibility allowlist + recipientPersonIds.
 *   - studentId / studentIds / kinds / search / time-window filters.
 *   - archive + snooze filters.
 *   - rootPostsOnly filter.
 *   - getThread walks parentPostId lineage (up + down).
 */
import { describe, expect, it, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { applySqliteSchema } from "@plugin/runtime";
import { bindFeedStoreDb, getFeedStore } from "./store.js";
import { feedDrafts, feedPosts } from "./tables.js";

function freshDb(): ReturnType<typeof drizzle> {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  applySqliteSchema(db, [feedPosts, feedDrafts]);
  return db;
}

beforeEach(() => {
  const db = freshDb();
  bindFeedStoreDb(db as unknown as Parameters<typeof bindFeedStoreDb>[0]);
});

const baseInput = {
  sourcePlugin: "meetings",
  sourceId: "m1:proposed",
  studentId: "s1",
  kind: "meeting.proposed",
  authorPersonId: null,
  authorLabel: "Casework system",
  body: "Meeting proposed for Annie Kowalski.",
  tone: "neutral" as const,
  publishedAt: "2026-05-25T10:00:00.000Z",
};

describe("feed.publishPost", () => {
  it("creates a post with derived id and reads it back via listPosts", () => {
    const store = getFeedStore();
    const post = store.publishPost(baseInput);
    expect(post.id).toBe("meetings:m1:proposed");
    expect(post.kind).toBe("meeting.proposed");
    const all = store.listPosts({
      personaId: "cm1",
      personaKind: "case_manager",
      studentId: "s1",
    });
    expect(all).toHaveLength(1);
    expect(all[0]?.id).toBe("meetings:m1:proposed");
  });

  it("is idempotent on (sourcePlugin, sourceId) — re-publish replaces", () => {
    const store = getFeedStore();
    store.publishPost(baseInput);
    store.publishPost({ ...baseInput, body: "Updated body" });
    const all = store.listPosts({
      personaId: "cm1",
      personaKind: "case_manager",
      studentId: "s1",
    });
    expect(all).toHaveLength(1);
    expect(all[0]?.body).toBe("Updated body");
  });

  it("preserves optional arrays through round-trip", () => {
    const store = getFeedStore();
    store.publishPost({
      ...baseInput,
      tags: ["pwn", "draft"],
      citations: ["IDEA §300.322"],
      recipientPersonIds: ["fam1", "fam2"],
      acknowledgedByPersonIds: ["fam1"],
    });
    const [post] = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(post?.tags).toEqual(["pwn", "draft"]);
    expect(post?.citations).toEqual(["IDEA §300.322"]);
    expect(post?.recipientPersonIds).toEqual(["fam1", "fam2"]);
    expect(post?.acknowledgedByPersonIds).toEqual(["fam1"]);
  });
});

describe("feed.updatePost + deletePost", () => {
  it("rejects updates from a different source plugin", () => {
    const store = getFeedStore();
    store.publishPost(baseInput);
    expect(() =>
      store.updatePost(
        "meetings:m1:proposed",
        { body: "stolen body" },
        "evil-plugin",
      ),
    ).toThrow(/cannot update/);
  });

  it("applies a patch in place", () => {
    const store = getFeedStore();
    store.publishPost(baseInput);
    const updated = store.updatePost(
      "meetings:m1:proposed",
      { body: "Revised", pinnedAt: "2026-05-25T12:00:00.000Z" },
      "meetings",
    );
    expect(updated?.body).toBe("Revised");
    expect(updated?.pinnedAt).toBe("2026-05-25T12:00:00.000Z");
  });

  it("rejects delete from a different source plugin", () => {
    const store = getFeedStore();
    store.publishPost(baseInput);
    expect(() =>
      store.deletePost("meetings:m1:proposed", "evil-plugin"),
    ).toThrow(/cannot delete/);
  });

  it("deletes a post when source plugin matches", () => {
    const store = getFeedStore();
    store.publishPost(baseInput);
    expect(store.deletePost("meetings:m1:proposed", "meetings")).toBe(true);
    expect(
      store.listPosts({
        personaId: "adm1",
        personaKind: "administrator",
      }),
    ).toHaveLength(0);
  });
});

describe("feed.deletePostsBySource + resetSourcePlugin", () => {
  it("deletePostsBySource removes only the matching pairs", () => {
    const store = getFeedStore();
    store.publishPost({ ...baseInput, sourceId: "m1:proposed" });
    store.publishPost({
      ...baseInput,
      sourceId: "m1:notice",
      kind: "meeting.notice-sent",
    });
    store.publishPost({
      ...baseInput,
      sourcePlugin: "routing",
      sourceId: "r1:broadcast",
      kind: "broadcast",
    });
    const removed = store.deletePostsBySource("meetings", ["m1:proposed"]);
    expect(removed).toBe(1);
    const all = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(all.map((p) => p.id).sort()).toEqual([
      "meetings:m1:notice",
      "routing:r1:broadcast",
    ]);
  });

  it("resetSourcePlugin wipes every post from one plugin", () => {
    const store = getFeedStore();
    store.publishPost({ ...baseInput, sourceId: "m1:proposed" });
    store.publishPost({ ...baseInput, sourceId: "m1:notice" });
    store.publishPost({
      ...baseInput,
      sourcePlugin: "routing",
      sourceId: "r1:broadcast",
    });
    const removed = store.resetSourcePlugin("meetings");
    expect(removed).toBe(2);
    const all = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(all).toHaveLength(1);
    expect(all[0]?.sourcePlugin).toBe("routing");
  });
});

describe("feed.listPosts — persona visibility", () => {
  it("admin sees every post regardless of visibility", () => {
    const store = getFeedStore();
    store.publishPost({
      ...baseInput,
      sourceId: "m1:internal",
      visibility: ["case_manager", "special_ed_teacher"],
    });
    const all = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(all).toHaveLength(1);
  });

  it("hides posts whose visibility allowlist excludes the viewer kind", () => {
    const store = getFeedStore();
    store.publishPost({
      ...baseInput,
      sourceId: "m1:internal",
      visibility: ["case_manager"],
    });
    const familyView = store.listPosts({
      personaId: "fam1",
      personaKind: "family",
    });
    expect(familyView).toHaveLength(0);
    const cmView = store.listPosts({
      personaId: "cm1",
      personaKind: "case_manager",
    });
    expect(cmView).toHaveLength(1);
  });

  it("shows posts to a recipient even when visibility excludes their kind", () => {
    const store = getFeedStore();
    store.publishPost({
      ...baseInput,
      sourceId: "m1:targeted",
      visibility: ["case_manager"],
      recipientPersonIds: ["fam1"],
    });
    const view = store.listPosts({
      personaId: "fam1",
      personaKind: "family",
    });
    expect(view).toHaveLength(1);
  });
});

describe("feed.listPosts — filters", () => {
  it("kinds filter narrows results", () => {
    const store = getFeedStore();
    store.publishPost({ ...baseInput, sourceId: "m1:proposed", kind: "meeting.proposed" });
    store.publishPost({ ...baseInput, sourceId: "m1:notice", kind: "meeting.notice-sent" });
    const onlyNotices = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
      kinds: ["meeting.notice-sent"],
    });
    expect(onlyNotices).toHaveLength(1);
    expect(onlyNotices[0]?.kind).toBe("meeting.notice-sent");
  });

  it("studentIds filter scopes to a viewer's caseload", () => {
    const store = getFeedStore();
    store.publishPost({ ...baseInput, sourceId: "a", studentId: "s1" });
    store.publishPost({ ...baseInput, sourceId: "b", studentId: "s2" });
    store.publishPost({ ...baseInput, sourceId: "c", studentId: "s3" });
    const scoped = store.listPosts({
      personaId: "cm1",
      personaKind: "case_manager",
      studentIds: ["s1", "s3"],
    });
    expect(scoped.map((p) => p.studentId).sort()).toEqual(["s1", "s3"]);
  });

  it("search filter matches case-insensitive substrings on body/summary", () => {
    const store = getFeedStore();
    store.publishPost({ ...baseInput, sourceId: "a", body: "Notice sent to Pat Rivera." });
    store.publishPost({ ...baseInput, sourceId: "b", body: "Consensus reached." });
    const hits = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
      search: "rivera",
    });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.body).toContain("Pat Rivera");
  });

  it("hides archived posts by default; surfaces when includeArchived", () => {
    const store = getFeedStore();
    store.publishPost({
      ...baseInput,
      sourceId: "old",
      archivedAt: "2026-05-20T00:00:00.000Z",
    });
    store.publishPost({ ...baseInput, sourceId: "new" });
    const def = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(def).toHaveLength(1);
    expect(def[0]?.sourceId).toBe("new");
    const all = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
      includeArchived: true,
    });
    expect(all).toHaveLength(2);
  });

  it("hides posts snoozed into the future; surfaces past-due snoozes", () => {
    const store = getFeedStore();
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    store.publishPost({
      ...baseInput,
      sourceId: "snoozed",
      snoozedUntilAt: future,
    });
    store.publishPost({
      ...baseInput,
      sourceId: "unsnoozed",
      snoozedUntilAt: past,
    });
    const def = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
    });
    expect(def.map((p) => p.sourceId).sort()).toEqual(["unsnoozed"]);
  });

  it("rootPostsOnly filter hides replies", () => {
    const store = getFeedStore();
    const root = store.publishPost({
      ...baseInput,
      sourceId: "root",
      kind: "message",
    });
    store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "reply1",
      kind: "message",
      parentPostId: root.id,
      body: "First reply",
    });
    const roots = store.listPosts({
      personaId: "adm1",
      personaKind: "administrator",
      rootPostsOnly: true,
    });
    expect(roots).toHaveLength(1);
    expect(roots[0]?.id).toBe(root.id);
  });
});

describe("feed.getThread", () => {
  it("returns root + replies in chronological asc order", () => {
    const store = getFeedStore();
    const root = store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "root",
      kind: "message",
      publishedAt: "2026-05-25T10:00:00.000Z",
    });
    store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "reply2",
      kind: "message",
      parentPostId: root.id,
      publishedAt: "2026-05-25T10:02:00.000Z",
    });
    store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "reply1",
      kind: "message",
      parentPostId: root.id,
      publishedAt: "2026-05-25T10:01:00.000Z",
    });
    const thread = store.getThread(root.id);
    expect(thread.map((p) => p.sourceId)).toEqual([
      "root",
      "reply1",
      "reply2",
    ]);
  });

  it("walks up from a leaf to find the true root", () => {
    const store = getFeedStore();
    const root = store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "root",
      kind: "message",
    });
    const leaf = store.publishPost({
      ...baseInput,
      sourcePlugin: "feed.composer",
      sourceId: "leaf",
      kind: "message",
      parentPostId: root.id,
    });
    const thread = store.getThread(leaf.id);
    expect(thread.map((p) => p.sourceId)).toEqual(["root", "leaf"]);
  });
});

describe("feed lifecycle gestures (pin / snooze / archive / read)", () => {
  it("pinPost sets and clears pinnedAt", () => {
    const store = getFeedStore();
    const post = store.publishPost(baseInput);
    const pinned = store.pinPost(post.id, "2026-06-01T00:00:00.000Z");
    expect(pinned?.pinnedAt).toBe("2026-06-01T00:00:00.000Z");
    const unpinned = store.pinPost(post.id, null);
    expect(unpinned?.pinnedAt).toBeUndefined();
  });

  it("snoozePost hides the post from listPosts by default", () => {
    const store = getFeedStore();
    const post = store.publishPost(baseInput);
    const future = new Date(Date.now() + 3600 * 1000).toISOString();
    store.snoozePost(post.id, future);
    const visible = store.listPosts({
      personaId: "cm1",
      personaKind: "administrator",
      studentId: "s1",
    });
    expect(visible).toEqual([]);
    const withSnoozed = store.listPosts({
      personaId: "cm1",
      personaKind: "administrator",
      studentId: "s1",
      includeSnoozed: true,
    });
    expect(withSnoozed.map((p) => p.id)).toEqual([post.id]);
  });

  it("archivePost hides until includeArchived", () => {
    const store = getFeedStore();
    const post = store.publishPost(baseInput);
    store.archivePost(post.id, "2026-06-01T00:00:00.000Z");
    expect(
      store.listPosts({
        personaId: "cm1",
        personaKind: "administrator",
        studentId: "s1",
      }),
    ).toEqual([]);
    expect(
      store.listPosts({
        personaId: "cm1",
        personaKind: "administrator",
        studentId: "s1",
        includeArchived: true,
      }).length,
    ).toBe(1);
  });

  it("markPostRead is idempotent", () => {
    const store = getFeedStore();
    const post = store.publishPost(baseInput);
    const first = store.markPostRead(post.id, "cm1");
    expect(first?.acknowledgedByPersonIds).toEqual(["cm1"]);
    const second = store.markPostRead(post.id, "cm1");
    expect(second?.acknowledgedByPersonIds).toEqual(["cm1"]);
    const third = store.markPostRead(post.id, "fam1");
    expect(third?.acknowledgedByPersonIds).toEqual(["cm1", "fam1"]);
  });
});

describe("feed drafts (saveDraft / readDraft / deleteDraft)", () => {
  it("upserts a draft and reads it back", () => {
    const store = getFeedStore();
    const draft = store.saveDraft({
      id: "ignored-by-store",
      personaId: "cm1",
      threadId: null,
      studentId: "s1",
      body: "Hello family,",
      recipientPersonIds: ["fam1"],
      mode: "compose",
      updatedAt: "2026-05-25T10:00:00.000Z",
    });
    expect(draft.body).toBe("Hello family,");
    expect(store.readDraft("cm1", null, "s1")?.body).toBe("Hello family,");
  });

  it("scopes drafts per persona + thread + student", () => {
    const store = getFeedStore();
    store.saveDraft({
      id: "x",
      personaId: "cm1",
      threadId: "t1",
      studentId: null,
      body: "Reply to thread t1",
      mode: "reply",
      updatedAt: "2026-05-25T10:00:00.000Z",
    });
    store.saveDraft({
      id: "y",
      personaId: "cm1",
      threadId: null,
      studentId: "s2",
      body: "Compose about s2",
      mode: "compose",
      updatedAt: "2026-05-25T10:01:00.000Z",
    });
    const drafts = store.listDraftsForPersona("cm1");
    expect(drafts).toHaveLength(2);
    expect(drafts[0]?.body).toBe("Compose about s2"); // newer first
    expect(store.listDraftsForPersona("fam1")).toEqual([]);
  });

  it("deletes the matching draft only", () => {
    const store = getFeedStore();
    store.saveDraft({
      id: "x",
      personaId: "cm1",
      threadId: null,
      studentId: "s1",
      body: "keep",
      mode: "compose",
      updatedAt: "2026-05-25T10:00:00.000Z",
    });
    store.saveDraft({
      id: "y",
      personaId: "cm1",
      threadId: "t1",
      studentId: null,
      body: "drop",
      mode: "reply",
      updatedAt: "2026-05-25T10:00:00.000Z",
    });
    expect(store.deleteDraft("cm1", "t1", null)).toBe(true);
    expect(store.listDraftsForPersona("cm1")).toHaveLength(1);
    expect(store.deleteDraft("cm1", "t1", null)).toBe(false);
  });
});
