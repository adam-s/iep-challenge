/**
 * `msg_recipients` — one row per (message document, recipient party). The message
 * CONTENT lives in doc_documents (type "message"); this table is the per-recipient
 * delivery/read/inbox state. PK (document_id, party_id); indexed by
 * (party_id, delivered_at) for the inbox listing. Faithful to plugin2.
 */
import { index, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const msgRecipients = sqliteTable(
  "msg_recipients",
  {
    documentId: text("document_id").notNull(),
    partyId: text("party_id").notNull(),
    role: text("role").notNull(), // "to" | "cc"
    deliveredAt: text("delivered_at").notNull(),
    readAt: text("read_at"),
    pinnedAt: text("pinned_at"),
    snoozedUntil: text("snoozed_until"),
    archivedAt: text("archived_at"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.documentId, t.partyId] }),
    byParty: index("idx_msg_recipients_party_delivered").on(t.partyId, t.deliveredAt),
  }),
);

/**
 * `msg_messages` — a per-message thread index (one row per message document).
 * Lets the backend assemble a thread by `thread_root_id` WITHOUT json-querying
 * doc_documents.profile. The thread is then access-filtered (author-or-recipient)
 * before return — a FERPA read concern that belongs in the backend, not the UI.
 */
export const msgMessages = sqliteTable(
  "msg_messages",
  {
    documentId: text("document_id").primaryKey(),
    threadRootId: text("thread_root_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({ byThread: index("idx_msg_messages_by_thread").on(t.threadRootId, t.createdAt) }),
);

export const messagesSchemaTables = [msgRecipients, msgMessages] as const;
