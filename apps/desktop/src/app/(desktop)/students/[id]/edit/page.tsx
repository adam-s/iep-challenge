import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StudentForm } from "@/components/forms/student-form";
import { getStudent } from "@/lib/db/queries";
import { updateStudentAction } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function EditStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const student = getStudent(id);
  if (!student) notFound();
  const action = updateStudentAction.bind(null, id);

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
        title="Edit student"
      />
      <div className="mx-auto max-w-2xl px-5 py-6 md:px-8">
        <div
          className="rounded-lg border bg-white p-5 md:p-6"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <StudentForm
            student={student}
            action={action}
            submitLabel="Save changes"
          />
        </div>
      </div>
    </div>
  );
}
