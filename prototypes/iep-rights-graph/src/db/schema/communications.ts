import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import {
  consentingPartyKindEnum,
  consentStatusEnum,
  consentTypeEnum,
  noticeChannelEnum,
  privacyTierEnum,
} from "./enums";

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
    privacyTier: privacyTierEnum("privacy_tier").notNull().default("student_restricted"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("threads_student_idx").on(table.studentId)],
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
    channel: noticeChannelEnum("channel").notNull().default("in_app"),
    body: text("body").notNull(),
    deliveryStatus: text("delivery_status").notNull().default("pending"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("messages_thread_idx").on(table.threadId)],
);

export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    consentingPartyPersonId: uuid("consenting_party_person_id").references(
      () => persons.id,
    ),
    consentingPartyKind: consentingPartyKindEnum("consenting_party_kind").notNull(),
    consentType: consentTypeEnum("consent_type").notNull(),
    legalBasis: text("legal_basis"),
    status: consentStatusEnum("status").notNull().default("requested"),
    requestedAt: timestamp("requested_at", { withTimezone: true }),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    documentRef: text("document_ref"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("consents_student_idx").on(table.studentId),
    index("consents_status_idx").on(table.status),
  ],
);
