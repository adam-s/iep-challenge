import {
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { noticeChannelEnum } from "./notice";
import { students } from "./student";
import { users } from "./user";

// Lifted from prototypes/iep-case-management/src/db/schema/communications.ts.
// Tenant column dropped (no multi-tenant in apps/ yet). Foreign keys
// rewritten: persons → users (the monorepo's identity table). Privacy-tier
// + contact-log fields (kind/direction/contactMode/outcome) dropped — they
// are staff-side concerns we will lift when the staff messaging surface
// arrives. This lift covers the parent read path only.
//
// Three tables:
//   communication_threads  — one row per conversation, scoped to a student.
//   messages               — one row per message inside a thread.
//   message_thread_reads   — (thread × user) read receipt for unread state.

export const communicationThreads = pgTable(
  "communication_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    topic: text("topic"),
    status: text("status").notNull().default("open"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    // Denormalized for ordering + the unread computation. Maintained by
    // app code at message-insert time; trigger-free on purpose so the
    // seed and the future compose action share one path.
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("communication_threads_student_idx").on(table.studentId),
    index("communication_threads_last_message_idx").on(table.lastMessageAt),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => communicationThreads.id, { onDelete: "cascade" }),
    senderUserId: uuid("sender_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sentAt: timestamp("sent_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    channel: noticeChannelEnum("channel").notNull().default("in_app"),
    body: text("body").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("messages_thread_idx").on(table.threadId),
    index("messages_sent_idx").on(table.sentAt),
  ],
);

// Per-user, per-thread read marker. Absence of a row means the user has
// never opened the thread → all messages are unread. When `lastReadAt`
// is older than the thread's `lastMessageAt`, there is new activity.
// No write path lifts in this iteration — the seed produces both states
// directly so the demo shows the visual contract for both.
export const messageThreadReads = pgTable(
  "message_thread_reads",
  {
    threadId: uuid("thread_id")
      .notNull()
      .references(() => communicationThreads.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastReadAt: timestamp("last_read_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.threadId, table.userId] }),
    index("message_thread_reads_user_idx").on(table.userId),
  ],
);

export type CommunicationThread = typeof communicationThreads.$inferSelect;
export type NewCommunicationThread =
  typeof communicationThreads.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type MessageThreadRead = typeof messageThreadReads.$inferSelect;
export type NewMessageThreadRead = typeof messageThreadReads.$inferInsert;
