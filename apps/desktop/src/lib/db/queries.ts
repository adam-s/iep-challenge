import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  templateItemsSchema,
  resultValuesSchema,
  validateItems,
  validateValues,
  type TemplateItem,
  type ResultValues,
} from "@iep/widgets";
import {
  reportCellSchema,
  type Margins,
  type PageSize,
  type ReportCell,
  type ReportTemplate,
} from "@/lib/reports/types";
import { db } from "./client";
import {
  assessmentResults,
  assessmentTemplates,
  goalPhases,
  goals,
  observers,
  reportTemplates,
  students,
  type AssessmentTemplateRow,
  type AssessmentResultRow,
  type CriterionType,
  type GoalPhaseRow,
  type GoalRow,
  type GoalStatus,
  type ObserverRow,
  type ReportTemplateRow,
  type Student,
} from "./schema";

export type { CriterionType, GoalStatus, Student } from "./schema";

export const PAGE_SIZE = 20;

// --- students -------------------------------------------------------------

export function listStudents(page: number) {
  const offset = Math.max(0, (page - 1) * PAGE_SIZE);
  const rows = db
    .select()
    .from(students)
    .orderBy(students.lastName, students.firstName)
    .limit(PAGE_SIZE)
    .offset(offset)
    .all();
  const [{ value: total } = { value: 0 }] = db
    .select({ value: count() })
    .from(students)
    .all();
  return { rows, total, page, pageSize: PAGE_SIZE };
}

export function listAllStudents(): Student[] {
  return db
    .select()
    .from(students)
    .orderBy(students.lastName, students.firstName)
    .all();
}

export function getStudent(id: string): Student | undefined {
  return db.select().from(students).where(eq(students.id, id)).get();
}

export function createStudent(input: {
  id?: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  grade?: string;
  notes?: string;
}): Student {
  const now = Date.now();
  const id = input.id ?? crypto.randomUUID();
  db.insert(students)
    .values({
      id,
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: input.dateOfBirth ?? null,
      grade: input.grade ?? null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return getStudent(id)!;
}

export function updateStudent(
  id: string,
  input: {
    firstName: string;
    lastName: string;
    dateOfBirth?: string;
    grade?: string;
    notes?: string;
  },
): Student {
  db.update(students)
    .set({
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: input.dateOfBirth ?? null,
      grade: input.grade ?? null,
      notes: input.notes ?? null,
      updatedAt: Date.now(),
    })
    .where(eq(students.id, id))
    .run();
  return getStudent(id)!;
}

export function deleteStudent(id: string) {
  db.delete(students).where(eq(students.id, id)).run();
}

// --- templates ------------------------------------------------------------

export type AssessmentTemplate = {
  id: string;
  name: string;
  ownerId: string | null;
  items: TemplateItem[];
  createdAt: number;
  updatedAt: number;
};

function rowToTemplate(row: AssessmentTemplateRow): AssessmentTemplate {
  const parsed = templateItemsSchema.parse(JSON.parse(row.itemsJson));
  validateItems(parsed);
  return {
    id: row.id,
    name: row.name,
    ownerId: row.ownerId,
    items: parsed,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listTemplates(): AssessmentTemplate[] {
  const rows = db
    .select()
    .from(assessmentTemplates)
    .orderBy(desc(assessmentTemplates.updatedAt))
    .all();
  return rows.map(rowToTemplate);
}

export function getTemplate(id: string): AssessmentTemplate | undefined {
  const row = db
    .select()
    .from(assessmentTemplates)
    .where(eq(assessmentTemplates.id, id))
    .get();
  return row ? rowToTemplate(row) : undefined;
}

export function createTemplate(input: {
  id?: string;
  name: string;
  items: TemplateItem[];
  ownerId?: string;
}): AssessmentTemplate {
  validateItems(input.items);
  const now = Date.now();
  const id = input.id ?? crypto.randomUUID();
  db.insert(assessmentTemplates)
    .values({
      id,
      name: input.name,
      ownerId: input.ownerId ?? null,
      itemsJson: JSON.stringify(input.items),
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return getTemplate(id)!;
}

export function updateTemplate(
  id: string,
  input: { name: string; items: TemplateItem[] },
): AssessmentTemplate {
  validateItems(input.items);
  db.update(assessmentTemplates)
    .set({
      name: input.name,
      itemsJson: JSON.stringify(input.items),
      updatedAt: Date.now(),
    })
    .where(eq(assessmentTemplates.id, id))
    .run();
  return getTemplate(id)!;
}

export function deleteTemplate(id: string) {
  db.delete(assessmentTemplates)
    .where(eq(assessmentTemplates.id, id))
    .run();
}

export function duplicateTemplate(id: string): AssessmentTemplate {
  const src = getTemplate(id);
  if (!src) throw new Error("template not found");
  return createTemplate({
    name: `${src.name} (copy)`,
    items: src.items.map((it) => ({ ...it, instanceId: crypto.randomUUID() })),
    ownerId: src.ownerId ?? undefined,
  });
}

// --- goals ----------------------------------------------------------------

export type Goal = GoalRow;
export type GoalPhase = GoalPhaseRow;
export type Observer = ObserverRow;

export function listGoalsForStudent(studentId: string): Goal[] {
  return db
    .select()
    .from(goals)
    .where(eq(goals.studentId, studentId))
    .orderBy(desc(goals.updatedAt))
    .all();
}

export function listAllGoals(): Goal[] {
  return db.select().from(goals).orderBy(desc(goals.updatedAt)).all();
}

export function getGoal(id: string): Goal | undefined {
  return db.select().from(goals).where(eq(goals.id, id)).get();
}

export function createGoal(input: {
  id?: string;
  studentId: string;
  templateId: string;
  name: string;
  nickname?: string | null;
  criterionType: CriterionType;
  criterionTarget: number;
  criterionConsecutive?: number;
  baselineMean?: number | null;
  chartFloor?: number | null;
  chartCeiling?: number | null;
  iepStartDate: string;
  iepEndDate: string;
  status?: GoalStatus;
}): Goal {
  const tpl = getTemplate(input.templateId);
  if (!tpl) throw new Error("template not found");
  const now = Date.now();
  const id = input.id ?? crypto.randomUUID();
  db.insert(goals)
    .values({
      id,
      studentId: input.studentId,
      templateId: input.templateId,
      name: input.name,
      nickname: input.nickname ?? null,
      criterionType: input.criterionType,
      criterionTarget: input.criterionTarget,
      criterionConsecutive: input.criterionConsecutive ?? 3,
      baselineMean: input.baselineMean ?? null,
      chartFloor: input.chartFloor ?? null,
      chartCeiling: input.chartCeiling ?? null,
      iepStartDate: input.iepStartDate,
      iepEndDate: input.iepEndDate,
      status: input.status ?? "active",
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return getGoal(id)!;
}

export function updateGoal(
  id: string,
  input: {
    name: string;
    nickname?: string | null;
    criterionType: CriterionType;
    criterionTarget: number;
    criterionConsecutive: number;
    baselineMean: number | null;
    chartFloor?: number | null;
    chartCeiling?: number | null;
    iepStartDate: string;
    iepEndDate: string;
    status: GoalStatus;
  },
): Goal {
  db.update(goals)
    .set({
      name: input.name,
      nickname: input.nickname ?? null,
      criterionType: input.criterionType,
      criterionTarget: input.criterionTarget,
      criterionConsecutive: input.criterionConsecutive,
      baselineMean: input.baselineMean,
      chartFloor: input.chartFloor ?? null,
      chartCeiling: input.chartCeiling ?? null,
      iepStartDate: input.iepStartDate,
      iepEndDate: input.iepEndDate,
      status: input.status,
      updatedAt: Date.now(),
    })
    .where(eq(goals.id, id))
    .run();
  return getGoal(id)!;
}

export function deleteGoal(id: string) {
  db.delete(goals).where(eq(goals.id, id)).run();
}

export function markGoalStatus(id: string, status: GoalStatus): Goal {
  db.update(goals)
    .set({ status, updatedAt: Date.now() })
    .where(eq(goals.id, id))
    .run();
  return getGoal(id)!;
}

// --- goal phases ----------------------------------------------------------

export function listPhases(goalId: string): GoalPhase[] {
  return db
    .select()
    .from(goalPhases)
    .where(eq(goalPhases.goalId, goalId))
    .orderBy(goalPhases.startedOn)
    .all();
}

export function addPhase(input: {
  id?: string;
  goalId: string;
  name: string;
  startedOn: string;
  notes?: string;
}): GoalPhase {
  const id = input.id ?? crypto.randomUUID();
  db.insert(goalPhases)
    .values({
      id,
      goalId: input.goalId,
      name: input.name,
      startedOn: input.startedOn,
      notes: input.notes ?? null,
      createdAt: Date.now(),
    })
    .run();
  return db.select().from(goalPhases).where(eq(goalPhases.id, id)).get()!;
}

export function deletePhase(id: string) {
  db.delete(goalPhases).where(eq(goalPhases.id, id)).run();
}

// --- observers ------------------------------------------------------------

export function listObservers(): Observer[] {
  return db.select().from(observers).orderBy(observers.name).all();
}

export function createObserver(input: {
  id?: string;
  name: string;
  role?: string;
}): Observer {
  const id = input.id ?? crypto.randomUUID();
  db.insert(observers)
    .values({
      id,
      name: input.name,
      role: input.role ?? null,
      createdAt: Date.now(),
    })
    .run();
  return db.select().from(observers).where(eq(observers.id, id)).get()!;
}

// --- results --------------------------------------------------------------

export type AssessmentResult = {
  id: string;
  goalId: string;
  templateId: string;
  studentId: string;
  values: ResultValues;
  capturedAt: number;
  capturedBy: string | null;
};

function rowToResult(row: AssessmentResultRow): AssessmentResult {
  const values = resultValuesSchema.parse(JSON.parse(row.valuesJson));
  return {
    id: row.id,
    goalId: row.goalId,
    templateId: row.templateId,
    studentId: row.studentId,
    values,
    capturedAt: row.capturedAt,
    capturedBy: row.capturedBy,
  };
}

export function listResults(filter: {
  studentId?: string;
  goalId?: string;
  templateId?: string;
}): AssessmentResult[] {
  const conds = [
    filter.goalId ? eq(assessmentResults.goalId, filter.goalId) : undefined,
    filter.studentId
      ? eq(assessmentResults.studentId, filter.studentId)
      : undefined,
    filter.templateId
      ? eq(assessmentResults.templateId, filter.templateId)
      : undefined,
  ].filter((c): c is NonNullable<typeof c> => c !== undefined);
  const where = conds.length === 0 ? undefined : conds.length === 1 ? conds[0] : and(...conds);
  const q = db.select().from(assessmentResults);
  const rows = (where ? q.where(where) : q)
    .orderBy(desc(assessmentResults.capturedAt))
    .all();
  return rows.map(rowToResult);
}

export function getResult(id: string): AssessmentResult | undefined {
  const row = db
    .select()
    .from(assessmentResults)
    .where(eq(assessmentResults.id, id))
    .get();
  return row ? rowToResult(row) : undefined;
}

export function createResult(input: {
  id?: string;
  goalId: string;
  values: ResultValues;
  capturedAt?: number;
  capturedBy?: string;
}): AssessmentResult {
  // Idempotent on caller-supplied id: a replayed save (phone retry
  // after a lost ack) returns the original row instead of inserting a
  // duplicate data point.
  if (input.id) {
    const existing = getResult(input.id);
    if (existing) return existing;
  }
  const goal = getGoal(input.goalId);
  if (!goal) throw new Error("goal not found");
  const tpl = getTemplate(goal.templateId);
  if (!tpl) throw new Error("template not found");
  validateValues(input.values, tpl.items);
  const id = input.id ?? crypto.randomUUID();
  const capturedAt = input.capturedAt ?? Date.now();
  db.insert(assessmentResults)
    .values({
      id,
      goalId: goal.id,
      templateId: goal.templateId,
      studentId: goal.studentId,
      valuesJson: JSON.stringify(input.values),
      capturedAt,
      capturedBy: input.capturedBy ?? null,
    })
    .run();
  return getResult(id)!;
}

// --- report templates ----------------------------------------------------

const marginsSchema: z.ZodType<Margins> = z.object({
  top: z.number(),
  right: z.number(),
  bottom: z.number(),
  left: z.number(),
});

function rowToReportTemplate(row: ReportTemplateRow): ReportTemplate {
  const margins = marginsSchema.parse(JSON.parse(row.marginsJson));
  const cells = z.array(reportCellSchema).parse(JSON.parse(row.cellsJson));
  return {
    id: row.id,
    name: row.name,
    pageSize: row.pageSize as PageSize,
    marginsInches: margins,
    sections: cells,
  };
}

export function listReportTemplates(): ReportTemplate[] {
  const rows = db
    .select()
    .from(reportTemplates)
    .orderBy(desc(reportTemplates.updatedAt))
    .all();
  return rows.map(rowToReportTemplate);
}

export function getReportTemplateRow(id: string): ReportTemplate | undefined {
  const row = db
    .select()
    .from(reportTemplates)
    .where(eq(reportTemplates.id, id))
    .get();
  return row ? rowToReportTemplate(row) : undefined;
}

export function upsertReportTemplate(input: ReportTemplate): ReportTemplate {
  const now = Date.now();
  const existing = db
    .select()
    .from(reportTemplates)
    .where(eq(reportTemplates.id, input.id))
    .get();
  if (existing) {
    db.update(reportTemplates)
      .set({
        name: input.name,
        pageSize: input.pageSize,
        marginsJson: JSON.stringify(input.marginsInches),
        cellsJson: JSON.stringify(input.sections),
        updatedAt: now,
      })
      .where(eq(reportTemplates.id, input.id))
      .run();
  } else {
    db.insert(reportTemplates)
      .values({
        id: input.id,
        name: input.name,
        ownerId: null,
        pageSize: input.pageSize,
        marginsJson: JSON.stringify(input.marginsInches),
        cellsJson: JSON.stringify(input.sections),
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
  return getReportTemplateRow(input.id)!;
}

export function deleteReportTemplate(id: string) {
  db.delete(reportTemplates).where(eq(reportTemplates.id, id)).run();
}

export function duplicateReportTemplate(id: string): ReportTemplate {
  const src = getReportTemplateRow(id);
  if (!src) throw new Error("report template not found");
  const copy: ReportTemplate = {
    ...src,
    id: crypto.randomUUID(),
    name: `${src.name} (copy)`,
    sections: src.sections.map((c) => ({ ...c, id: crypto.randomUUID() })) as ReportCell[],
  };
  return upsertReportTemplate(copy);
}
