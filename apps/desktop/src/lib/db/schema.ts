import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/**
 * Typed enums — single source of truth. Exported here so schema and
 * consumers (queries, score, cells) share the same string literal
 * unions. No `as never` casts anywhere downstream.
 */
export const CRITERION_TYPES = [
  "percent",
  "count",
  "minutes",
  "rate",
  "steps_independent",
] as const;
export type CriterionType = (typeof CRITERION_TYPES)[number];

export const GOAL_STATUSES = ["active", "met", "discontinued"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  dateOfBirth: text("date_of_birth"),
  grade: text("grade"),
  notes: text("notes"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const assessmentTemplates = sqliteTable("assessment_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id"),
  itemsJson: text("items_json").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const goals = sqliteTable("goals", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  templateId: text("template_id")
    .notNull()
    .references(() => assessmentTemplates.id),
  name: text("name").notNull(),
  // Short label for headers / cards (falls back to first 60 chars of name).
  nickname: text("nickname"),
  criterionType: text("criterion_type", { enum: CRITERION_TYPES })
    .$type<CriterionType>()
    .notNull(),
  criterionTarget: real("criterion_target").notNull(),
  criterionConsecutive: integer("criterion_consecutive").notNull().default(3),
  baselineMean: real("baseline_mean"),
  // Optional stable Y-axis floor/ceiling for the progress chart.
  // Klingbeil et al. — auto-fit Y-axis reduces decision reliability.
  chartFloor: real("chart_floor"),
  chartCeiling: real("chart_ceiling"),
  iepStartDate: text("iep_start_date").notNull(),
  iepEndDate: text("iep_end_date").notNull(),
  status: text("status", { enum: GOAL_STATUSES })
    .$type<GoalStatus>()
    .notNull()
    .default("active"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const goalPhases = sqliteTable("goal_phases", {
  id: text("id").primaryKey(),
  goalId: text("goal_id")
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
  // 'baseline' | 'intervention' | 'maintenance' | <freeform>
  name: text("name").notNull(),
  startedOn: text("started_on").notNull(),
  notes: text("notes"),
  createdAt: integer("created_at").notNull(),
});

export const observers = sqliteTable("observers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role"),
  createdAt: integer("created_at").notNull(),
});

export const reportTemplates = sqliteTable("report_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id"),
  pageSize: text("page_size").notNull().default("Letter"),
  marginsJson: text("margins_json").notNull(),
  cellsJson: text("cells_json").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const assessmentResults = sqliteTable("assessment_results", {
  id: text("id").primaryKey(),
  goalId: text("goal_id")
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
  templateId: text("template_id")
    .notNull()
    .references(() => assessmentTemplates.id),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  valuesJson: text("values_json").notNull(),
  capturedAt: integer("captured_at").notNull(),
  capturedBy: text("captured_by"),
});

export type Student = typeof students.$inferSelect;
export type AssessmentTemplateRow = typeof assessmentTemplates.$inferSelect;
export type AssessmentResultRow = typeof assessmentResults.$inferSelect;
export type GoalRow = typeof goals.$inferSelect;
export type GoalPhaseRow = typeof goalPhases.$inferSelect;
export type ObserverRow = typeof observers.$inferSelect;
export type ReportTemplateRow = typeof reportTemplates.$inferSelect;

// INIT_SQL runs on every db client open. It must be idempotent:
// `CREATE TABLE IF NOT EXISTS` only creates when the table is missing,
// so existing data is preserved across dev reboots. Schema changes
// happen by wiping `data/app.db` and letting `pnpm synth` reseed.
// (The round-1 legacy `assessments` table is dropped on first run only
// because the file may exist from a pre-rewrite dev session; it's a
// no-op afterward.)
export const INIT_SQL = `
DROP TABLE IF EXISTS assessments;

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  date_of_birth TEXT,
  grade TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS assessment_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT,
  items_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES assessment_templates(id),
  name TEXT NOT NULL,
  nickname TEXT,
  criterion_type TEXT NOT NULL,
  criterion_target REAL NOT NULL,
  criterion_consecutive INTEGER NOT NULL DEFAULT 3,
  baseline_mean REAL,
  chart_floor REAL,
  chart_ceiling REAL,
  iep_start_date TEXT NOT NULL,
  iep_end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_phases (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  started_on TEXT NOT NULL,
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS observers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS report_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT,
  page_size TEXT NOT NULL DEFAULT 'Letter',
  margins_json TEXT NOT NULL,
  cells_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS assessment_results (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES assessment_templates(id),
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  values_json TEXT NOT NULL,
  captured_at INTEGER NOT NULL,
  captured_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_students_name ON students(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_templates_updated ON assessment_templates(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_goals_student ON goals(student_id, status);
CREATE INDEX IF NOT EXISTS idx_phases_goal ON goal_phases(goal_id, started_on);
CREATE INDEX IF NOT EXISTS idx_results_student ON assessment_results(student_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_goal ON assessment_results(goal_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_template ON assessment_results(template_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_templates_updated ON report_templates(updated_at DESC);
`;
