import {
  boolean,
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
  meetingSubtypeEnum,
  meetingTypeEnum,
  responsiblePartyKindEnum,
  serviceTypeEnum,
  supportTypeEnum,
} from "./enums";

/**
 * Per-attendee participant entry on a meeting. Lives in meetings.participants
 * (jsonb array). The shape mirrors prototypes/iep-case-management exactly so the
 * ARD machine's quorum guard + recording gate behave identically.
 */
export interface MeetingParticipant {
  personId: string;
  role?: string;
  signatureAt?: string;
  agreement?: "agreed" | "agreed_with_exceptions" | "disagreed" | "abstained";
  excusedAt?: string;
  excusedInputProvided?: boolean;
  confirmedAt?: string;
  writtenInput?: string;
}

/** Six-key special-factors checklist (OBL-045 / 19 TAC §89.1050(o)). */
export interface SpecialFactorsConsidered {
  behavior_impedes_learning?: { considered: boolean; rationale?: string };
  limited_english_proficiency?: { considered: boolean; rationale?: string };
  blind_or_visually_impaired?: { considered: boolean; rationale?: string };
  deaf_or_hard_of_hearing?: { considered: boolean; rationale?: string };
  communication_needs?: { considered: boolean; rationale?: string };
  assistive_technology?: { considered: boolean; rationale?: string };
}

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
    // ARD subtype — federal+Texas categorization that drives quorum + workflow.
    // Nullable for legacy meetings rows that pre-date the ARD lifecycle work.
    subtype: meetingSubtypeEnum("subtype"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    heldAt: timestamp("held_at", { withTimezone: true }),
    // Texas 10-school-day recess window per 19 TAC §89.1050(f).
    recessStartedAt: timestamp("recess_started_at", { withTimezone: true }),
    recessEndsAt: timestamp("recess_ends_at", { withTimezone: true }),
    // OBL-037 / OBL-038: per-attendee signature + agreement posture, OBL-049 excusal.
    participants: jsonb("participants")
      .$type<MeetingParticipant[]>()
      .notNull()
      .default([]),
    // OBL-045 / 19 TAC §89.1050(o): six-key special factors checklist gate.
    specialFactorsConsidered: jsonb("special_factors_considered")
      .$type<SpecialFactorsConsidered>()
      .notNull()
      .default({}),
    noticeSentAt: timestamp("notice_sent_at", { withTimezone: true }),
    noticeWaiverSigned: boolean("notice_waiver_signed").notNull().default(false),
    // Set when the team waives the 10-school-day recess and goes straight to
    // adjourned_recording from in_meeting.
    recessWaivedAt: timestamp("recess_waived_at", { withTimezone: true }),
    // Set when district forces implementation after a failed recess
    // (19 TAC §89.1050(g)). Issues PWN + Notice of Procedural Safeguards.
    forcedImplementationAt: timestamp("forced_implementation_at", {
      withTimezone: true,
    }),
    minutesDocId: text("minutes_doc_id"),
    organizerPersonId: uuid("organizer_person_id").references(() => persons.id),
    // Holds: activePhysicalDanger (bool), expellableOffense (bool),
    // studentAge (number), studentEnrolledInGenEd (bool), scenarioSlug (string).
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("meetings_student_idx").on(table.studentId),
    index("meetings_subtype_idx").on(table.subtype),
  ],
);
