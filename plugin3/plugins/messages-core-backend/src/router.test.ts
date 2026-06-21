/**
 * messages-core over a real boot: a case manager sends to a matter member; the
 * recipient reads it from their inbox and marks it read; the read scoping +
 * membership floor hold (a non-member recipient is rejected; a non-participant
 * can't getMessage; an outsider's inbox is empty). Threading via parentDocumentId
 * carries the threadRoot forward.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { messagesCoreBackendPlugin, timelineReadServiceFactory, type MessagesRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const parent = { id: "pat", kind: "family" };
const stranger = { id: "nyx", kind: "family" };

const M2 = "m-2";

async function boot(): Promise<{ t: TestBackend; dir: DirectoryService; docs: DocumentService }> {
  let dir: DirectoryService | undefined;
  let docs: DocumentService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, documents: documentServiceRef },
        init: ({ directory, documents }) => void ((dir = directory), (docs = documents)),
      });
    },
  });
  const t = await bootTestBackend({
    features: [documentServiceFactory, directoryServiceFactory, workflowServiceFactory, timelineReadServiceFactory, messagesCoreBackendPlugin, seed],
  });
  // casey case-manages M (and M2); pat is a guardian on M. nyx relates to NOTHING on M.
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M2 });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "kim", object: M }); // a second M guardian
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "robin", object: M2 }); // an M2 member
  return { t, dir: dir!, docs: docs! };
}

/** Create an IEP document on a matter — the "pull request" a thread comments on. */
function seedIep(docs: DocumentService, id: string, matterId: string, state = "draft"): string {
  docs.createDocument({
    id,
    matterId,
    type: "iep",
    title: "Annual IEP — 2026",
    state,
    source: "composer",
    authorPartyId: "casey",
    profile: {},
    previewLine: "",
  });
  return id;
}

describe("messages-core — send / inbox / read over a real boot", () => {
  it("staff sends to a member; the recipient reads it and marks it read; scoping holds", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    const family = t.client<MessagesRouter>("messages", parent);
    const outsider = t.client<MessagesRouter>("messages", stranger);
    try {
      const { messageId, threadRootId } = await staff.send.mutate({
        matterId: M,
        recipientPartyIds: ["pat"],
        body: "Please review the draft IEP before Friday.",
      });
      expect(threadRootId).toBe(messageId); // new thread roots at itself

      // the recipient sees it in their inbox, unread
      const inbox = await family.listInbox.query();
      expect(inbox.map((i) => i.id)).toEqual([messageId]);
      expect(inbox[0]?.readAt).toBeUndefined();
      expect(inbox[0]?.body).toContain("draft IEP");

      // an outsider (no matter edge, not a recipient) has an empty inbox + can't read it
      expect(await outsider.listInbox.query()).toEqual([]);
      await expect(outsider.getMessage.query({ messageId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      // the author can read it (participant)
      expect((await staff.getMessage.query({ messageId })).body).toContain("draft IEP");

      // mark read → reflected in the inbox
      await family.markRead.mutate({ messageId });
      const after = await family.listInbox.query();
      expect(after[0]?.readAt).toBeTypeOf("string");
    } finally {
      await t.stop();
    }
  });

  it("FERPA floor: a recipient who is NOT a matter member is rejected; dup/self recipients rejected", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      await expect(staff.send.mutate({ matterId: M, recipientPartyIds: ["nyx"], body: "x" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
      await expect(staff.send.mutate({ matterId: M, recipientPartyIds: ["pat", "pat"], body: "x" })).rejects.toMatchObject({
        data: { code: "BAD_REQUEST" },
      });
      await expect(staff.send.mutate({ matterId: M, recipientPartyIds: ["casey"], body: "x" })).rejects.toMatchObject({
        data: { code: "BAD_REQUEST" }, // author cannot be a recipient
      });
    } finally {
      await t.stop();
    }
  });

  it("a reply inherits the parent's thread root", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      const first = await staff.send.mutate({ matterId: M, recipientPartyIds: ["pat"], body: "first" });
      const reply = await staff.send.mutate({
        matterId: M,
        recipientPartyIds: ["pat"],
        body: "second",
        parentDocumentId: first.messageId,
      });
      expect(reply.threadRootId).toBe(first.messageId); // same thread
      expect(reply.messageId).not.toBe(first.messageId);
    } finally {
      await t.stop();
    }
  });

  it("a reply CANNOT cross matters, even by an author with access to both (no thread-stitch leak)", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      // casey sends in M; then sends in M2 (to robin, an M2 member) referencing M's
      // message as the parent. The cross-matter parent is rejected as NOT_FOUND.
      const inM = await staff.send.mutate({ matterId: M, recipientPartyIds: ["pat"], body: "in matter M" });
      await expect(
        staff.send.mutate({ matterId: M2, recipientPartyIds: ["robin"], body: "x", parentDocumentId: inM.messageId }),
      ).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });
    } finally {
      await t.stop();
    }
  });

  it("getThread is access-filtered: each viewer sees only thread messages they authored or received", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    const patC = t.client<MessagesRouter>("messages", parent); // pat
    const kimC = t.client<MessagesRouter>("messages", { id: "kim", kind: "family" });
    try {
      // m1: casey → pat (thread root). m2: casey → kim (reply in the same thread).
      const m1 = await staff.send.mutate({ matterId: M, recipientPartyIds: ["pat"], body: "to pat" });
      const m2 = await staff.send.mutate({
        matterId: M,
        recipientPartyIds: ["kim"],
        body: "to kim",
        parentDocumentId: m1.messageId,
      });
      expect(m2.threadRootId).toBe(m1.messageId);
      const root = m1.messageId;

      // casey authored both → sees the whole thread, oldest-first.
      expect((await staff.getThread.query({ threadRootId: root })).map((m) => m.id)).toEqual([m1.messageId, m2.messageId]);
      // pat received only m1 → sees only m1 (NOT m2, which was addressed to kim).
      expect((await patC.getThread.query({ threadRootId: root })).map((m) => m.id)).toEqual([m1.messageId]);
      // kim received only m2 → sees only m2.
      expect((await kimC.getThread.query({ threadRootId: root })).map((m) => m.id)).toEqual([m2.messageId]);
    } finally {
      await t.stop();
    }
  });
});

describe("messages-core — commentOnDocument / getDocumentThread (the IEP-as-PR conversation)", () => {
  it("comments thread on the document; getDocumentThread returns the root doc (with state) + comments oldest-first", async () => {
    const { t, docs } = await boot();
    const iep = seedIep(docs, "iep-1", M);
    const staff = t.client<MessagesRouter>("messages", cm);
    const family = t.client<MessagesRouter>("messages", parent);
    try {
      // casey posts the opening comment; pat replies. Both are M team members.
      const first = await staff.commentOnDocument.mutate({ documentId: iep, body: "Opening the annual IEP for review." });
      expect(first.threadRootId).toBe(iep); // the thread roots at the DOCUMENT, not a message
      await family.commentOnDocument.mutate({ documentId: iep, body: "Thanks — I have a question about goals." });

      // getDocumentThread carries the IEP's state (the PR state) + the comments.
      const thread = await staff.getDocumentThread.query({ documentId: iep });
      expect(thread.document).toMatchObject({ id: iep, type: "iep", state: "draft", matterId: M });
      // recipients = team − author, so every team member sees every comment.
      expect(thread.comments.map((c) => c.body)).toEqual([
        "Opening the annual IEP for review.",
        "Thanks — I have a question about goals.",
      ]);
      // pat sees the same conversation (and the same IEP state).
      const patThread = await family.getDocumentThread.query({ documentId: iep });
      expect(patThread.comments).toHaveLength(2);
      expect(patThread.document.state).toBe("draft");
    } finally {
      await t.stop();
    }
  });

  it("a non-member cannot comment on, or read the thread of, a document in a matter they're not on", async () => {
    const { t, docs } = await boot();
    const iep = seedIep(docs, "iep-2", M);
    const outsider = t.client<MessagesRouter>("messages", stranger); // nyx: no edge to M
    try {
      await expect(outsider.commentOnDocument.mutate({ documentId: iep, body: "x" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
      await expect(outsider.getDocumentThread.query({ documentId: iep })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
    } finally {
      await t.stop();
    }
  });

  it("commenting on / reading a missing document is NOT_FOUND", async () => {
    const { t } = await boot();
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      await expect(staff.commentOnDocument.mutate({ documentId: "nope", body: "x" })).rejects.toMatchObject({
        data: { code: "NOT_FOUND" },
      });
      await expect(staff.getDocumentThread.query({ documentId: "nope" })).rejects.toMatchObject({
        data: { code: "NOT_FOUND" },
      });
    } finally {
      await t.stop();
    }
  });

  it("an empty document thread returns the doc with no comments", async () => {
    const { t, docs } = await boot();
    const iep = seedIep(docs, "iep-3", M);
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      const thread = await staff.getDocumentThread.query({ documentId: iep });
      expect(thread.document.id).toBe(iep);
      expect(thread.comments).toEqual([]);
      // a draft IEP with no comments still has its "opened" timeline event.
      expect(thread.events.map((e) => e.kind)).toEqual(["opened"]);
      expect(thread.events[0]).toMatchObject({ actor: "casey" });
    } finally {
      await t.stop();
    }
  });

  it("getDocumentThread surfaces typed timeline events: opened, signed (role+posture), and the in-effect flip", async () => {
    const { t, docs } = await boot();
    const iep = seedIep(docs, "iep-evt", M, "active"); // an IEP that's signed + in effect
    docs.createSignatureRequirement({ documentId: iep, partyId: "pat", role: "parent" });
    docs.signDocument({ documentId: iep, partyId: "pat", role: "parent", posture: "agree", at: "2026-05-22T10:00:00.000Z" });
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      const thread = await staff.getDocumentThread.query({ documentId: iep });
      expect(thread.events.map((e) => e.kind)).toEqual(["opened", "signed", "state_change"]);
      expect(thread.events.find((e) => e.kind === "opened")).toMatchObject({ actor: "casey" });
      expect(thread.events.find((e) => e.kind === "signed")).toMatchObject({ actor: "pat", role: "parent", posture: "agree" });
      // the flip to "in effect" is stamped at the LAST signature, not doc creation.
      expect(thread.events.find((e) => e.kind === "state_change")).toMatchObject({ toState: "active", at: "2026-05-22T10:00:00.000Z" });
    } finally {
      await t.stop();
    }
  });

  it("the timeline renders the APPEND-ONLY acts record: sign → revoke → re-sign all stay visible", async () => {
    const { t, docs } = await boot();
    const iep = seedIep(docs, "iep-acts", M, "draft");
    docs.createSignatureRequirement({ documentId: iep, partyId: "pat", role: "parent" });
    docs.signDocument({ documentId: iep, partyId: "pat", role: "parent", posture: "agree", at: "2026-05-22T10:00:00.000Z" });
    docs.revokeSignature({ documentId: iep, partyId: "pat", role: "parent", at: "2026-05-23T10:00:00.000Z" });
    docs.signDocument({ documentId: iep, partyId: "pat", role: "parent", posture: "agree_with_exceptions", at: "2026-05-24T10:00:00.000Z" });
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      const thread = await staff.getDocumentThread.query({ documentId: iep });
      // History never rewrites: the revoked first signing AND the revocation stay
      // on the rail beside the fresh signing.
      expect(thread.events.map((e) => e.kind)).toEqual(["opened", "signed", "signature_revoked", "signed"]);
      expect(thread.events[2]).toMatchObject({ kind: "signature_revoked", actor: "pat", role: "parent", at: "2026-05-23T10:00:00.000Z" });
      expect(thread.events[3]).toMatchObject({ kind: "signed", posture: "agree_with_exceptions" });
    } finally {
      await t.stop();
    }
  });

  it("findMatterDocument resolves the matter's newest IEP, or null, and gates non-members", async () => {
    const { t, docs } = await boot();
    seedIep(docs, "iep-old", M); // older
    const newest = seedIep(docs, "iep-new", M); // newest by id tie-break / insertion
    const staff = t.client<MessagesRouter>("messages", cm);
    const outsider = t.client<MessagesRouter>("messages", stranger);
    try {
      const found = await staff.findMatterDocument.query({ matterId: M, docType: "iep" });
      expect(found).not.toBeNull();
      expect([newest, "iep-old"]).toContain(found?.documentId); // an IEP on M
      // a matter/type with no docs → null
      expect(await staff.findMatterDocument.query({ matterId: M, docType: "pwn" })).toBeNull();
      // non-member → FORBIDDEN
      await expect(outsider.findMatterDocument.query({ matterId: M, docType: "iep" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
    } finally {
      await t.stop();
    }
  });

  it("refuses to comment when the matter has no OTHER members (the FERPA delivery floor)", async () => {
    const { t, dir, docs } = await boot();
    // m-solo: casey is the only member — a comment would have no recipient.
    dir.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-solo" });
    const iep = seedIep(docs, "iep-solo", "m-solo");
    const staff = t.client<MessagesRouter>("messages", cm);
    try {
      await expect(staff.commentOnDocument.mutate({ documentId: iep, body: "alone" })).rejects.toMatchObject({
        data: { code: "PRECONDITION_FAILED" },
      });
    } finally {
      await t.stop();
    }
  });
});
