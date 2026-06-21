import {
  boolean,
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import { evaluationStateEnum, evaluationTypeEnum } from "./enums";

/**
 * ADR-0006: Evaluation reports (FIE + reevaluation + §504 evaluation).
 *
 * Initial FIE drives the 45-school-day clock (TEC §29.004, OBL-001).
 * Reevaluation is required every 3 years unless waived in writing
 * (34 CFR §300.303, OBL-005).
 * §504 evaluation under 34 CFR §104.35 (OBL-063).
 */
export const evaluations = pgTable(
  "evaluations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    evaluationType: evaluationTypeEnum("evaluation_type").notNull(),
    state: evaluationStateEnum("state").notNull().default("consent_pending"),
    // Anchor for FIIE 45-school-day timeline
    consentReceivedAt: date("consent_received_at"),
    // Computed deadline from consent + district calendar; updated on attendance
    reportDueAt: date("report_due_at"),
    reportFinalizedAt: date("report_finalized_at"),
    eligibilityDeterminedAt: date("eligibility_determined_at"),
    eligibilityOutcome: text("eligibility_outcome"), // free-text; structured later
    conductedByPersonId: uuid("conducted_by_person_id").references(
      () => persons.id,
    ),
    // List of assessments performed (psychological, academic, speech, OT, etc.)
    assessmentsConducted: jsonb("assessments_conducted")
      .$type<Array<{ kind: string; instrument: string; conductedAt: string }>>()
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

/**
 * OBL-006: Review of Existing Evaluation Data (REED) — required before any
 * reevaluation per 34 CFR §300.305. ARD committee + parent review existing
 * data to determine whether additional assessments are needed.
 */
export const reedRecords = pgTable(
  "reed_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    evaluationId: uuid("evaluation_id").references(() => evaluations.id),
    conductedAt: date("conducted_at").notNull(),
    // OBL-006 attendees can be either real persons.id references (when a
    // person picker is wired) or free-text rows captured at the meeting.
    // The jsonb tolerates both shapes; readers should prefer displayName
    // when present and fall back to a persons.id lookup otherwise.
    attendees: jsonb("attendees")
      .$type<
        Array<{ personId?: string; displayName?: string; role?: string }>
      >()
      .notNull()
      .default([]),
    // §300.305(a)(2): determination of whether additional assessments needed
    additionalAssessmentsNeeded: boolean("additional_assessments_needed")
      .notNull()
      .default(false),
    rationale: text("rationale"),
    parentInformedOfRightToRequestAt: date(
      "parent_informed_of_right_to_request_at",
    ),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("reed_records_student_idx").on(table.studentId),
    index("reed_records_evaluation_idx").on(table.evaluationId),
  ],
);
