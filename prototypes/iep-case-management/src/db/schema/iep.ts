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
  meetingSubtypeEnum,
  meetingTypeEnum,
  progressReportEntryStatusEnum,
  progressReportStatusEnum,
  promptLevelEnum,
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
    // Per-version metadata jsonb. Cluster 15 stores the Texas IEP
    // supplements here under `autismSupplement` (OBL-025) and
    // `viSupplement` (OBL-026) — they're per-version artifacts since
    // every IEP version's autism/VI consideration is recorded anew.
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    // OBL-008 (§300.323(c)(2)): CM-declared stamp marking implementation as
    // underway after the ARD. Null until the CM hits "Mark implementation
    // underway" on the version page. Distinct from `effectiveAt` (the legal
    // start date) because IDEA's "as soon as possible" window can lag the
    // signed effective date and we want a separate, auditable acknowledgment.
    implementationEffectiveAt: timestamp("implementation_effective_at", {
      withTimezone: true,
    }),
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
    // R1 four-component structure (timeframe / conditions / behavior / criterion)
    timeframe: text("timeframe"),
    conditions: text("conditions"),
    behavior: text("behavior"),
    criterion: text("criterion"),
    statement: text("statement").notNull(),
    baseline: text("baseline"),
    target: text("target"),
    measurementMethod: text("measurement_method"),
    reportingCadence: text("reporting_cadence"),
    // R3 academic goals: TEKS code linkage (Texas Essential Knowledge & Skills)
    teksCode: text("teks_code"),
    // R5 prompt-level expectation (functional/behavioral/communication/self-care goals)
    promptLevel: promptLevelEnum("prompt_level"),
    // R8 short-term objectives required for alternate-assessment students (OBL-012)
    benchmarks: jsonb("benchmarks")
      .$type<Array<{ statement: string; targetDate: string; mastered: boolean }>>()
      .notNull()
      .default([]),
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
    // OBL-033 — each service line must be linked to at least one goal
    // domain it supports. Empty array means "not yet linked" and fails the
    // service↔goal linkage validator at IEP finalize time.
    goalDomainCovered: jsonb("goal_domain_covered")
      .$type<string[]>()
      .notNull()
      .default([]),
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
    // legacy meeting_type kept for historical compatibility; subtype is the
    // ADR-0003 discriminator gating xstate guards (annual / manifestation /
    // amendment_without_meeting / transition / initial_post_fie / etc.)
    meetingType: meetingTypeEnum("meeting_type").notNull(),
    subtype: meetingSubtypeEnum("subtype").notNull().default("annual"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    heldAt: timestamp("held_at", { withTimezone: true }),
    // OBL-019: Texas 10-school-day ARD recess when no consensus reached
    recessStartedAt: timestamp("recess_started_at", { withTimezone: true }),
    recessEndsAt: timestamp("recess_ends_at", { withTimezone: true }),
    // OBL-037 / OBL-038: per-attendee signature + agree/disagree; replaces flat
    // participants list with structured agreement state at recording time.
    participants: jsonb("participants")
      .$type<Array<{
        personId: string;
        role?: string;
        signatureAt?: string;
        agreement?: "agreed" | "disagreed" | "abstained";
        // OBL-049: excusal record when member's curriculum area discussed
        excusedAt?: string;
        excusedInputProvided?: boolean;
        /** OBL-010: implementer RSVP acceptance (declined-with-input flows
         * through excusedAt + excusedInputProvided instead). */
        confirmedAt?: string;
        /** Free-text from the implementer when they decline / are excused. */
        writtenInput?: string;
      }>>()
      .notNull()
      .default([]),
    // OBL-045: special factors consideration (5-item checklist at every ARD)
    specialFactorsConsidered: jsonb("special_factors_considered")
      .$type<{
        behavior?: { considered: boolean; rationale?: string };
        lep_language?: { considered: boolean; rationale?: string };
        braille?: { considered: boolean; rationale?: string };
        deaf_hh_communication?: { considered: boolean; rationale?: string };
        assistive_technology?: { considered: boolean; rationale?: string };
      }>()
      .notNull()
      .default({}),
    noticeSentAt: timestamp("notice_sent_at", { withTimezone: true }),
    minutesDocId: text("minutes_doc_id"),
    organizerPersonId: uuid("organizer_person_id").references(() => persons.id),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("meetings_student_idx").on(table.studentId),
    index("meetings_subtype_idx").on(table.subtype),
  ],
);

// Quarterly progress reports. One row per (iep_version × reporting window).
// The CM creates an entry by reviewing the auto-drafted goal-by-goal status,
// then `finalize` flips the report to delivered and fans out to family via
// implementation_notices.
export const progressReports = pgTable(
  "progress_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
    status: progressReportStatusEnum("status").notNull().default("draft"),
    narrative: text("narrative"),
    draftedByPersonId: uuid("drafted_by_person_id").references(() => persons.id),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    finalizedByPersonId: uuid("finalized_by_person_id").references(
      () => persons.id,
    ),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("progress_reports_iep_version_idx").on(table.iepVersionId),
    index("progress_reports_status_idx").on(table.status),
  ],
);

// Decisions recorded at an ARD meeting (post-meeting, structured DAP-style).
// Each decision can hand off into the PWN drafter with trigger + scope
// pre-filled so the case manager's post-ARD paperwork is one click, not
// thirty minutes of re-typing.
export const ardDecisions = pgTable(
  "ard_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    // Nullable to support pre-meeting decisions such as Cluster 10's
    // SPED/RSP "flag for revision" — the flag is raised before an interim
    // ARD is scheduled, so no meeting row exists yet. When the CM later
    // convenes the interim ARD, the flag's meetingId is set at that time.
    meetingId: uuid("meeting_id").references(() => meetings.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    narrative: text("narrative").notNull(),
    pwnTriggerEvent: text("pwn_trigger_event"),
    pwnTriggerScope: text("pwn_trigger_scope"),
    decidedAt: timestamp("decided_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    recordedByPersonId: uuid("recorded_by_person_id").references(
      () => persons.id,
    ),
    pwnId: uuid("pwn_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [index("ard_decisions_meeting_idx").on(table.meetingId)],
);

// Per-goal decision captured during progress-report finalization. Overrides
// the auto-inferred status from rubric data so the team has explicit consent
// on each goal's standing (Met / Continued / Modified / Discontinued).
export const progressReportEntries = pgTable(
  "progress_report_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    progressReportId: uuid("progress_report_id")
      .notNull()
      .references(() => progressReports.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    status: progressReportEntryStatusEnum("status").notNull(),
    narrative: text("narrative"),
    overriddenByPersonId: uuid("overridden_by_person_id").references(
      () => persons.id,
    ),
    overriddenAt: timestamp("overridden_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("progress_report_entries_report_idx").on(table.progressReportId),
    index("progress_report_entries_goal_idx").on(table.goalId),
  ],
);
