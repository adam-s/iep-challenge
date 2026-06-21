import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { priorWrittenNotices } from "./pwn";
import { students } from "./student";
import { users } from "./user";

// Lifted from prototypes/iep-case-management/src/db/schema/communications.ts.
// Parent consent records — every consent request the district issues
// (initial evaluation, reevaluation, amendment-without-meeting, etc.)
// with the consenting-party-kind tag (parent / guardian / self_student /
// agency) and the temporal lifecycle (requested → received / refused).
//
// Tenant scoping dropped; persons → users.

export const consentTypeEnum = pgEnum("consent_type", [
  "initial_evaluation",
  "initial_services",
  "reevaluation",
  "amendment_without_meeting",
  "meeting_participation",
  "records_release",
  "outside_agency_participation",
]);

export const consentStatusEnum = pgEnum("consent_status", [
  "requested",
  "received",
  "refused",
  "revoked",
  "expired",
  "not_required_exception",
  "nonresponse_after_reasonable_effort",
]);

export const consentingPartyKindEnum = pgEnum("consenting_party_kind", [
  "parent",
  "guardian",
  "self_student",
  "agency",
]);

export type ConsentStatus = (typeof consentStatusEnum.enumValues)[number];

export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    consentingPartyPersonId: uuid("consenting_party_person_id").references(
      () => users.id,
    ),
    consentingPartyKind: consentingPartyKindEnum("consenting_party_kind").notNull(),
    consentType: consentTypeEnum("consent_type").notNull(),
    legalBasis: text("legal_basis"),
    status: consentStatusEnum("status").notNull().default("requested"),
    requestedAt: timestamp("requested_at", { withTimezone: true }),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    documentRef: text("document_ref"),
    // ADR-0004: PWN must precede consent (§300.300(a)); audit chain.
    precedingPwnId: uuid("preceding_pwn_id").references(
      () => priorWrittenNotices.id,
    ),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("consent_records_student_idx").on(table.studentId),
    index("consent_records_status_idx").on(table.status),
  ],
);

export type ConsentRecord = typeof consentRecords.$inferSelect;
export type NewConsentRecord = typeof consentRecords.$inferInsert;
