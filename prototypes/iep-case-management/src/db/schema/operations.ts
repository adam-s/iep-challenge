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
import { iepVersions, meetings, servicePlans, goals, supportObligations } from "./iep";
import {
  disciplinePlacementStateEnum,
  disciplineReasonEnum,
  iaesSpecialCircumstanceEnum,
  manifestationOutcomeEnum,
  noticeChannelEnum,
  noticeStatusEnum,
  sessionStatusEnum,
  taskStatusEnum,
  taskTypeEnum,
} from "./enums";

export const implementationNotices = pgTable(
  "implementation_notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    recipientPersonId: uuid("recipient_person_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    responsibilityRef: text("responsibility_ref").notNull(),
    channel: noticeChannelEnum("channel").notNull().default("in_app"),
    status: noticeStatusEnum("status").notNull().default("pending"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    failureReason: text("failure_reason"),
    // OBL-008 mirror of iep_versions.implementation_effective_at, stamped onto
    // the notice at fan-out time so each implementer sees a fixed "starting
    // [date]" without re-joining the version row.
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    // OBL-044 per-implementer extract — supports + services this recipient
    // personally owns under the new version. Null on legacy/manual sends;
    // populated by the fan-out path at finalize.
    roleAssignmentSlice: jsonb("role_assignment_slice").$type<{
      supports: Array<{
        obligationId: string;
        label: string;
        frequency: string | null;
        settingScope: string | null;
      }>;
      services: Array<{
        planId: string;
        serviceType: string;
        minutes: number | null;
        frequency: string | null;
        location: string | null;
      }>;
    }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("notices_iep_version_idx").on(table.iepVersionId),
    index("notices_recipient_idx").on(table.recipientPersonId),
    index("notices_status_idx").on(table.status),
  ],
);

export const goalMeasurements = pgTable(
  "goal_measurements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    value: text("value"),
    rubric: text("rubric"),
    capturedBy: uuid("captured_by").references(() => persons.id),
    evidenceRef: uuid("evidence_ref"),
    notes: text("notes"),
  },
  (table) => [index("goal_measurements_goal_idx").on(table.goalId)],
);

export const serviceSessions = pgTable(
  "service_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => servicePlans.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    providerPersonId: uuid("provider_person_id").references(() => persons.id),
    minutesDelivered: integer("minutes_delivered"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    status: sessionStatusEnum("status").notNull().default("scheduled"),
    missReason: text("miss_reason"),
    notes: text("notes"),
  },
  (table) => [
    index("service_sessions_service_idx").on(table.serviceId),
    index("service_sessions_student_idx").on(table.studentId),
  ],
);

export const evidenceItems = pgTable(
  "evidence_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id").references(() => iepVersions.id),
    goalId: uuid("goal_id").references(() => goals.id),
    supportId: uuid("support_id").references(() => supportObligations.id),
    serviceId: uuid("service_id").references(() => servicePlans.id),
    capturedBy: uuid("captured_by").references(() => persons.id),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    artifactType: text("artifact_type").notNull(),
    storageRef: text("storage_ref"),
    summary: text("summary"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("evidence_student_idx").on(table.studentId),
    index("evidence_goal_idx").on(table.goalId),
  ],
);

/**
 * ADR-0005: discipline incidents. Per-student per-school-year cumulative log
 * driving §300.530(b)–(c) (10-cumulative-day removal threshold, services
 * required from day 11) and §300.530(d) (pattern-of-removal detection).
 */
export const disciplineIncidents = pgTable(
  "discipline_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    schoolYear: text("school_year").notNull(),
    incidentDate: date("incident_date").notNull(),
    durationSchoolDays: integer("duration_school_days").notNull().default(1),
    reason: disciplineReasonEnum("reason").notNull(),
    reasonDescription: text("reason_description"),
    placementState: disciplinePlacementStateEnum("placement_state")
      .notNull()
      .default("removed_short_term"),
    // §300.530(d) pattern detection inputs
    similarBehaviorFlag: boolean("similar_behavior_flag").notNull().default(false),
    similarCircumstancesFlag: boolean("similar_circumstances_flag").notNull().default(false),
    proximityBucket: text("proximity_bucket"), // 'within_30_days' | 'within_90_days' | 'longer'
    servicesProvidedFromDay11: boolean("services_provided_from_day_11").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("discipline_student_year_idx").on(table.studentId, table.schoolYear),
    index("discipline_date_idx").on(table.incidentDate),
  ],
);

/**
 * ADR-0005 / OBL-058: manifestation determination per 34 CFR §300.530(e).
 * Triggered within 10 school days of a placement-change decision.
 */
export const manifestationDeterminations = pgTable(
  "manifestation_determinations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    meetingId: uuid("meeting_id").references(() => meetings.id),
    placementChangeDecisionAt: date("placement_change_decision_at").notNull(),
    deadlineAt: date("deadline_at").notNull(), // computed = + 10 school days
    heldAt: date("held_at"),
    outcome: manifestationOutcomeEnum("outcome").notNull().default("pending"),
    rationale: text("rationale"),
    // §300.530(f): YES → conduct/review FBA + BIP, return to placement
    fbaConducted: boolean("fba_conducted").notNull().default(false),
    bipReviewed: boolean("bip_reviewed").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("manifestations_student_idx").on(table.studentId),
    index("manifestations_outcome_idx").on(table.outcome),
  ],
);

/**
 * ADR-0005 / OBL-059: Interim Alternative Educational Setting per
 * 34 CFR §300.530(g). 45-school-day max for special circumstances
 * (weapons / drugs / serious bodily injury); no manifestation determination
 * required for the placement decision itself.
 *
 * Stay-put per Honig v. Doe + §300.533: student remains in IAES during
 * appeal until hearing officer decision OR removal period expiration.
 */
export const iaesPlacements = pgTable(
  "iaes_placements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    specialCircumstance: iaesSpecialCircumstanceEnum("special_circumstance").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(), // start + 45 school days max
    actualEndDate: date("actual_end_date"),
    servicesProvided: jsonb("services_provided")
      .$type<Array<{ serviceType: string; minutesPerWeek: number }>>()
      .notNull()
      .default([]),
    // OBL-060: stay-put during appeal
    appealFiledAt: date("appeal_filed_at"),
    stayPutActive: boolean("stay_put_active").notNull().default(false),
    hearingDecisionAt: date("hearing_decision_at"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("iaes_student_idx").on(table.studentId),
    index("iaes_stay_put_idx").on(table.stayPutActive),
  ],
);

/**
 * ADR-0005 / OBL-061: restraint incident per 19 TAC §89.1053.
 * Same-day parent notification required; TEA-format documentation.
 */
export const restraintIncidents = pgTable(
  "restraint_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    description: text("description").notNull(),
    appliedByPersonId: uuid("applied_by_person_id").references(() => persons.id),
    parentNotifiedAt: timestamp("parent_notified_at", { withTimezone: true }),
    teaFormatDocumented: boolean("tea_format_documented").notNull().default(false),
    teaFormatDocumentedAt: timestamp("tea_format_documented_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("restraints_student_idx").on(table.studentId)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    taskType: taskTypeEnum("task_type").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    ownerPersonId: uuid("owner_person_id").references(() => persons.id),
    dueAt: timestamp("due_at", { withTimezone: true }),
    status: taskStatusEnum("status").notNull().default("open"),
    sourceRef: text("source_ref"),
    escalationRuleId: text("escalation_rule_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("tasks_owner_idx").on(table.ownerPersonId),
    index("tasks_student_idx").on(table.studentId),
    index("tasks_status_idx").on(table.status),
  ],
);
