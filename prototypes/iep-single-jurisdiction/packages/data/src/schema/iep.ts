import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { students } from "./student";

// Approval state — the lifecycle status of an IEP version. Separate from
// the ARD machine state (which lives in currentSnapshot.value); this enum
// captures the macro lifecycle (draft → effective → superseded) that
// callers filter and route on.
export const approvalStateEnum = pgEnum("approval_state", [
  "draft",
  "in_review",
  "approved",
  "effective",
  "superseded",
  "archived",
]);

// Meeting subtype — mirrors ARDSubtype in @iep/domain/machines/ard but
// stays a DB-side enum so queries can filter without joining JSONB.
export const meetingSubtypeEnum = pgEnum("meeting_subtype", [
  "annual",
  "initial_post_fie",
  "manifestation_determination",
  "transition",
  "dismissal_exit",
  "amendment_without_meeting",
  "reevaluation",
]);

// One IEP per student in v1. The 1:N container is here for future
// cross-school migrations and historical-IEP retrieval.
export const ieps = pgTable("ieps", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  // Cross-version IEP state — currently holds
  // `transitionConsideration` per @iep/domain/transition. Per-version
  // state still lives on iep_versions.currentSnapshot.
  metadata: jsonb("metadata")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  // OBL-004 — 365-day annual ARD review clock. Set on IEP finalize
  // (effective date + 365 days; the precise calendar math lives in the
  // ARD finalize action). Nullable on existing rows; the next finalize
  // cycle populates it. Read by /admin and /case-manager deadline
  // triage strips. We do NOT backfill historical rows — a null here
  // surfaces in the cell as a known-gap rather than a fabricated date.
  annualReviewDueAt: timestamp("annual_review_due_at", {
    withTimezone: true,
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Iep = typeof ieps.$inferSelect;
export type NewIep = typeof ieps.$inferInsert;

// Versions are the unit of finalization. `currentSnapshot` holds the
// persisted XState snapshot (machine value + ARDContext). Caller (server
// action) hydrates → fires event → writes back. The (iepId, versionNumber)
// pair is unique so concurrent finalization attempts on the same version
// collide rather than silently duplicating.
export const iepVersions = pgTable(
  "iep_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    iepId: uuid("iep_id")
      .notNull()
      .references(() => ieps.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    approvalState: approvalStateEnum("approval_state")
      .notNull()
      .default("draft"),
    currentSnapshot: jsonb("current_snapshot").notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("iep_versions_iep_idx").on(table.iepId),
    uniqueIndex("iep_versions_iep_version_idx").on(
      table.iepId,
      table.versionNumber,
    ),
  ],
);

export type IepVersion = typeof iepVersions.$inferSelect;
export type NewIepVersion = typeof iepVersions.$inferInsert;

// Meetings are the queryable view of the ARD-machine context. The
// snapshot in iep_versions.currentSnapshot is the source of truth; this
// table makes "show me all upcoming meetings" cheap without scanning
// JSONB, and gives us per-meeting timestamps for the UI.
export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    subtype: meetingSubtypeEnum("subtype").notNull(),
    noticeSentAt: timestamp("notice_sent_at", { withTimezone: true }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    recessStartedAt: timestamp("recess_started_at", { withTimezone: true }),
    recessEndsAt: timestamp("recess_ends_at", { withTimezone: true }),
    recessWaivedAt: timestamp("recess_waived_at", { withTimezone: true }),
    forcedImplementationAt: timestamp("forced_implementation_at", {
      withTimezone: true,
    }),
    recordedAt: timestamp("recorded_at", { withTimezone: true }),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    participants: jsonb("participants")
      .notNull()
      .default(sql`'[]'::jsonb`),
    specialFactorsConsidered: jsonb("special_factors_considered"),
    recorderNotes: text("recorder_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("meetings_iep_version_idx").on(table.iepVersionId)],
);

export type Meeting = typeof meetings.$inferSelect;
export type NewMeeting = typeof meetings.$inferInsert;

// Goals + supports + services — the contents of an IEP version. All
// three cascade-delete on iep_versions deletion. Enums lifted from
// prototypes/iep-ard-lifecycle/src/db/schema/enums.ts; the prototype's
// tenant column is dropped (no multi-tenancy in v1).

export const responsiblePartyKindEnum = pgEnum("responsible_party_kind", [
  "person",
  "role",
  "team",
]);

export const supportTypeEnum = pgEnum("support_type", [
  "accommodation",
  "supplementary_aid",
  "modification",
  "support_for_school_personnel",
  "assistive_technology",
]);

export const serviceTypeEnum = pgEnum("service_type", [
  "special_education",
  "speech_language",
  "occupational_therapy",
  "physical_therapy",
  "counseling",
  "behavioral_support",
  "other_related_service",
]);

// Typed shape for goals.metadata. The four narrative-style fields the
// OBL-011 validator needs but that don't earn first-class columns live
// inside `fields`. Future extensions (TEKS code, prompt level,
// benchmarks) lift in their own iteration.
export type GoalMetadata = {
  fields?: {
    timeframe?: string;
    conditions?: string;
    behavior?: string;
    criterion?: string;
  };
  [k: string]: unknown;
};

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    statement: text("statement").notNull(),
    // baseline / target / measurementMethod are first-class columns
    // because the OBL-011 finalization gate reads them directly. The
    // four narrative-style fields (timeframe / conditions / behavior /
    // criterion) live in metadata.fields — see GoalMetadata.
    baseline: text("baseline"),
    target: text("target"),
    measurementMethod: text("measurement_method"),
    reportingCadence: text("reporting_cadence"),
    ownerKind: responsiblePartyKindEnum("owner_kind"),
    ownerId: uuid("owner_id"),
    // Lightweight workflow signal — a teacher viewing the student can
    // flag a goal as "needs revision at the next ARD" without invoking
    // an amendment or PWN. Surfaces in the caseload + ARD prep gate.
    flaggedForRevisionAt: timestamp("flagged_for_revision_at", {
      withTimezone: true,
    }),
    flagReason: text("flag_reason"),
    metadata: jsonb("metadata").$type<GoalMetadata>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("goals_iep_version_idx").on(table.iepVersionId)],
);

export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;

export const supportObligations = pgTable(
  "support_obligations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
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
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("support_obligations_iep_version_idx").on(table.iepVersionId),
  ],
);

export type SupportObligation = typeof supportObligations.$inferSelect;
export type NewSupportObligation = typeof supportObligations.$inferInsert;

export const servicePlans = pgTable(
  "service_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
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
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("service_plans_iep_version_idx").on(table.iepVersionId)],
);

export type ServicePlan = typeof servicePlans.$inferSelect;
export type NewServicePlan = typeof servicePlans.$inferInsert;
