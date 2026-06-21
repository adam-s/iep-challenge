import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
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
import { users } from "./user";

// ADR-0005 — discipline lifecycle (34 CFR §300.530–§300.536 +
// 19 TAC §89.1053). Four tables backing the OBL register's hottest
// unenforced corner:
//
//   discipline_incidents    — removal events, cumulative-day counter
//   manifestation_determinations
//                           — §300.530(e) review on placement-change
//   iaes_placements         — §300.530(g) special-circumstance setting
//   restraint_incidents     — §89.1053 restraint documentation
//
// The 10-school-day removal threshold (triggers MDR) and 45-school-day
// IAES cap live in @iep/domain/discipline; this layer is persistence.

export const disciplineReasonEnum = pgEnum("discipline_reason", [
  "behavioral_infraction",
  "code_of_conduct_violation",
  "weapons",
  "drugs",
  "serious_bodily_injury",
  "threat",
  "other",
]);

export const disciplinePlacementStateEnum = pgEnum(
  "discipline_placement_state",
  [
    "in_placement",
    "removed_short_term",
    "tracking_with_services",
    "stay_put_in_iaes",
    "expelled",
  ],
);

export const manifestationOutcomeEnum = pgEnum("manifestation_outcome", [
  "pending",
  "yes_manifestation",
  "no_manifestation",
]);

export const iaesSpecialCircumstanceEnum = pgEnum(
  "iaes_special_circumstance",
  ["weapons", "drugs", "serious_bodily_injury"],
);

export const disciplineIncidents = pgTable(
  "discipline_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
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
    similarBehaviorFlag: boolean("similar_behavior_flag")
      .notNull()
      .default(false),
    similarCircumstancesFlag: boolean("similar_circumstances_flag")
      .notNull()
      .default(false),
    servicesProvidedFromDay11: boolean("services_provided_from_day_11")
      .notNull()
      .default(false),
    recordedByPersonId: uuid("recorded_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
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
    index("discipline_student_year_idx").on(table.studentId, table.schoolYear),
    index("discipline_date_idx").on(table.incidentDate),
  ],
);

export type DisciplineIncident = typeof disciplineIncidents.$inferSelect;
export type NewDisciplineIncident = typeof disciplineIncidents.$inferInsert;

// OBL-058 — manifestation determination per 34 CFR §300.530(e). Spawned
// when a removal pushes cumulative school-day removals past 10. Deadline
// is +10 school days from the placement-change decision (computed by
// @iep/domain/discipline at create time).
export const manifestationDeterminations = pgTable(
  "manifestation_determinations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    triggerIncidentId: uuid("trigger_incident_id").references(
      () => disciplineIncidents.id,
      { onDelete: "set null" },
    ),
    placementChangeDecisionAt: date(
      "placement_change_decision_at",
    ).notNull(),
    deadlineAt: date("deadline_at").notNull(),
    heldAt: date("held_at"),
    outcome: manifestationOutcomeEnum("outcome").notNull().default("pending"),
    rationale: text("rationale"),
    // §300.530(f): YES → conduct/review FBA + BIP, return to placement
    fbaConducted: boolean("fba_conducted").notNull().default(false),
    bipReviewed: boolean("bip_reviewed").notNull().default(false),
    signedByPersonId: uuid("signed_by_person_id").references(() => users.id, {
      onDelete: "set null",
    }),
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
    index("manifestations_student_idx").on(table.studentId),
    index("manifestations_outcome_idx").on(table.outcome),
    index("manifestations_deadline_idx").on(table.deadlineAt),
    // At most one pending MDR per student. Concurrent createIncident
    // calls that both try to spawn a fresh MDR will collide on this
    // index; the second insert fails fast with a unique-violation.
    uniqueIndex("manifestations_one_pending_per_student")
      .on(table.studentId)
      .where(sql`outcome = 'pending'`),
    // Deadline must follow the placement-change decision.
    check(
      "manifestations_deadline_after_decision",
      sql`${table.deadlineAt} >= ${table.placementChangeDecisionAt}`,
    ),
  ],
);

export type ManifestationDetermination =
  typeof manifestationDeterminations.$inferSelect;
export type NewManifestationDetermination =
  typeof manifestationDeterminations.$inferInsert;

// OBL-059 — Interim Alternative Educational Setting per §300.530(g).
// 45-school-day cap for the three special circumstances; computed at
// create time by @iep/domain/discipline.
export const iaesPlacements = pgTable(
  "iaes_placements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    specialCircumstance: iaesSpecialCircumstanceEnum(
      "special_circumstance",
    ).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    actualEndDate: date("actual_end_date"),
    // OBL-060: stay-put during appeal
    appealFiledAt: date("appeal_filed_at"),
    stayPutActive: boolean("stay_put_active").notNull().default(false),
    hearingDecisionAt: date("hearing_decision_at"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("iaes_student_idx").on(table.studentId),
    index("iaes_stay_put_idx").on(table.stayPutActive),
    check(
      "iaes_end_after_start",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
  ],
);

export type IaesPlacement = typeof iaesPlacements.$inferSelect;
export type NewIaesPlacement = typeof iaesPlacements.$inferInsert;

// OBL-061 — restraint incident per 19 TAC §89.1053. Same-day verbal
// parent notification + written notice within one school day +
// TEA-format documentation of 11 items.
export const restraintIncidents = pgTable(
  "restraint_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    description: text("description").notNull(),
    appliedByPersonId: uuid("applied_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    parentNotifiedAt: timestamp("parent_notified_at", { withTimezone: true }),
    teaFormatDocumented: boolean("tea_format_documented")
      .notNull()
      .default(false),
    teaFormatDocumentedAt: timestamp("tea_format_documented_at", {
      withTimezone: true,
    }),
    documentedByPersonId: uuid("documented_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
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
    index("restraints_student_idx").on(table.studentId),
    index("restraints_occurred_idx").on(table.occurredAt),
  ],
);

export type RestraintIncident = typeof restraintIncidents.$inferSelect;
export type NewRestraintIncident = typeof restraintIncidents.$inferInsert;
