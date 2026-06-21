import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { getStudent, listTemplates } from "@/lib/db/queries";
import { GoalForm, type TemplateOption } from "./goal-form";

export const dynamic = "force-dynamic";

export default async function NewGoalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ templateId?: string }>;
}) {
  const { id } = await params;
  const { templateId: presetTemplate } = await searchParams;
  const student = getStudent(id);
  if (!student) notFound();
  const templates: TemplateOption[] = listTemplates().map((t) => ({
    id: t.id,
    name: t.name,
    kinds: t.items.map((i) => i.kind),
  }));

  const today = new Date().toISOString().slice(0, 10);
  const oneYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  return (
    <div>
      <PageHeader
        eyebrow={
          <Link
            href={`/students/${id}`}
            className="inline-flex items-center gap-1 normal-case tracking-normal"
            style={{ color: "var(--shell-muted)" }}
          >
            <ArrowLeft size={11} /> {student.firstName} {student.lastName}
          </Link>
        }
        title="New goal"
        description="A goal anchors data collection to a measurable target with an IEP end date. Pick the template (the form) you want to capture against."
      />
      <div className="mx-auto max-w-2xl px-5 py-5 md:px-8 md:py-6">
        <GoalForm
          studentId={id}
          templates={templates}
          presetTemplate={presetTemplate}
          today={today}
          oneYear={oneYear}
        />
      </div>
    </div>
  );
}
