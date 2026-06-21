// interactions: the per-session assessment-event log. The hot table of this
// app. Modelled as a TimescaleDB hypertable on captured_at — see the
// hand-authored drizzle/0001_timescale_setup.sql migration that runs
// create_hypertable() after this table is created.
//
// Hypertable PK constraint: TimescaleDB requires the partition column to
// participate in any unique index. Hence the composite PRIMARY KEY (id,
// captured_at) below. UUID id is still globally unique.
//
// Field provenance (the "we follow published guidance" claim):
//
// Headers (studentId, capturedAt, providerId, setting, goalId) — Texas SPED
// Support data-collection sheets (Feb 2025 rev): trial-by-trial, frequency,
// duration, interval, ABC, task analysis.
// https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection
//
// durationMinutes — NCII Student Intervention Implementation Log
// (https://intensiveintervention.org/resource/student-intervention-implementation-log)
// + ASHA Documentation in Schools "quantify the amount of services (minutes)
// provided" (https://www.asha.org/practice-portal/professional-issues/documentation-in-schools/).
// Also satisfies IDEA §300.320(a)(7) anticipated frequency/location/duration
// (CMS Comprehensive Guide May 2023 cross-reference).
//
// setting — PBIS FACTS Part A "activity or routine (e.g. small group
// instruction, math, transition)"
// (https://www.pbis.org/resource/efficient-functional-behavior-assessment-the-functional-assessment-checklist-for-teachers-and-staff-facts).
// IRIS IEP01 p.9 "clearly specified settings where data collection occurs."
//
// groupSize — ASHA "how the service was provided (e.g., group vs. individual)"
// + CMS School-Based Services (group vs. individual is billing-determinative).
//
// promptLevel — see promptLevelEnum docs in schema/enums.ts.
//
// resultValue / resultTrialsCorrect / resultTrialsTotal — polymorphic per
// goal.measurementType. ASHA: "quantitative description of the student's
// performance." Texas Trial-by-Trial Recording: "record data for each
// opportunity, or trial." NCII Progress Monitoring Tool: "Score" column.
// https://intensiveintervention.org/resource/student-progress-monitoring-tool-data-collection-and-graphing-excel
//
// notes / metadata — see notes column doc and the typed metadata shape
// enforced in src/lib/measurement.ts. The metadata jsonb is the load-bearing
// extensibility point: per-trial / per-interval / per-step detail and ABC
// fields all live there as typed sub-objects, so an export to a Texas
// template is lossless without adding columns.

import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import { goals } from "./iep";
import { promptLevelEnum } from "./enums";

export const interactions = pgTable(
  "interactions",
  {
    id: uuid("id").defaultRandom().notNull(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "restrict" }),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => persons.id, { onDelete: "restrict" }),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    durationMinutes: integer("duration_minutes"),
    setting: text("setting"),
    groupSize: integer("group_size").notNull().default(1),
    promptLevel: promptLevelEnum("prompt_level").notNull(),
    resultValue: numeric("result_value"),
    resultTrialsCorrect: integer("result_trials_correct"),
    resultTrialsTotal: integer("result_trials_total"),
    notes: text("notes"),
    // Typed jsonb shape (validated via Zod in src/lib/measurement.ts):
    //   metadata.trials:    Array<{ correct: boolean; promptLevel?: PromptLevel }>
    //   metadata.intervals: Array<{ startedAt?: string; endedAt?: string; observed?: boolean }>
    //   metadata.steps:     Array<{ name: string; promptLevel: PromptLevel }>
    //   metadata.abc:       { antecedent: string; behavior: string; consequence: string }
    // The shape is the single point where every published-source field maps
    // to a typed slot; the Texas exporter reads from here.
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      name: "interactions_pkey",
      columns: [table.id, table.capturedAt],
    }),
    index("interactions_student_captured_idx").on(
      table.studentId,
      table.capturedAt.desc(),
    ),
    index("interactions_goal_captured_idx").on(
      table.goalId,
      table.capturedAt.desc(),
    ),
  ],
);
