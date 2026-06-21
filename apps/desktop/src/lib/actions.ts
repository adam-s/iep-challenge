"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ResultValues, TemplateItem } from "@iep/widgets";
import {
  addPhase,
  createGoal,
  createResult,
  createStudent,
  createTemplate,
  deleteGoal,
  deletePhase,
  deleteReportTemplate,
  deleteStudent,
  deleteTemplate,
  duplicateReportTemplate,
  duplicateTemplate,
  getReportTemplateRow,
  markGoalStatus,
  updateGoal,
  updateStudent,
  updateTemplate,
  upsertReportTemplate,
  type CriterionType,
  type GoalStatus,
} from "@/lib/db/queries";
import { reportTemplateSchema, type ReportTemplate } from "@/lib/reports/types";
import { field, requiredField } from "@/lib/forms";

// --- students -------------------------------------------------------------

export async function createStudentAction(formData: FormData) {
  const student = createStudent({
    firstName: requiredField(formData, "firstName"),
    lastName: requiredField(formData, "lastName"),
    dateOfBirth: field(formData, "dateOfBirth"),
    grade: field(formData, "grade"),
    notes: field(formData, "notes"),
  });
  revalidatePath("/students");
  redirect(`/students/${student.id}`);
}

export async function updateStudentAction(id: string, formData: FormData) {
  updateStudent(id, {
    firstName: requiredField(formData, "firstName"),
    lastName: requiredField(formData, "lastName"),
    dateOfBirth: field(formData, "dateOfBirth"),
    grade: field(formData, "grade"),
    notes: field(formData, "notes"),
  });
  revalidatePath("/students");
  revalidatePath(`/students/${id}`);
  redirect(`/students/${id}`);
}

export async function deleteStudentAction(id: string) {
  deleteStudent(id);
  revalidatePath("/students");
  redirect("/students");
}

// --- templates ------------------------------------------------------------

export async function createTemplateAction() {
  const t = createTemplate({ name: "Untitled template", items: [] });
  revalidatePath("/library");
  redirect(`/builder/${t.id}`);
}

export async function saveTemplateAction(
  id: string,
  input: { name: string; items: TemplateItem[] },
) {
  updateTemplate(id, input);
  revalidatePath("/library");
  revalidatePath(`/builder/${id}`);
}

export async function deleteTemplateAction(id: string) {
  deleteTemplate(id);
  revalidatePath("/library");
}

export async function duplicateTemplateAction(id: string) {
  const t = duplicateTemplate(id);
  revalidatePath("/library");
  redirect(`/builder/${t.id}`);
}

// --- goals ----------------------------------------------------------------

const CRITERION_TYPES: CriterionType[] = [
  "percent",
  "count",
  "minutes",
  "rate",
  "steps_independent",
];
const GOAL_STATUSES: GoalStatus[] = ["active", "met", "discontinued"];

function parseCriterionType(v: string): CriterionType {
  if (!CRITERION_TYPES.includes(v as CriterionType)) {
    throw new Error(`invalid criterionType: ${v}`);
  }
  return v as CriterionType;
}

function parseStatus(v: string): GoalStatus {
  if (!GOAL_STATUSES.includes(v as GoalStatus)) {
    throw new Error(`invalid status: ${v}`);
  }
  return v as GoalStatus;
}

export type GoalFormState = { error: string | null };

/**
 * Parse + validate the goal form into createGoal input. Throws
 * teacher-readable messages — createGoalFormAction returns them as
 * form state instead of letting them become a 500 page.
 */
function parseGoalForm(formData: FormData) {
  const templateId = field(formData, "templateId");
  if (!templateId) throw new Error("Pick a template for this goal.");
  const name = field(formData, "name");
  if (!name) throw new Error("Goal name is required.");
  const criterionType = parseCriterionType(
    requiredField(formData, "criterionType"),
  );

  let criterionTarget = Number(requiredField(formData, "criterionTarget"));
  if (!Number.isFinite(criterionTarget)) {
    throw new Error("Target value must be a number.");
  }
  if (criterionType === "percent") {
    // Teachers enter 80 for 80%; the data model stores 0–1.
    if (criterionTarget > 1) criterionTarget = criterionTarget / 100;
    if (criterionTarget <= 0 || criterionTarget > 1) {
      throw new Error("Percent target must be between 1 and 100.");
    }
  } else if (criterionTarget <= 0) {
    throw new Error("Target value must be greater than zero.");
  }

  const criterionConsecutive = Number(
    field(formData, "criterionConsecutive") ?? "3",
  );
  if (!Number.isInteger(criterionConsecutive) || criterionConsecutive < 1) {
    throw new Error("Consecutive sessions must be a whole number, 1 or more.");
  }

  const baselineRaw = field(formData, "baselineMean");
  let baselineMean = baselineRaw ? Number(baselineRaw) : null;
  if (baselineMean !== null) {
    if (!Number.isFinite(baselineMean)) {
      throw new Error("Baseline must be a number.");
    }
    if (criterionType === "percent" && baselineMean > 1) {
      baselineMean = baselineMean / 100;
    }
  }

  const iepStartDate = requiredField(formData, "iepStartDate");
  const iepEndDate = requiredField(formData, "iepEndDate");
  if (iepEndDate <= iepStartDate) {
    throw new Error("IEP end date must be after the start date.");
  }

  return {
    templateId,
    name,
    criterionType,
    criterionTarget,
    criterionConsecutive,
    baselineMean,
    iepStartDate,
    iepEndDate,
  };
}

export async function createGoalFormAction(
  studentId: string,
  _prev: GoalFormState,
  formData: FormData,
): Promise<GoalFormState> {
  let goalId: string;
  try {
    const goal = createGoal({ studentId, ...parseGoalForm(formData) });
    goalId = goal.id;
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  revalidatePath(`/students/${studentId}`);
  redirect(`/students/${studentId}/goals/${goalId}`);
}

export async function updateGoalAction(id: string, formData: FormData) {
  const baselineRaw = field(formData, "baselineMean");
  const updated = updateGoal(id, {
    name: requiredField(formData, "name"),
    criterionType: parseCriterionType(requiredField(formData, "criterionType")),
    criterionTarget: Number(requiredField(formData, "criterionTarget")),
    criterionConsecutive: Number(
      field(formData, "criterionConsecutive") ?? "3",
    ),
    baselineMean: baselineRaw ? Number(baselineRaw) : null,
    iepStartDate: requiredField(formData, "iepStartDate"),
    iepEndDate: requiredField(formData, "iepEndDate"),
    status: parseStatus(requiredField(formData, "status")),
  });
  revalidatePath(`/students/${updated.studentId}`);
  revalidatePath(`/students/${updated.studentId}/goals/${id}`);
}

export async function markGoalStatusAction(id: string, status: GoalStatus) {
  const updated = markGoalStatus(id, status);
  revalidatePath(`/students/${updated.studentId}`);
  revalidatePath(`/students/${updated.studentId}/goals/${id}`);
}

export async function deleteGoalAction(studentId: string, id: string) {
  deleteGoal(id);
  revalidatePath(`/students/${studentId}`);
  redirect(`/students/${studentId}`);
}

export async function addPhaseAction(
  studentId: string,
  goalId: string,
  formData: FormData,
) {
  addPhase({
    goalId,
    name: requiredField(formData, "name"),
    startedOn: requiredField(formData, "startedOn"),
    notes: field(formData, "notes"),
  });
  revalidatePath(`/students/${studentId}/goals/${goalId}`);
}

export async function deletePhaseAction(
  studentId: string,
  goalId: string,
  id: string,
) {
  deletePhase(id);
  revalidatePath(`/students/${studentId}/goals/${goalId}`);
}

// --- results --------------------------------------------------------------

export async function submitResultAction(input: {
  goalId: string;
  values: ResultValues;
}) {
  const r = createResult(input);
  revalidatePath(`/students/${r.studentId}`);
  revalidatePath(`/students/${r.studentId}/goals/${r.goalId}`);
  return { id: r.id, studentId: r.studentId };
}

// --- report templates ----------------------------------------------------

export async function createReportTemplateAction() {
  const id = crypto.randomUUID();
  upsertReportTemplate({
    id,
    name: "Untitled report",
    pageSize: "Letter",
    marginsInches: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
    sections: [],
  });
  revalidatePath("/library");
  redirect(`/library/reports/${id}`);
}

export async function saveReportTemplateAction(tpl: ReportTemplate) {
  const parsed = reportTemplateSchema.parse(tpl);
  const existing = getReportTemplateRow(parsed.id);
  if (!existing) throw new Error("report template not found");
  upsertReportTemplate(parsed);
  revalidatePath("/library");
  revalidatePath(`/library/reports/${parsed.id}`);
}

export async function duplicateReportTemplateAction(id: string) {
  const copy = duplicateReportTemplate(id);
  revalidatePath("/library");
  redirect(`/library/reports/${copy.id}`);
}

export async function deleteReportTemplateAction(id: string) {
  deleteReportTemplate(id);
  revalidatePath("/library");
}
