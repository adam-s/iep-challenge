import { notFound } from "next/navigation";
import { getGoal, getStudent, getTemplate } from "@/lib/db/queries";
import { RunClient } from "./run-client";

export const dynamic = "force-dynamic";

export default async function RunPage({
  params,
}: {
  params: Promise<{ goalId: string }>;
}) {
  const { goalId } = await params;
  const goal = getGoal(goalId);
  if (!goal) notFound();
  const student = getStudent(goal.studentId);
  const template = getTemplate(goal.templateId);
  if (!student || !template) notFound();

  return (
    <RunClient
      goal={{
        id: goal.id,
        name: goal.name,
        criterionType: goal.criterionType,
        criterionTarget: goal.criterionTarget,
      }}
      student={{
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
      }}
      template={{
        id: template.id,
        name: template.name,
        items: template.items,
      }}
    />
  );
}
