import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, sections, tenants } from "./identity";
import {
  lessonAssessmentTypeEnum,
  lessonDemandKindEnum,
} from "./enums";

/**
 * Operational unit IDEA implementation lives in. Lessons are scheduled
 * instances of instruction within a section. v2 introduces them as the
 * input to the deterministic lesson→support matcher on /today.
 *
 * Not promoted to a graph_edge node kind in v2 — queried relationally only.
 */
export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes"),
    standards: jsonb("standards")
      .$type<string[]>()
      .notNull()
      .default([]),
    assessmentType: lessonAssessmentTypeEnum("assessment_type")
      .notNull()
      .default("none"),
    createdByPersonId: uuid("created_by_person_id").references(() => persons.id),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("lessons_tenant_idx").on(table.tenantId),
    index("lessons_section_scheduled_idx").on(
      table.tenantId,
      table.sectionId,
      table.scheduledAt,
    ),
  ],
);

/**
 * Lesson-demand tags — deterministic inputs to matchSupportsForLesson().
 * A lesson can have many demand kinds; the matcher returns candidate
 * supports keyed off the (demand × student's IEP supports) intersection.
 */
export const lessonDemands = pgTable(
  "lesson_demands",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    demandKind: lessonDemandKindEnum("demand_kind").notNull(),
    notes: text("notes"),
  },
  (table) => [
    index("lesson_demands_lesson_idx").on(table.lessonId),
    index("lesson_demands_kind_idx").on(table.demandKind),
  ],
);
