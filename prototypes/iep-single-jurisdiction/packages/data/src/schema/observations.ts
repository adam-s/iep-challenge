import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { students } from "./student";
import { users } from "./user";

// Teacher-side behavior observation log. Append-only A-B-C entries
// (antecedent / behavior / consequence) plus optional duration +
// intensity. Distinct from `discipline_incidents` — observations are
// informal classroom data, not removals; they feed the case manager's
// progress reporting and the FBA process, not the cumulative-day
// arithmetic.
//
// Lifted from prototypes/iep-app-shells/src/app/(app)/log/behavior/.
export const behaviorObservations = pgTable(
  "behavior_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    authorPersonId: uuid("author_person_id")
      .notNull()
      .references(() => users.id, { onDelete: "set null" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    antecedent: text("antecedent").notNull(),
    behavior: text("behavior").notNull(),
    consequence: text("consequence").notNull(),
    durationSeconds: integer("duration_seconds"),
    intensity: integer("intensity"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("behavior_observations_student_idx").on(table.studentId),
    index("behavior_observations_occurred_idx").on(table.occurredAt),
  ],
);

export type BehaviorObservation = typeof behaviorObservations.$inferSelect;
export type NewBehaviorObservation = typeof behaviorObservations.$inferInsert;
