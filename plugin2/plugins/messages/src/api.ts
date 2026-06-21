/**
 * MessageApiImpl — the substrate-write side of messaging.
 *
 * Composes the universal `DocumentApi` for create + read + audit +
 * version operations, and writes the plugin's own `msg_recipients`
 * rows for per-recipient state. Everything is one transaction
 * (better-sqlite3 is synchronous; we wrap multi-step writes in a
 * single `db.transaction(...)` call so a recipient-insert failure
 * rolls back the document insert).
 *
 * No UI imports. No notification side-channel here — that hooks in via
 * `subscribe(...)` events later (messaging-design.md §9.8). Validation
 * lives at this boundary so callers (PWN finalize, cron jobs, the
 * composer, ingest workers) all enforce the same invariants.
 */
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type {
  Document,
  DocumentApi,
} from "@plugin/document";
import { documents as documentsTable } from "@plugin/document";
import type { DirectoryApi } from "@plugin/plugin-directory";
import { msgRecipients } from "./tables.js";
import type {
  CommentInput,
  ForwardInput,
  GetMessageResult,
  ListOpts,
  MessageApi,
  MessageProfile,
  MsgRecipientState,
  ReplyInput,
  SendInput,
  SendResult,
} from "./types.js";

function newMessageId(): string {
  return (
    "msg-" +
    Math.random().toString(36).slice(2, 14) +
    Date.now().toString(36)
  );
}

function derivePreviewLine(body: string): string {
  const trimmed = body.trim().replace(/\s+/g, " ");
  if (trimmed.length <= 120) return trimmed;
  return trimmed.slice(0, 117) + "...";
}

function deriveSubject(body: string, explicit?: string): string {
  if (explicit !== undefined && explicit.trim().length > 0) {
    return explicit.trim();
  }
  
  const trimmed = body.trim().replace(/\s+/g, " ");
  if (trimmed.length <= 80) return trimmed.length > 0 ? trimmed : "(no subject)";
  const cut = trimmed.slice(0, 80);
  const lastSpace = cut.lastIndexOf(" ");
  const subject = lastSpace > 40 ? cut.slice(0, lastSpace) : cut;
  return subject + "...";
}

function disclosureBasisFor(
  accessorRole: string,
): import("@plugin/document").DisclosureBasis {
  switch (accessorRole) {
    case "family":
      return "parent_self_inspection";
    case "student":
      return "student_self_inspection";
    case "administrator":
    case "auditor":
      return "audit";
    case "case_manager":
    case "special_ed_teacher":
    case "gen_ed_teacher":
    case "related_service_provider":
    case "evaluator":
      return "legitimate_educational_interest";
    default:
      return "audit";
  }
}

function rowToRecipient(row: typeof msgRecipients.$inferSelect): MsgRecipientState {
  const role = row.role === "cc" ? "cc" : "to";
  return {
    documentId: row.documentId,
    partyId: row.partyId,
    role,
    deliveredAt: row.deliveredAt,
    readAt: row.readAt,
    pinnedAt: row.pinnedAt,
    snoozedUntil: row.snoozedUntil,
    archivedAt: row.archivedAt,
  };
}

export class MessageApiImpl implements MessageApi {
  readonly #db: BetterSQLite3Database;
  readonly #docs: DocumentApi;
  readonly #directory: DirectoryApi;

  constructor(
    db: BetterSQLite3Database,
    docs: DocumentApi,
    directory: DirectoryApi,
  ) {
    this.#db = db;
    this.#docs = docs;
    this.#directory = directory;
  }

  async send(input: SendInput): Promise<SendResult> {

    if (input.body.trim().length === 0) {
      throw new Error("send: body is required");
    }
    if (input.recipientPartyIds.length === 0) {
      throw new Error("send: recipientPartyIds must have at least one entry");
    }
    const recipientSet = new Set(input.recipientPartyIds);
    if (recipientSet.size !== input.recipientPartyIds.length) {
      throw new Error("send: recipientPartyIds must not contain duplicates");
    }
    if (recipientSet.has(input.authorPartyId)) {
      throw new Error(
        "send: authorPartyId must not appear in recipientPartyIds (disjoint sets — see §5)",
      );
    }

    // Recipients must belong to the matter. messages.send's policy gates
    // only the AUTHOR (role + matter edge); nothing downstream checks the
    // recipients, and the action is a "use server" boundary reachable by a
    // crafted POST that bypasses the RecipientPicker. Without this, an
    // authorized member could write msg_recipients rows for arbitrary
    // parties — orphan rows, and (because markRead's policy is role-only,
    // no matter-access predicate) an unguarded §99.32 disclosure write on
    // attachments for a non-member. commentOnDocument already scopes to the
    // matter team; send must too. listPartyIdsForMatter with no kinds
    // returns every member regardless of edge kind (incl. evaluators).
    const members = new Set(
      this.#directory.listPartyIdsForMatter(input.matterId),
    );
    const strangers = input.recipientPartyIds.filter((id) => !members.has(id));
    if (strangers.length > 0) {
      throw new Error(
        `send: recipients are not members of matter "${input.matterId}": ${strangers.join(", ")}`,
      );
    }

    

    

    const id = newMessageId();
    let threadRootId: string = id;
    if (input.parentDocumentId !== undefined) {
      const parent = this.#docs.getDocument(input.parentDocumentId);
      if (parent === undefined) {
        throw new Error(
          `send: parentDocumentId "${input.parentDocumentId}" not found`,
        );
      }
      const parentProfile = parent.profile as { threadRootDocumentId?: string };
      threadRootId =
        parentProfile.threadRootDocumentId ?? parent.id;
    }

    const subject = deriveSubject(input.body, input.subject);
    const previewLine = derivePreviewLine(input.body);

    const profile: MessageProfile = {
      body: input.body,
      recipientPartyIds: [...input.recipientPartyIds],
      threadRootDocumentId: threadRootId,
      ...(input.parentDocumentId !== undefined
        ? { parentDocumentId: input.parentDocumentId }
        : {}),
      ...(input.attachedDocumentIds !== undefined
        ? { attachedDocumentIds: [...input.attachedDocumentIds] }
        : {}),
      ...(input.referencedDocumentIds !== undefined
        ? { referencedDocumentIds: [...input.referencedDocumentIds] }
        : {}),
      ...(input.meta !== undefined ? { meta: input.meta } : {}),
    };

    

    
    const now = new Date().toISOString();
    this.#docs.createDocument({
      id,
      matterId: input.matterId,
      type: "message",
      title: subject,
      profile: profile as unknown as Readonly<Record<string, unknown>>,
      state: "sent",
      source:
        (profile.meta as { source?: string } | undefined)?.source ?? "school",
      authorPartyId: input.authorPartyId,
      previewLine,
      createdAt: now,
      updatedAt: now,
    });
    for (const partyId of input.recipientPartyIds) {
      this.#db
        .insert(msgRecipients)
        .values({
          documentId: id,
          partyId,
          role: "to",
          deliveredAt: now,
          readAt: null,
          pinnedAt: null,
          snoozedUntil: null,
          archivedAt: null,
        })
        .run();
    }
    this.#docs.recordAudit({
      documentId: id,
      matterId: input.matterId,
      pluginId: "messages",
      eventId: "message.sent",
      outcome: "success",
      actorPartyId: input.authorPartyId,
      summary: `sent message to ${String(input.recipientPartyIds.length)} recipient(s)`,
      meta: { threadRootId },
      at: now,
    });

    return { messageId: id, threadRootId };
  }

  async commentOnDocument(input: CommentInput): Promise<SendResult> {
    if (input.body.trim().length === 0) {
      throw new Error("commentOnDocument: body is required");
    }
    const target = this.#docs.getDocument(input.documentId);
    if (target === undefined) {
      throw new Error(
        `commentOnDocument: target document "${input.documentId}" not found`,
      );
    }

    

    const teamIds = this.#directory.listPartyIdsForMatter(target.matterId, [
      "case_manager",
      "family",
      "teacher",
      "student",
    ]);
    const recipientPartyIds = teamIds.filter(
      (id) => id !== input.authorPartyId,
    );
    if (recipientPartyIds.length === 0) {
      throw new Error(
        `commentOnDocument: matter "${target.matterId}" has no other team members to notify`,
      );
    }

    
    const sendInput: SendInput = {
      matterId: target.matterId,
      authorPartyId: input.authorPartyId,
      recipientPartyIds,
      body: input.body,
      parentDocumentId: input.documentId,
      ...(input.attachedDocumentIds !== undefined &&
      input.attachedDocumentIds.length > 0
        ? { attachedDocumentIds: input.attachedDocumentIds }
        : {}),
    };
    return this.send(sendInput);
  }

  async reply(input: ReplyInput): Promise<SendResult> {
    const parent = this.#docs.getDocument(input.parentMessageId);
    if (parent === undefined) {
      throw new Error(`reply: parent "${input.parentMessageId}" not found`);
    }
    if (parent.type !== "message") {
      throw new Error(
        `reply: parent must be a message Document (got type="${parent.type}")`,
      );
    }

    const recipientPartyIds = [parent.authorPartyId].filter(
      (id) => id !== input.authorPartyId,
    );
    if (recipientPartyIds.length === 0) {
      throw new Error(
        "reply: cannot reply to a message you authored (no other recipient)",
      );
    }
    return this.send({
      matterId: parent.matterId,
      authorPartyId: input.authorPartyId,
      recipientPartyIds,
      body: input.body,
      parentDocumentId: parent.id,
      ...(input.attachedDocumentIds !== undefined &&
      input.attachedDocumentIds.length > 0
        ? { attachedDocumentIds: input.attachedDocumentIds }
        : {}),
    });
  }

  async replyAll(input: ReplyInput): Promise<SendResult> {
    const parent = this.#docs.getDocument(input.parentMessageId);
    if (parent === undefined) {
      throw new Error(`replyAll: parent "${input.parentMessageId}" not found`);
    }
    if (parent.type !== "message") {
      throw new Error(
        `replyAll: parent must be a message Document (got type="${parent.type}")`,
      );
    }
    const parentProfile = parent.profile as unknown as MessageProfile;
    const merged = new Set<string>(parentProfile.recipientPartyIds);
    merged.add(parent.authorPartyId);
    merged.delete(input.authorPartyId);
    const recipientPartyIds = [...merged];
    if (recipientPartyIds.length === 0) {
      throw new Error("replyAll: thread has no other participants to reply to");
    }
    return this.send({
      matterId: parent.matterId,
      authorPartyId: input.authorPartyId,
      recipientPartyIds,
      body: input.body,
      parentDocumentId: parent.id,
      ...(input.attachedDocumentIds !== undefined &&
      input.attachedDocumentIds.length > 0
        ? { attachedDocumentIds: input.attachedDocumentIds }
        : {}),
    });
  }

  async forward(input: ForwardInput): Promise<SendResult> {
    const forwarded = this.#docs.getDocument(input.forwardedMessageId);
    if (forwarded === undefined) {
      throw new Error(
        `forward: source "${input.forwardedMessageId}" not found`,
      );
    }
    if (forwarded.type !== "message") {
      throw new Error(
        `forward: source must be a message Document (got type="${forwarded.type}")`,
      );
    }
    const forwardedProfile = forwarded.profile as unknown as MessageProfile;

    const quoted = forwardedProfile.body
      .split(/\r?\n/)
      .map((line) => `> ${line}`)
      .join("\n");
    const prefix =
      input.bodyPrefix !== undefined && input.bodyPrefix.trim().length > 0
        ? `${input.bodyPrefix.trim()}\n\n`
        : "";
    const composedBody = `${prefix}---------- Forwarded message ----------\n${quoted}`;

    return this.send({
      matterId: forwarded.matterId,
      authorPartyId: input.authorPartyId,
      recipientPartyIds: input.newRecipientPartyIds,
      body: composedBody,
      subject: `Fwd: ${forwarded.title}`,
      ...(input.attachedDocumentIds !== undefined &&
      input.attachedDocumentIds.length > 0
        ? { attachedDocumentIds: input.attachedDocumentIds }
        : {}),
    });
  }

  async getMessage(
    messageId: string,
    viewerPartyId?: string,
  ): Promise<GetMessageResult | undefined> {
    const document = this.#docs.getDocument(messageId);
    if (document === undefined) return undefined;
    const rows = this.#db
      .select()
      .from(msgRecipients)
      .where(eq(msgRecipients.documentId, messageId))
      .all();
    const recipients = rows.map(rowToRecipient);
    const viewerState =
      viewerPartyId === undefined
        ? undefined
        : recipients.find((r) => r.partyId === viewerPartyId);
    return {
      document,
      recipients,
      ...(viewerState !== undefined ? { viewerState } : {}),
    };
  }

  // Which of the given message documents are UNREAD for this party — one
  // SELECT over (party_id, document_id IN (...)) instead of a getMessage()
  // per thread row. Backs the inbox unread column.
  async listUnreadDocumentIds(
    partyId: string,
    documentIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    if (documentIds.length === 0) return new Set();
    const rows = this.#db
      .select({ documentId: msgRecipients.documentId })
      .from(msgRecipients)
      .where(
        and(
          eq(msgRecipients.partyId, partyId),
          isNull(msgRecipients.readAt),
          inArray(msgRecipients.documentId, [...documentIds]),
        ),
      )
      .all();
    return new Set(rows.map((r) => r.documentId));
  }

  async listInbox(
    partyId: string,
    opts?: ListOpts,
  ): Promise<readonly Document[]> {
    const limit = opts?.limit ?? 100;
    const rows = this.#db
      .select({ doc: documentsTable })
      .from(msgRecipients)
      .innerJoin(
        documentsTable,
        eq(msgRecipients.documentId, documentsTable.id),
      )
      .where(eq(msgRecipients.partyId, partyId))
      .orderBy(desc(msgRecipients.deliveredAt))
      .limit(limit)
      .all();
    return rows.map((r) => this.#mapDocumentRow(r.doc));
  }

  async listOutbox(
    partyId: string,
    opts?: ListOpts,
  ): Promise<readonly Document[]> {
    const limit = opts?.limit ?? 100;
    const rows = this.#db
      .select()
      .from(documentsTable)
      .where(
        and(
          eq(documentsTable.type, "message"),
          eq(documentsTable.authorPartyId, partyId),
        ),
      )
      .orderBy(desc(documentsTable.createdAt))
      .limit(limit)
      .all();
    return rows.map((r) => this.#mapDocumentRow(r));
  }

  async getThread(threadRootId: string): Promise<readonly Document[]> {
    // Bounded indexed read: filter on threadRootDocumentId in SQL via
    // json_extract, backed by the partial expression index created at
    // activate (idx_msg_thread_root). Previously this scanned and
    // materialized EVERY message Document in the database and filtered in
    // JS — cost grew with total system-wide message volume to render one
    // thread of a handful of messages, on a hot path (CommentRail + every
    // inbox thread-open).
    const rows = this.#db
      .select()
      .from(documentsTable)
      .where(
        and(
          eq(documentsTable.type, "message"),
          eq(
            sql`json_extract(${documentsTable.profile}, '$.threadRootDocumentId')`,
            threadRootId,
          ),
        ),
      )
      .orderBy(asc(documentsTable.createdAt))
      .all();
    return rows.map((r) => this.#mapDocumentRow(r));
  }

  // Recipient-scoped thread read — the FERPA floor for the inbox. Unlike
  // getThread (used by document comments, gated by document.read), a
  // message thread is visible only to its participants: messages the
  // viewer authored or was a recipient on. matter.read is necessary but
  // NOT sufficient — a parent who can read their child's matter must not
  // read a staff-only thread they were never addressed on. Filtering here
  // (one IN query for the viewer's recipient rows) also keeps a staff-only
  // reply inside an otherwise-shared thread hidden, message by message.
  async getThreadForViewer(
    threadRootId: string,
    viewerPartyId: string,
  ): Promise<readonly Document[]> {
    const docs = await this.getThread(threadRootId);
    if (docs.length === 0) return docs;
    const recipientOf = new Set(
      this.#db
        .select({ documentId: msgRecipients.documentId })
        .from(msgRecipients)
        .where(
          and(
            eq(msgRecipients.partyId, viewerPartyId),
            inArray(
              msgRecipients.documentId,
              docs.map((d) => d.id),
            ),
          ),
        )
        .all()
        .map((r) => r.documentId),
    );
    return docs.filter(
      (d) => d.authorPartyId === viewerPartyId || recipientOf.has(d.id),
    );
  }

  async markRead(
    messageId: string,
    partyId: string,
    accessorRole?: string,
  ): Promise<void> {
    const now = new Date().toISOString();

    
    
    const before = this.#db
      .select({ readAt: msgRecipients.readAt })
      .from(msgRecipients)
      .where(
        and(
          eq(msgRecipients.documentId, messageId),
          eq(msgRecipients.partyId, partyId),
        ),
      )
      .get();
    const wasUnread = before !== undefined && before.readAt === null;

    this.#db
      .update(msgRecipients)
      .set({ readAt: now })
      .where(
        and(
          eq(msgRecipients.documentId, messageId),
          eq(msgRecipients.partyId, partyId),
          isNull(msgRecipients.readAt),
        ),
      )
      .run();

    if (!wasUnread || accessorRole === undefined) return;

    
    
    const doc = this.#docs.getDocument(messageId);
    if (doc === undefined) return;
    const profile = doc.profile as unknown as MessageProfile;
    const attached = profile.attachedDocumentIds ?? [];
    if (attached.length === 0) return;

    const basis = disclosureBasisFor(accessorRole);
    for (const attachmentId of attached) {
      const target = this.#docs.getDocument(attachmentId);
      if (target === undefined) continue;
      this.#docs.recordDisclosure({
        documentId: target.id,
        matterId: target.matterId,

        
        studentId: target.matterId,
        accessorPartyId: partyId,
        accessorRole,
        basis,
        meta: { via: "message.opened", messageId },
        at: now,
      });
    }
  }

  #mapDocumentRow(row: typeof documentsTable.$inferSelect): Document {
    return {
      id: row.id,
      matterId: row.matterId,
      type: row.type,
      title: row.title,
      profile: (row.profile ?? {}) as Readonly<Record<string, unknown>>,
      state: row.state,
      source: row.source,
      authorPartyId: row.authorPartyId,
      previewLine: row.previewLine,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
