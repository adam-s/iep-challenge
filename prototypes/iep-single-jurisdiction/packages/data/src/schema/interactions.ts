import {
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { goals } from "./iep";
import { students } from "./student";
import { users } from "./user";

// Six prompt levels lifted verbatim from prototypes/iep-assessment.
// Independent is the apex; ordering is conventional fade-in order.
export const promptLevelEnum = pgEnum("prompt_level", [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
]);

// Quick-capture interaction events — a teacher records "I just saw X
// happen" against a specific goal. resultValue is a single numeric
// column representing whatever the goal's measurementMethod calls for
// (percent correct, rate per minute, frequency count). The polymorphic
// rate/interval/discrete-trial variants from the prototype are deferred
// to the evidence-chain block; this surface ships with a single value
// + prompt level + optional setting/notes so progress sparklines have
// something to render and the cyclical progress report has evidence.
export const interactions = pgTable(
  "interactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    capturedByPersonId: uuid("captured_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    promptLevel: promptLevelEnum("prompt_level").notNull(),
    // 0–100 percent, or a raw count — interpreted by the goal's
    // measurementMethod. numeric() keeps two-decimal precision without
    // overcommitting to a unit.
    resultValue: numeric("result_value", { precision: 8, scale: 2 }),
    durationMinutes: integer("duration_minutes"),
    setting: text("setting"),
    notes: text("notes"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("interactions_student_idx").on(table.studentId),
    index("interactions_goal_captured_idx").on(table.goalId, table.capturedAt),
  ],
);

export type Interaction = typeof interactions.$inferSelect;
export type NewInteraction = typeof interactions.$inferInsert;
