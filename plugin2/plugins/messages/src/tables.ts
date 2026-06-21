/**
 * msg_recipients — per-recipient state for message Documents.
 *
 * Plugin-owned, NOT substrate. Per plugin2/temp/messaging-design.md §7:
 * today only one Document type (`message`) needs the inbox / unread /
 * pinned / snoozed / archived per-recipient query patterns. PWN's
 * recipients live happily in `profile.recipientPartyIds` because PWN
 * doesn't have an inbox UX. Lift to substrate only when a second type
 * plugin needs the same shape.
 *
 * Foreign key `document_id → doc_documents(id)` is fine — the plugin
 * depends on the substrate; the substrate doesn't depend on the
 * plugin. One-directional dependency is the architectural seam.
 *
 * Role vocabulary: "to" | "cc" (no "bcc" per §13 — transparency is the
 * higher principle in a professional record-keeping system).
 *
 * Primary key (document_id, party_id) ensures one row per recipient
 * per message. Index on (party_id, delivered_at DESC) backs the inbox
 * query — the hot path for every staff visit and every parent visit.
 */
import type { TableContribution } from "@plugin/core";
import {
  index,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const msgRecipients = sqliteTable(
  "msg_recipients",
  {
    documentId: text("document_id").notNull(),
    partyId: text("party_id").notNull(),
    role: text("role").notNull(), 
    deliveredAt: text("delivered_at").notNull(),
    readAt: text("read_at"),
    pinnedAt: text("pinned_at"),
    snoozedUntil: text("snoozed_until"),
    archivedAt: text("archived_at"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.documentId, t.partyId] }),
    byParty: index("idx_msg_recipients_party_delivered").on(
      t.partyId,
      t.deliveredAt,
    ),
  }),
);

export const messagesRelationshipTables = [msgRecipients] as const;

export const messagesTableContribution: Readonly<
  Record<string, TableContribution>
> = {
  msgRecipients: msgRecipients as unknown as TableContribution,
};
