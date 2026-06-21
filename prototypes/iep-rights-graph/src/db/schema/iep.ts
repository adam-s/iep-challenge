import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import {
  approvalStateEnum,
  iepStatusEnum,
  meetingTypeEnum,
  responsiblePartyKindEnum,
  serviceTypeEnum,
  supportTypeEnum,
} from "./enums";

export const ieps = pgTable(
  "ieps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: iepStatusEnum("status").notNull().default("active"),
    initialEffectiveDate: date("initial_effective_date").notNull(),
    annualReviewDueAt: timestamp("annual_review_due_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ieps_student_idx").on(table.studentId)],
);

export const iepVersions = pgTable(
  "iep_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepId: uuid("iep_id")
      .notNull()
      .references(() => ieps.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    approvalState: approvalStateEnum("approval_state").notNull().default("draft"),
    sourceDocumentId: text("source_document_id"),
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("iep_versions_iep_idx").on(table.iepId),
    index("iep_versions_effective_idx").on(table.effectiveAt),
  ],
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    statement: text("statement").notNull(),
    baseline: text("baseline"),
    target: text("target"),
    measurementMethod: text("measurement_method"),
    reportingCadence: text("reporting_cadence"),
    ownerKind: responsiblePartyKindEnum("owner_kind"),
    ownerId: uuid("owner_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("goals_iep_version_idx").on(table.iepVersionId)],
);

export const supportObligations = pgTable(
  "support_obligations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    supportType: supportTypeEnum("support_type").notNull(),
    description: text("description").notNull(),
    settingScope: text("setting_scope"),
    frequency: text("frequency"),
    conditions: text("conditions"),
    responsiblePartyKind: responsiblePartyKindEnum("responsible_party_kind"),
    responsiblePartyId: uuid("responsible_party_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("supports_iep_version_idx").on(table.iepVersionId)],
);

export const servicePlans = pgTable(
  "service_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    serviceType: serviceTypeEnum("service_type").notNull(),
    providerKind: responsiblePartyKindEnum("provider_kind"),
    providerId: uuid("provider_id"),
    minutes: integer("minutes"),
    frequency: text("frequency"),
    location: text("location"),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("services_iep_version_idx").on(table.iepVersionId)],
);

export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    meetingType: meetingTypeEnum("meeting_type").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    heldAt: timestamp("held_at", { withTimezone: true }),
    participants: jsonb("participants")
      .$type<Array<{ personId: string; role?: string }>>()
      .notNull()
      .default([]),
    noticeSentAt: timestamp("notice_sent_at", { withTimezone: true }),
    minutesDocId: text("minutes_doc_id"),
    organizerPersonId: uuid("organizer_person_id").references(() => persons.id),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [index("meetings_student_idx").on(table.studentId)],
);
