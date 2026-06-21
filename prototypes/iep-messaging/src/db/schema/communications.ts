import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import { messageChannelEnum, privacyTierEnum, threadStatusEnum } from "./enums";

export const communicationThreads = pgTable(
  "communication_threads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    topic: text("topic"),
    createdBy: uuid("created_by").references(() => persons.id),
    privacyTier: privacyTierEnum("privacy_tier")
      .notNull()
      .default("student_restricted"),
    status: threadStatusEnum("status").notNull().default("open"),
    meetingDate: timestamp("meeting_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("threads_student_idx").on(table.studentId),
    index("threads_tenant_activity_idx").on(table.tenantId, table.lastActivityAt),
  ],
);

export const threadParticipants = pgTable(
  "thread_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => communicationThreads.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    // null lastReadAt = never read; messages after this timestamp are unread.
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
  },
  (table) => [
    index("participants_thread_idx").on(table.threadId),
    index("participants_person_idx").on(table.personId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => communicationThreads.id, { onDelete: "cascade" }),
    senderPersonId: uuid("sender_person_id")
      .notNull()
      .references(() => persons.id),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
    channel: messageChannelEnum("channel").notNull().default("in_app"),
    body: text("body").notNull(),
    // Mentions: a list of person ids extracted at send time.
    mentions: jsonb("mentions").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("messages_thread_idx").on(table.threadId),
    index("messages_sent_idx").on(table.tenantId, table.sentAt),
  ],
);

// Lifecycle artifacts that drive the event-stream domain. Kept light — a
// PWN/Notice row carries deliveredAt + acknowledgedAt; the event-stream query
// derives `awaiting_acknowledgement` rows from these.
export const notices = pgTable(
  "notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    authoredByPersonId: uuid("authored_by_person_id")
      .notNull()
      .references(() => persons.id),
    recipientPersonId: uuid("recipient_person_id")
      .notNull()
      .references(() => persons.id),
    kind: text("kind").notNull(), // "pwn" | "briefing"
    verbLabel: text("verb_label").notNull(),
    detail: text("detail").notNull(),
    privacyTier: privacyTierEnum("privacy_tier").notNull().default("family_visible"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    daysOutstanding: integer("days_outstanding"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("notices_student_idx").on(table.studentId),
    index("notices_recipient_idx").on(table.recipientPersonId),
  ],
);

// Items awaiting a required reviewer's signature. Drives the
// `signatures_requested` bucket.
export const signatureRequests = pgTable(
  "signature_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    requiredReviewerPersonId: uuid("required_reviewer_person_id")
      .notNull()
      .references(() => persons.id),
    draftedByPersonId: uuid("drafted_by_person_id").references(() => persons.id),
    artifactKind: text("artifact_kind").notNull(), // "pwn" | "mdr_rationale" | ...
    verbLabel: text("verb_label").notNull(),
    detail: text("detail").notNull(),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }).notNull(),
    deadlineRubric: text("deadline_rubric"),
    privacyTier: privacyTierEnum("privacy_tier").notNull().default("formal_record"),
    justification: text("justification").notNull(),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sigreqs_reviewer_idx").on(table.requiredReviewerPersonId),
    index("sigreqs_open_deadline_idx").on(table.signedAt, table.deadlineAt),
  ],
);

// Dated obligations that surface in the "Upcoming · this week" strip.
export const deadlines = pgTable(
  "deadlines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    ownerPersonId: uuid("owner_person_id").references(() => persons.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("deadlines_owner_due_idx").on(table.ownerPersonId, table.dueAt),
  ],
);
