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
import { iepVersions, servicePlans, goals, supportObligations } from "./iep";
import {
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
