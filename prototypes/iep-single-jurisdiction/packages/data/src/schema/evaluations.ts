import {
  boolean,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { students } from "./student";
import { users } from "./user";

// ADR-0006 → evaluations + reed_records.
//
// Initial FIE drives the 45-school-day clock (34 CFR §300.301(c) + TEC
// §29.004 → OBL-001 in the enforcement map). Reevaluation is required
// every 3 years unless waived in writing (34 CFR §300.303 → OBL-005).
// §504 evaluation under 34 CFR §104.35 → OBL-063.
//
// State machine + 45-school-day calendar live in @iep/domain; this
// table is the persistence layer the machine reads from + writes to.

export const evaluationTypeEnum = pgEnum("evaluation_type", [
  "initial_fie",
  "reevaluation",
  "section_504_evaluation",
]);

export const evaluationStateEnum = pgEnum("evaluation_state", [
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
  "eligibility_determined",
]);

export type AssessmentEntry = {
  kind: string;
  instrument: string;
  conductedAt: string; // ISO date
};

export const evaluations = pgTable(
  "evaluations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    evaluationType: evaluationTypeEnum("evaluation_type").notNull(),
    state: evaluationStateEnum("state").notNull().default("consent_pending"),
    // Anchor for the 45-school-day FIE timeline.
    consentReceivedAt: date("consent_received_at"),
    // Computed from consent + district calendar; recorded on this row
    // so the queue can sort by deadline without recomputing on every
    // render.
    reportDueAt: date("report_due_at"),
    reportFinalizedAt: date("report_finalized_at"),
    eligibilityDeterminedAt: date("eligibility_determined_at"),
    eligibilityOutcome: text("eligibility_outcome"),
    conductedByPersonId: uuid("conducted_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    assessmentsConducted: jsonb("assessments_conducted")
      .$type<AssessmentEntry[]>()
      .notNull()
      .default([]),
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
    index("evaluations_student_idx").on(table.studentId),
    index("evaluations_state_idx").on(table.state),
  ],
);

export type Evaluation = typeof evaluations.$inferSelect;
export type NewEvaluation = typeof evaluations.$inferInsert;

// OBL-006: Review of Existing Evaluation Data — 34 CFR §300.305. ARD
// committee + parent review existing data to decide whether further
// assessments are needed. One row per evaluation; the UI lets the team
// update an existing record rather than spawning a new one.
export type ReedAttendeeEntry = {
  personId?: string;
  displayName?: string;
  role?: string;
};

export const reedRecords = pgTable(
  "reed_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    evaluationId: uuid("evaluation_id").references(() => evaluations.id, {
      onDelete: "cascade",
    }),
    conductedAt: date("conducted_at").notNull(),
    attendees: jsonb("attendees")
      .$type<ReedAttendeeEntry[]>()
      .notNull()
      .default([]),
    additionalAssessmentsNeeded: boolean("additional_assessments_needed")
      .notNull()
      .default(false),
    rationale: text("rationale"),
    parentInformedOfRightToRequestAt: date(
      "parent_informed_of_right_to_request_at",
    ),
    // §300.305 per-area decisions live in metadata.evaluationAreas as
    // Record<ReedArea, { decision: ReedDecision; rationale?: string }>;
    // the closed lists live in @iep/domain/evaluations.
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
    index("reed_records_student_idx").on(table.studentId),
    index("reed_records_evaluation_idx").on(table.evaluationId),
  ],
);

export type ReedRecord = typeof reedRecords.$inferSelect;
export type NewReedRecord = typeof reedRecords.$inferInsert;
