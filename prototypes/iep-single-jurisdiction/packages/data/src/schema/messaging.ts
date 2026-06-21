import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { iepVersions, meetings } from "./iep";
import { students } from "./student";
import { users } from "./user";

// Messaging Phase 1 — the rights-derived audience / system-message
// foundation described in temp/messaging-spec.md. This tree is a
// parallel-but-deliberate companion to the legacy `communication_threads`
// + `messages` + `message_thread_reads` tree under schema/communications.ts;
// the legacy tree still backs the parent inbox seed + read path, the new
// tree lights up rights-graph audience selectors + system auto-posts.
// A later cycle will collapse the two once every consumer has migrated.
//
// Four tables:
//   messaging_threads                       — one row per conversation
//   messaging_messages                      — one row per message
//   messaging_thread_audience_resolutions   — materialized (thread × person)
//                                              read-access projection
//   messaging_message_reads                 — (message × person) read receipt

// The seven canonical thread kinds (§2 of messaging-spec.md). Each maps
// to a deterministic audience selector pattern resolved off the rights
// graph; the row's `audienceSelector` JSON column carries the concrete
// instantiation (e.g. the studentId, the iepVersionId, the meetingId).
export const messagingThreadKindEnum = pgEnum("messaging_thread_kind", [
  "parent_cm_1to1",
  "plan_team",
  "specialist_cm_per_eval",
  "district_announcement",
  "meeting_thread",
  "discipline_review",
  "evaluation_thread",
]);

// The message's authoring origin. `human` covers parent + staff
// composed text; `system` covers auto-posts emitted by state-machine
// transitions (PWN delivered, consent granted, ARD recess started…).
// System messages keep `senderPersonId` NULL and rely on
// `relatedEvent.kind` to render an event-verb eyebrow.
export const messagingMessageOriginEnum = pgEnum("messaging_message_origin", [
  "human",
  "system",
]);

// Why a (thread, person) row exists in the materialized audience
// projection. Mirrors the edge-predicate vocabulary of the rights graph
// so a future query can join back to the live edge that justifies
// access. `system` covers admin-installed members + bootstrap rows
// where no single edge maps cleanly (e.g. auditors).
export const messagingAudienceBasisEnum = pgEnum("messaging_audience_basis", [
  "guardian_of",
  "case_manages",
  "teaches",
  "serves",
  "responsible_for",
  "system",
]);

export const threads = pgTable(
  "messaging_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable for district-wide announcements that aren't student-scoped.
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    // Nullable for thread kinds that don't pin to a specific IEP version
    // (parent ↔ CM 1:1, district announcement). Plan-team threads carry
    // it so a new annual IEP spawns a fresh thread + auto-archives the prior.
    iepVersionId: uuid("iep_version_id").references(() => iepVersions.id, {
      onDelete: "set null",
    }),
    // Nullable for non-meeting threads. Meeting-prep + discipline-review
    // threads pin to the meeting / incident row.
    meetingId: uuid("meeting_id").references(() => meetings.id, {
      onDelete: "set null",
    }),
    threadKind: messagingThreadKindEnum("thread_kind").notNull(),
    // The rights-graph selector that resolves to the read-allow set.
    // See § 1.3 of messaging-spec.md for the JSON shape. Treated as
    // opaque at the SQL layer; @iep/domain/messaging owns its schema.
    audienceSelector: jsonb("audience_selector")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // The persona who created the thread. Nullable so system-spawned
    // threads (auto-created on PWN delivery, ARD finalize, etc.) can
    // omit a creator without violating the FK.
    createdByPersonId: uuid("created_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    // Tombstone — never DELETE. UI hides archived threads from the
    // live inbox while keeping them visible in the audit + history tabs.
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    // Per § 2 task spec: index (studentId) + (threadKind) on threads.
    index("messaging_threads_student_idx").on(table.studentId),
    index("messaging_threads_kind_idx").on(table.threadKind),
  ],
);

// Exported under a `threadMessages` symbol so it does not collide with
// the legacy `messages` symbol from schema/communications.ts. The DB
// table name (`messaging_messages`) keeps the spec's intent.
export const threadMessages = pgTable(
  "messaging_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    // Nullable for `origin = "system"` rows where no human authored the
    // message. The state-machine event that produced it is carried in
    // `relatedEvent`.
    senderPersonId: uuid("sender_person_id").references(() => users.id, {
      onDelete: "set null",
    }),
    origin: messagingMessageOriginEnum("origin").notNull().default("human"),
    body: text("body").notNull(),
    // Populated for system messages: `{ kind: "pwn.delivered", id, ... }`.
    // NULL for human messages. The UI uses `relatedEvent.kind` to render
    // the system-message eyebrow + artifact link-out.
    relatedEvent: jsonb("related_event").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Soft-delete tombstone — UI renders "Message removed" placeholder
    // for all readers. Never a hard DELETE; the audit ledger needs the
    // row to survive.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    // Per § 2 task spec: (threadId, createdAt DESC) on messages — the
    // inbox-detail query reads recent-first and stops at the page size.
    index("messaging_messages_thread_created_idx").on(
      table.threadId,
      table.createdAt.desc(),
    ),
  ],
);

export const threadAudienceResolutions = pgTable(
  "messaging_thread_audience_resolutions",
  {
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    basis: messagingAudienceBasisEnum("basis").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.threadId, table.personId] }),
    // Per § 2 task spec: (personId, threadId) for the inbox-list query
    // that does `WHERE person_id = $persona ORDER BY ...`. The composite
    // PK on (threadId, personId) already gives us the reverse direction.
    index("messaging_thread_audience_resolutions_person_thread_idx").on(
      table.personId,
      table.threadId,
    ),
  ],
);

// Per-message, per-person read receipt. Composite PK on (messageId,
// personId). Used to compute unread counts cheaply: COUNT messages WHERE
// thread_id = ? AND id NOT IN (SELECT message_id FROM
// messaging_message_reads WHERE person_id = ?).
export const messageReads = pgTable(
  "messaging_message_reads",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => threadMessages.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.messageId, table.personId] }),
    index("messaging_message_reads_person_idx").on(table.personId),
  ],
);

export type Thread = typeof threads.$inferSelect;
export type NewThread = typeof threads.$inferInsert;
export type ThreadMessage = typeof threadMessages.$inferSelect;
export type NewThreadMessage = typeof threadMessages.$inferInsert;
export type ThreadAudienceResolution =
  typeof threadAudienceResolutions.$inferSelect;
export type NewThreadAudienceResolution =
  typeof threadAudienceResolutions.$inferInsert;
export type MessageRead = typeof messageReads.$inferSelect;
export type NewMessageRead = typeof messageReads.$inferInsert;

export type MessagingThreadKind =
  (typeof messagingThreadKindEnum.enumValues)[number];
export type MessagingMessageOrigin =
  (typeof messagingMessageOriginEnum.enumValues)[number];
export type MessagingAudienceBasis =
  (typeof messagingAudienceBasisEnum.enumValues)[number];
