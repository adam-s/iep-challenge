/**
 * The messages-core tRPC router. send creates a "message" document + one
 * msg_recipients row per recipient (validated to be matter members — a FERPA
 * floor: no delivery/attachment disclosure to non-members), in one transaction,
 * then signals realtime. listInbox returns the viewer's OWN recipient rows
 * (read scoping built in); getMessage is gated to author-or-recipient; markRead
 * stamps the viewer's recipient row. getThread assembles a conversation from the
 * msg_messages index and ACCESS-FILTERS it (author-or-recipient) — a FERPA read
 * concern done in the backend, so a viewer never sees sibling messages in the
 * thread that were addressed to others.
 */
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DrizzleClient,
} from "@keystone/backend-plugin-api";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { Document } from "@keystone/plugin-document-common";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import {
  CommentOnDocumentInput,
  DocumentIdInput,
  FindMatterDocumentInput,
  InboxItem,
  MatterEventsInput,
  MESSAGE_DOC_TYPE,
  MessageIdInput,
  messagesMarkReadPolicy,
  messagesSendPolicy,
  SendMessageInput,
  ThreadIdInput,
  type DocumentThread,
  type MessageProfile,
  type MessageView,
  type SendResult,
  type TimelineEvent,
} from "@keystone/plugin-messages-core-common";
import { msgMessages, msgRecipients } from "./schema.js";
import type { TimelineReadService } from "./timelineRead.js";

export interface MessagesRouterDeps {
  readonly db: DrizzleClient;
  readonly documents: DocumentService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  /**
   * The matter-rail projection (registered channels → envelope → visibility),
   * shared with the public read API so both surfaces project identically. The
   * channels are CONTRIBUTED by flow plugins via timelineChannelsExtensionPoint
   * and copied in by the plugin's init.
   */
  readonly timelineRead: TimelineReadService;
  readonly onSent?: () => void;
}

function deriveSubject(body: string, subject?: string): string {
  if (subject !== undefined && subject.trim().length > 0) return subject.trim().slice(0, 200);
  const firstLine = body.split("\n")[0]?.trim() ?? "";
  return (firstLine.length > 0 ? firstLine : "Message").slice(0, 80);
}

function toMessageView(doc: Document): MessageView {
  const p = (doc.profile ?? {}) as Partial<MessageProfile>;
  return {
    id: doc.id,
    matterId: doc.matterId,
    authorPartyId: doc.authorPartyId,
    subject: doc.title,
    body: typeof p.body === "string" ? p.body : "",
    recipientPartyIds: Array.isArray(p.recipientPartyIds) ? p.recipientPartyIds : [],
    threadRootId: typeof p.threadRootDocumentId === "string" ? p.threadRootDocumentId : doc.id,
    createdAt: doc.createdAt,
    // Omit (not undefined) when absent — exactOptionalPropertyTypes.
    ...(typeof p.parentDocumentId === "string" ? { parentDocumentId: p.parentDocumentId } : {}),
  };
}

export function createMessagesRouter(deps: MessagesRouterDeps) {
  /** Is `partyId` the author of, or a recipient on, this message? (the read gate) */
  const canRead = (doc: Document, partyId: string): boolean => {
    if (doc.authorPartyId === partyId) return true;
    const row = deps.db
      .select()
      .from(msgRecipients)
      .where(and(eq(msgRecipients.documentId, doc.id), eq(msgRecipients.partyId, partyId)))
      .get();
    return row !== undefined;
  };

  /**
   * Assemble a thread (oldest-first) ACCESS-FILTERED to `partyId`: only messages
   * they authored or received — never sibling messages addressed to others. The
   * backend owns this FERPA read scoping. Shared by getThread + getDocumentThread.
   */
  const assembleThread = (threadRootId: string, partyId: string): MessageView[] => {
    const threadRows = deps.db
      .select()
      .from(msgMessages)
      .where(eq(msgMessages.threadRootId, threadRootId))
      .orderBy(asc(msgMessages.createdAt))
      .all();
    if (threadRows.length === 0) return [];
    const ids = threadRows.map((r) => r.documentId);
    const docs = new Map(deps.documents.getDocuments(ids).map((d) => [d.id, d]));
    // The subset of the thread the viewer was a recipient of (one query).
    const received = new Set(
      deps.db
        .select()
        .from(msgRecipients)
        .where(and(inArray(msgRecipients.documentId, ids), eq(msgRecipients.partyId, partyId)))
        .all()
        .map((r) => r.documentId),
    );
    const out: MessageView[] = [];
    for (const id of ids) {
      const doc = docs.get(id);
      if (doc === undefined) continue;
      if (doc.authorPartyId === partyId || received.has(id)) out.push(toMessageView(doc));
    }
    return out;
  };

  /**
   * The document's typed timeline events — its pull-request lifecycle —
   * reconstructed from already-persisted facts (no separate event store):
   *   • opened — the document's own creation (author + createdAt),
   *   • signed — each completed signature (§300.321(a)(4): role + posture),
   *   • state_change — the terminal flip to "in effect", stamped at the last
   *     signature (signing is what flips an IEP active).
   * Matter-level facts visible to anyone who passes the thread's read gate.
   */
  const assembleEvents = (doc: Document): TimelineEvent[] => {
    const events: TimelineEvent[] = [{ id: `${doc.id}:opened`, kind: "opened", at: doc.createdAt, actor: doc.authorPartyId }];
    let lastSignedAt: string | undefined;
    // The APPEND-ONLY acts record: every signing AND every revocation renders —
    // history cannot rewrite (a re-sign after an amendment shows as a second
    // signing; the revocation between them stays visible).
    for (const act of deps.documents.listSignatureActsForDocument(doc.id)) {
      if (act.kind === "signed") {
        events.push({
          id: `${doc.id}:act:${String(act.id)}`,
          kind: "signed",
          at: act.at,
          actor: act.partyId,
          role: act.role,
          ...(act.posture !== null ? { posture: act.posture } : {}),
        });
        // Includes acts later revoked ON PURPOSE: the doc went active at the
        // last-signature MOMENT; a later revocation doesn't move history.
        if (lastSignedAt === undefined || act.at > lastSignedAt) lastSignedAt = act.at;
      } else {
        events.push({
          id: `${doc.id}:act:${String(act.id)}`,
          kind: "signature_revoked",
          at: act.at,
          actor: act.partyId,
          role: act.role,
        });
      }
    }
    // All three §300.300 outcome states stamp the timeline (the family must see
    // "declined" as plainly as "in effect" — both record their own response).
    if (doc.state === "active" || doc.state === "finalized" || doc.state === "active_with_exceptions" || doc.state === "rejected") {
      events.push({ id: `${doc.id}:state:${doc.state}`, kind: "state_change", at: lastSignedAt ?? doc.createdAt, toState: doc.state });
    }
    return events;
  };

  return router({
    send: protectedProcedure.input(SendMessageInput).mutation(({ ctx, input }): SendResult => {
      const decision = deps.accessControl.canPerform(
        messagesSendPolicy,
        { matterId: input.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });

      const recipients = input.recipientPartyIds;
      if (new Set(recipients).size !== recipients.length) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "duplicate recipients" });
      }
      if (recipients.includes(ctx.principal.id)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "author cannot be a recipient" });
      }
      // FERPA floor: every recipient must be a member of the matter (have an edge
      // to it), or we'd deliver / disclose to a non-member.
      const members = new Set(deps.directory.edgesForObject(input.matterId).map((e) => e.subject));
      const outsiders = recipients.filter((r) => !members.has(r));
      if (outsiders.length > 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `recipients are not members of this matter: ${outsiders.join(", ")}`,
        });
      }

      const id = randomUUID();
      // Thread root: inherit the parent's, or start a new thread at this id.
      let threadRootId: string = id;
      if (input.parentDocumentId !== undefined) {
        const parent = deps.documents.getDocument(input.parentDocumentId);
        // The parent must be a message IN THIS MATTER that the author participated
        // in — else a reply could stitch threads across matters (a cross-matter
        // threadRootId disclosure) or attach to a thread the author never saw.
        // NOT_FOUND (not FORBIDDEN) so we don't confirm a parent in another matter.
        if (
          parent === undefined ||
          parent.type !== MESSAGE_DOC_TYPE ||
          parent.matterId !== input.matterId ||
          !canRead(parent, ctx.principal.id)
        ) {
          throw new TRPCError({ code: "NOT_FOUND", message: `parent message "${input.parentDocumentId}" not found` });
        }
        const pp = parent.profile as Partial<MessageProfile>;
        threadRootId = typeof pp.threadRootDocumentId === "string" ? pp.threadRootDocumentId : parent.id;
      }

      const now = new Date().toISOString();
      const profile: MessageProfile = {
        body: input.body,
        recipientPartyIds: recipients,
        threadRootDocumentId: threadRootId,
        ...(input.parentDocumentId !== undefined ? { parentDocumentId: input.parentDocumentId } : {}),
        ...(input.attachedDocumentIds !== undefined ? { attachedDocumentIds: input.attachedDocumentIds } : {}),
      };

      deps.db.transaction(() => {
        deps.documents.createDocument({
          id,
          matterId: input.matterId,
          type: MESSAGE_DOC_TYPE,
          title: deriveSubject(input.body, input.subject),
          state: "sent",
          source: "school",
          authorPartyId: ctx.principal.id,
          profile: profile as unknown as Readonly<Record<string, unknown>>,
          previewLine: input.body.slice(0, 120),
        });
        for (const partyId of recipients) {
          deps.db
            .insert(msgRecipients)
            .values({ documentId: id, partyId, role: "to", deliveredAt: now, readAt: null, pinnedAt: null, snoozedUntil: null, archivedAt: null })
            .run();
        }
        // Thread index row (enables backend thread assembly without json-querying).
        deps.db.insert(msgMessages).values({ documentId: id, threadRootId, createdAt: now }).run();
        deps.auditor.emit({
          channel: "messages",
          action: "sent",
          principalId: ctx.principal.id,
          targetId: id,
          payload: { recipients: recipients.length },
        });
      });

      try {
        deps.onSent?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return { messageId: id, threadRootId };
    }),

    /**
     * Comment on a document (any type — an IEP, …): a message threaded on the
     * target, delivered to the matter team. A sibling of send — it roots the
     * thread at the TARGET document's id (not a message), so
     * getThread/getDocumentThread(documentId) assemble the document's comment
     * thread. This is the IEP-as-pull-request conversation primitive.
     */
    commentOnDocument: protectedProcedure.input(CommentOnDocumentInput).mutation(({ ctx, input }): SendResult => {
      const target = deps.documents.getDocument(input.documentId);
      if (target === undefined) {
        throw new TRPCError({ code: "NOT_FOUND", message: `document "${input.documentId}" not found` });
      }
      // Same author gate as send: a human role with access to the target's matter.
      const decision = deps.accessControl.canPerform(
        messagesSendPolicy,
        { matterId: target.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });

      // Recipients = the matter team minus the author. Every member is a matter
      // member by construction, so the FERPA delivery floor holds.
      const members = [...new Set(deps.directory.edgesForObject(target.matterId).map((e) => e.subject))];
      const recipients = members.filter((partyId) => partyId !== ctx.principal.id);
      if (recipients.length === 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "matter has no other team members to notify" });
      }

      const id = randomUUID();
      // The TARGET document's id is the thread root (it isn't a message — the
      // document-comment pattern, distinct from send's message-reply path).
      const threadRootId = input.documentId;
      const now = new Date().toISOString();
      const profile: MessageProfile = {
        body: input.body,
        recipientPartyIds: recipients,
        threadRootDocumentId: threadRootId,
        parentDocumentId: input.documentId,
        ...(input.attachedDocumentIds !== undefined ? { attachedDocumentIds: input.attachedDocumentIds } : {}),
      };

      deps.db.transaction(() => {
        deps.documents.createDocument({
          id,
          matterId: target.matterId,
          type: MESSAGE_DOC_TYPE,
          title: deriveSubject(input.body),
          state: "sent",
          source: "school",
          authorPartyId: ctx.principal.id,
          profile: profile as unknown as Readonly<Record<string, unknown>>,
          previewLine: input.body.slice(0, 120),
        });
        for (const partyId of recipients) {
          deps.db
            .insert(msgRecipients)
            .values({ documentId: id, partyId, role: "to", deliveredAt: now, readAt: null, pinnedAt: null, snoozedUntil: null, archivedAt: null })
            .run();
        }
        deps.db.insert(msgMessages).values({ documentId: id, threadRootId, createdAt: now }).run();
        deps.auditor.emit({
          channel: "messages",
          action: "commented",
          principalId: ctx.principal.id,
          targetId: id,
          payload: { documentId: input.documentId, recipients: recipients.length },
        });
      });

      try {
        deps.onSent?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return { messageId: id, threadRootId };
    }),

    markRead: protectedProcedure.input(MessageIdInput).mutation(({ ctx, input }): { readonly ok: true } => {
      const decision = deps.accessControl.canPerform(messagesMarkReadPolicy, {}, ctx.principal);
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      // Scoped to the viewer's OWN recipient row; a no-op if they aren't a recipient.
      deps.db
        .update(msgRecipients)
        .set({ readAt: new Date().toISOString() })
        .where(
          and(
            eq(msgRecipients.documentId, input.messageId),
            eq(msgRecipients.partyId, ctx.principal.id),
            isNull(msgRecipients.readAt),
          ),
        )
        .run();
      return { ok: true };
    }),

    /** The viewer's inbox — only their own recipient rows (FERPA read scoping), newest first. */
    listInbox: protectedProcedure.query(({ ctx }): readonly InboxItem[] => {
      const rows = deps.db
        .select()
        .from(msgRecipients)
        .where(and(eq(msgRecipients.partyId, ctx.principal.id), isNull(msgRecipients.archivedAt)))
        .orderBy(desc(msgRecipients.deliveredAt))
        .all();
      const byId = new Map(deps.documents.getDocuments(rows.map((r) => r.documentId)).map((d) => [d.id, d]));
      const items: InboxItem[] = [];
      for (const r of rows) {
        const doc = byId.get(r.documentId);
        if (doc === undefined) continue; // recipient row for a missing doc — skip
        items.push({ ...toMessageView(doc), deliveredAt: r.deliveredAt, readAt: r.readAt ?? undefined });
      }
      return items;
    }),

    getMessage: protectedProcedure.input(MessageIdInput).query(({ ctx, input }): MessageView => {
      const doc = deps.documents.getDocument(input.messageId);
      if (doc === undefined || doc.type !== MESSAGE_DOC_TYPE) {
        throw new TRPCError({ code: "NOT_FOUND", message: `message "${input.messageId}" not found` });
      }
      if (!canRead(doc, ctx.principal.id)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "not a participant in this message" });
      }
      return toMessageView(doc);
    }),

    /**
     * Assemble a message thread (oldest-first) ACCESS-FILTERED to the viewer —
     * only the messages they authored or received, never sibling messages
     * addressed to others. The UI renders the returned list (parentDocumentId
     * gives the reply tree).
     */
    getThread: protectedProcedure.input(ThreadIdInput).query(({ ctx, input }): readonly MessageView[] =>
      assembleThread(input.threadRootId, ctx.principal.id),
    ),

    /**
     * A document's conversation — the root document (the "main message" / the
     * "pull request") + its comment thread. The root's `state` is the IEP's
     * lifecycle state, returned so the Change page can surface it (the PR state).
     * Gated by matterReadPolicy (member/admin/auditor); comments are
     * FERPA-filtered to author-or-recipient like getThread.
     */
    getDocumentThread: protectedProcedure.input(DocumentIdInput).query(({ ctx, input }): DocumentThread => {
      const doc = deps.documents.getDocument(input.documentId);
      if (doc === undefined) {
        throw new TRPCError({ code: "NOT_FOUND", message: `document "${input.documentId}" not found` });
      }
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: doc.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return {
        document: {
          id: doc.id,
          matterId: doc.matterId,
          type: doc.type,
          state: doc.state,
          title: doc.title,
          authorPartyId: doc.authorPartyId,
          previewLine: doc.previewLine,
          createdAt: doc.createdAt,
        },
        comments: assembleThread(input.documentId, ctx.principal.id),
        events: assembleEvents(doc),
      };
    }),

    /**
     * The matter's WORKFLOW milestone events — the "pull request" history beyond
     * the IEP document, read from the audit log (already written on every
     * advance). The projection (registered channels → envelope → fail-closed
     * visibility) lives in the shared TimelineReadService, so this surface and
     * the public read API can never diverge. Gated by matterReadPolicy.
     */
    getMatterEvents: protectedProcedure.input(MatterEventsInput).query(({ ctx, input }): readonly TimelineEvent[] => {
      const decision = deps.accessControl.canPerform(matterReadPolicy, { matterId: input.matterId }, ctx.principal, deps.directory.edgesForSubject(ctx.principal.id));
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return deps.timelineRead.eventsForMatter(input.matterId, ctx.principal.kind);
    }),

    /**
     * Resolve a matter's newest document of a given type (e.g. "iep") — the doc a
     * matter-scoped surface (the student Change tab) hangs its conversation off.
     * Gated by matterReadPolicy. Returns null when the matter has no such doc.
     */
    findMatterDocument: protectedProcedure
      .input(FindMatterDocumentInput)
      .query(({ ctx, input }): { readonly documentId: string } | null => {
        const decision = deps.accessControl.canPerform(
          matterReadPolicy,
          { matterId: input.matterId },
          ctx.principal,
          deps.directory.edgesForSubject(ctx.principal.id),
        );
        if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
        const matches = deps.documents.listDocumentsForMatter(input.matterId).filter((d) => d.type === input.docType);
        if (matches.length === 0) return null;
        // Newest by createdAt (tie-break by id for determinism).
        const newest = [...matches].sort((a, b) =>
          a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1,
        )[0]!;
        return { documentId: newest.id };
      }),
  });
}

export type MessagesRouter = ReturnType<typeof createMessagesRouter>;
