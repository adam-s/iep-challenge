import {
  date,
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
  pwnScopeEnum,
  pwnStatusEnum,
  pwnTriggerEnum,
  recordsRequestStatusEnum,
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
    // Threaded message rows belong to a thread; contact-log entries
    // (kind="contact_log_entry") are thread-less and reference the student
    // directly. One of `threadId` or `studentId` is set per row.
    threadId: uuid("thread_id").references(() => communicationThreads.id, {
      onDelete: "cascade",
    }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    /** "thread_message" (default) | "contact_log_entry" */
    kind: text("kind").notNull().default("thread_message"),
    /** "outbound" (staff→family) | "inbound" (family→staff) | "internal_note" */
    direction: text("direction"),
    /** Contact mode for log entries — "call" | "email" | "visit" | "voicemail". */
    contactMode: text("contact_mode"),
    /** Free-text outcome / decision captured at end of conversation. */
    outcome: text("outcome"),
    senderPersonId: uuid("sender_person_id")
      .notNull()
      .references(() => persons.id),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
    channel: noticeChannelEnum("channel").notNull().default("in_app"),
    body: text("body").notNull(),
    deliveryStatus: text("delivery_status").notNull().default("pending"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("messages_thread_idx").on(table.threadId),
    index("messages_student_idx").on(table.studentId),
    index("messages_kind_idx").on(table.kind),
  ],
);

/**
 * ADR-0004: Prior Written Notice — 7 required content fields per 34 CFR
 * §300.503(b). Generator pipeline enforces all 7 at draft time; validator
 * rejects delivery if any field empty.
 */
export const priorWrittenNotices = pgTable(
  "prior_written_notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    triggerEvent: pwnTriggerEnum("trigger_event").notNull(),
    triggerScope: pwnScopeEnum("trigger_scope").notNull(),
    status: pwnStatusEnum("status").notNull().default("drafted"),
    // The 7 required fields per §300.503(b):
    actionDescription: text("action_description"),
    rationale: text("rationale"),
    evaluationBasis: jsonb("evaluation_basis")
      .$type<Array<{ kind: string; reference: string; reviewedAt?: string }>>()
      .notNull()
      .default([]),
    proceduralSafeguardsStatement: text("procedural_safeguards_statement"),
    parentAssistanceSources: text("parent_assistance_sources"),
    optionsConsidered: jsonb("options_considered")
      .$type<Array<{ option: string; reasonRejected: string }>>()
      .notNull()
      .default([]),
    otherRelevantFactors: text("other_relevant_factors"),
    // Texas-specific: parent-language routing (OBL-021 Spanish-mandatory)
    parentLanguage: text("parent_language").notNull().default("en"),
    translatedAt: timestamp("translated_at", { withTimezone: true }),
    // Delivery audit
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    deliveryChannel: noticeChannelEnum("delivery_channel"),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    // When the proposed action takes effect (after PWN delivery)
    proposedEffectiveDate: date("proposed_effective_date"),
    draftedByPersonId: uuid("drafted_by_person_id").references(
      () => persons.id,
    ),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("pwn_student_idx").on(table.studentId),
    index("pwn_status_idx").on(table.status),
  ],
);

/**
 * ADR-0008 / OBL-047: parent records access request under 34 CFR §300.613.
 * Deadline is 45 calendar days OR before any meeting, whichever sooner.
 * The pre-meeting trigger is computed when an ARD is scheduled with a
 * pending request for the same student.
 */
export const recordsRequests = pgTable(
  "records_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    requestingPartyPersonId: uuid("requesting_party_person_id")
      .notNull()
      .references(() => persons.id),
    status: recordsRequestStatusEnum("status").notNull().default("received"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestedRecords: jsonb("requested_records")
      .$type<{ scope: string; description?: string; dateRange?: { from: string; to: string } }>()
      .notNull(),
    // Computed deadline: min(requestedAt+45 days, next meeting date - 1 day)
    responseDueAt: timestamp("response_due_at", { withTimezone: true }),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    responseRecordsRef: text("response_records_ref"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("records_requests_student_idx").on(table.studentId),
    index("records_requests_status_idx").on(table.status),
  ],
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
    // ADR-0004: PWN must precede consent (§300.300(a)); audit chain
    precedingPwnId: uuid("preceding_pwn_id").references(
      () => priorWrittenNotices.id,
    ),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("consents_student_idx").on(table.studentId),
    index("consents_status_idx").on(table.status),
  ],
);
