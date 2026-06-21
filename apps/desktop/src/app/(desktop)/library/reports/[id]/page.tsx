import { notFound } from "next/navigation";
import { getReportTemplateRow, listAllStudents, listAllGoals } from "@/lib/db/queries";
import { ReportBuilderClient } from "./report-builder-client";

export const dynamic = "force-dynamic";

export default async function ReportBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const template = getReportTemplateRow(id);
  if (!template) notFound();

  const students = listAllStudents();
  const goals = listAllGoals();

  return (
    <ReportBuilderClient template={template} students={students} goals={goals} />
  );
}
