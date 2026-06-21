/**
 * Messages plugin contract tests — drives `messages.send`,
 * `messages.markRead`, and `messages.commentOnDocument` through the
 * host registry. Verifies:
 *   - Excluded kinds (system + auditor for send/comment; only system
 *     for markRead) deny via the framework's policy stage.
 *   - System actor cannot author through the UI path (its kind is
 *     blocked at the policy boundary; system writes go through
 *     `MessageApi.sendSystemMessage` from other plugins, not via
 *     `messages.send`).
 *   - Author and recipients are disjoint — the handler refuses an
 *     author who appears in their own recipient list.
 *   - Audit rows reflect the policy mode and id.
 */
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import {
  InMemoryAuditWriter,
  createTestHost,
  type HostInstance,
} from "@plugin/runtime";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const PAT: AccessPrincipal = { personId: "pat-rivera", kind: "family" };
const SAM: AccessPrincipal = {
  personId: "sam-davies",
  kind: "special_ed_teacher",
};
const AUDITOR: AccessPrincipal = { personId: "auditor-x", kind: "auditor" };
const SYSTEM: AccessPrincipal = { personId: "party-system", kind: "system" };

interface Booted {
  host: HostInstance;
  auditWriter: InMemoryAuditWriter;
}

async function boot(): Promise<Booted> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const dbClient = drizzle(sqlite);
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
      workflowPlugin,
      pwnPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, auditWriter: host.auditor.writer as InMemoryAuditWriter };
}

describe("messages.send", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("case_manager sends to family: succeeds with a messageId", async () => {
    const result = await booted.host.serverActionRegistry.run<{
      readonly messageId: string;
      readonly threadRootId: string;
    }>(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId],
        body: "Hi, this is a test message.",
        subject: "Test",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.messageId.length).toBeGreaterThan(0);
    expect(result.value.threadRootId).toBe(result.value.messageId);
  });

  it("send publishes a messages.inbox realtime event for the recipients", async () => {
    interface InboxEvt {
      readonly recipientPartyIds: readonly string[];
      readonly matterId: string;
      readonly messageId: string;
    }
    const received: InboxEvt[] = [];
    booted.host.realtimeBus.subscribe<InboxEvt>("messages.inbox", (e) => {
      received.push(e);
    });

    const result = await booted.host.serverActionRegistry.run<{
      readonly messageId: string;
      readonly threadRootId: string;
    }>(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId],
        body: "ping",
        subject: "Test",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(received).toHaveLength(1);
    expect(received[0]?.recipientPartyIds).toEqual([PAT.personId]);
    expect(received[0]?.matterId).toBe("demo-001");
    expect(received[0]?.messageId).toBe(result.value.messageId);
  });

  it("system actor attempts send: denied (federal floor excludes system)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId],
        body: "Bot message",
      },
      { actor: SYSTEM.personId, principal: SYSTEM },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("policy:");
    const audit = booted.auditWriter.drain();
    expect(
      audit.find(
        (r) =>
          r.eventId === "access_control.denied" &&
          r.meta?.["policyId"] === "messages.send",
      ),
    ).toBeDefined();
  });

  it("auditor attempts send: denied (federal floor excludes auditor)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId],
        body: "Just observing",
      },
      { actor: AUDITOR.personId, principal: AUDITOR },
    );
    expect(result.ok).toBe(false);
  });

  it("self-recipient: handler rejects (author ⊥ recipients invariant)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [CASEY.personId, PAT.personId],
        body: "Including myself",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("disjoint");
  });

  it("empty body: validateInput rejects before policy/handler", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId],
        body: "   ",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("body is required");
  });

  it("recipient with no edge to the matter is rejected (recipient mis-scoping)", async () => {
    // Casey is authorized on demo-001, but a crafted POST naming a party
    // with no relationship to the matter must be refused — no orphan
    // msg_recipients row, no unguarded disclosure surface for a non-member.
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: ["party-with-no-edge-to-demo-001"],
        body: "Should not be deliverable.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("not members of matter");
  });

  it("empty recipient list: validateInput rejects", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [],
        body: "Empty",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("non-empty");
  });
});

describe("messages.markRead", () => {
  let booted: Booted;
  let messageId: string;
  beforeEach(async () => {
    booted = await boot();
    const send = await booted.host.serverActionRegistry.run<{
      readonly messageId: string;
    }>(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: [PAT.personId, SAM.personId],
        body: "Round-trip mark-read test",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    if (!send.ok) throw new Error("setup failed: " + send.error);
    messageId = send.value.messageId;
    booted.auditWriter.drain();
  });

  it("recipient marks read: succeeds; idempotent", async () => {
    const first = await booted.host.serverActionRegistry.run(
      "messages.markRead",
      { messageId, accessorRole: PAT.kind },
      { actor: PAT.personId, principal: PAT },
    );
    expect(first.ok).toBe(true);

    const second = await booted.host.serverActionRegistry.run(
      "messages.markRead",
      { messageId, accessorRole: PAT.kind },
      { actor: PAT.personId, principal: PAT },
    );
    expect(second.ok).toBe(true);
  });

  it("auditor reads: succeeds (auditors are read-side)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.markRead",
      { messageId, accessorRole: AUDITOR.kind },
      { actor: AUDITOR.personId, principal: AUDITOR },
    );
    expect(result.ok).toBe(true);
  });

  it("listUnreadDocumentIds returns only the party's unread docs (batched inbox unread)", async () => {
    const messages = booted.host.apiRegistry.get(
      (await import("@plugin/plugin-messages")).messageApiRef,
    );
    // PAT is a recipient and hasn't read it → unread.
    expect([
      ...(await messages.listUnreadDocumentIds(PAT.personId, [messageId])),
    ]).toEqual([messageId]);
    // CASEY authored it (no recipient row) → never in PAT-or-anyone's set.
    expect(
      (await messages.listUnreadDocumentIds(CASEY.personId, [messageId])).size,
    ).toBe(0);
    // After PAT reads, it drops out of PAT's unread set.
    await booted.host.serverActionRegistry.run(
      "messages.markRead",
      { messageId, accessorRole: PAT.kind },
      { actor: PAT.personId, principal: PAT },
    );
    expect(
      (await messages.listUnreadDocumentIds(PAT.personId, [messageId])).size,
    ).toBe(0);
  });

  it("system attempts markRead: denied (system has no UI session)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.markRead",
      { messageId },
      { actor: SYSTEM.personId, principal: SYSTEM },
    );
    expect(result.ok).toBe(false);
  });
});

describe("getThreadForViewer (recipient-scope is the FERPA floor)", () => {
  let booted: Booted;
  let sharedRoot: string;
  let staffOnlyRoot: string;
  beforeEach(async () => {
    booted = await boot();
    // Thread the parent is on: Casey → Pat.
    const shared = await booted.host.serverActionRegistry.run<{
      readonly threadRootId: string;
    }>(
      "messages.send",
      { matterId: "demo-001", recipientPartyIds: [PAT.personId], body: "Hi Pat" },
      { actor: CASEY.personId, principal: CASEY },
    );
    if (!shared.ok) throw new Error("setup: " + shared.error);
    sharedRoot = shared.value.threadRootId;
    // Staff-only thread on the SAME matter: Casey → Sam. Pat passes
    // matter.read for demo-001 but is on no message here.
    const staff = await booted.host.serverActionRegistry.run<{
      readonly threadRootId: string;
    }>(
      "messages.send",
      { matterId: "demo-001", recipientPartyIds: [SAM.personId], body: "Staff note" },
      { actor: CASEY.personId, principal: CASEY },
    );
    if (!staff.ok) throw new Error("setup: " + staff.error);
    staffOnlyRoot = staff.value.threadRootId;
  });

  async function api() {
    return booted.host.apiRegistry.get(
      (await import("@plugin/plugin-messages")).messageApiRef,
    );
  }

  it("parent on no message in the thread gets an empty set (no staff-only leak)", async () => {
    const messages = await api();
    const docs = await messages.getThreadForViewer(staffOnlyRoot, PAT.personId);
    expect(docs).toHaveLength(0);
  });

  it("getThread itself is recipient-blind — the scope lives in getThreadForViewer", async () => {
    const messages = await api();
    // Raw getThread returns the staff-only message regardless of viewer;
    // if a future change moved scope INTO getThread, document comments
    // (which rely on the recipient-blind behavior) would break.
    expect(await messages.getThread(staffOnlyRoot)).toHaveLength(1);
  });

  it("author and recipient each see the staff-only thread; the parent does not", async () => {
    const messages = await api();
    expect(
      await messages.getThreadForViewer(staffOnlyRoot, CASEY.personId),
    ).toHaveLength(1);
    expect(
      await messages.getThreadForViewer(staffOnlyRoot, SAM.personId),
    ).toHaveLength(1);
    expect(
      await messages.getThreadForViewer(staffOnlyRoot, PAT.personId),
    ).toHaveLength(0);
  });

  it("a thread the parent IS a recipient on renders for the parent", async () => {
    const messages = await api();
    expect(
      await messages.getThreadForViewer(sharedRoot, PAT.personId),
    ).toHaveLength(1);
  });
});

describe("messages.commentOnDocument", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("case_manager comments on a doc in a matter Casey is on: succeeds", async () => {
    
    const docs = booted.host.apiRegistry.get(
      (await import("@plugin/document")).documentApiRef,
    );
    docs.createDocument({
      id: "doc-for-comment",
      matterId: "demo-001",
      type: "iep",
      title: "Comment target",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    const result = await booted.host.serverActionRegistry.run<{
      readonly messageId: string;
    }>(
      "messages.commentOnDocument",
      { documentId: "doc-for-comment", body: "Looks good." },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(true);
  });

  it("system attempts comment: denied", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.commentOnDocument",
      { documentId: "doc-for-comment", body: "Bot comment" },
      { actor: SYSTEM.personId, principal: SYSTEM },
    );
    expect(result.ok).toBe(false);
  });

  it("auditor attempts comment: denied (auditors are read-only)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "messages.commentOnDocument",
      { documentId: "doc-for-comment", body: "Observing" },
      { actor: AUDITOR.personId, principal: AUDITOR },
    );
    expect(result.ok).toBe(false);
  });
});
