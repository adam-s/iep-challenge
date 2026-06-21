import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StudentForm } from "@/components/forms/student-form";
import { createStudentAction } from "@/lib/actions";

export default function NewStudentPage() {
  return (
    <div>
      <PageHeader
        eyebrow={
          <Link
            href="/students"
            className="inline-flex items-center gap-1 normal-case tracking-normal"
            style={{ color: "var(--shell-muted)" }}
          >
            <ArrowLeft size={11} /> Students
          </Link>
        }
        title="New student"
        description="Create a new record. None of this leaves this device."
      />
      <div className="mx-auto max-w-2xl px-5 py-6 md:px-8">
        <div
          className="rounded-lg border bg-white p-5 md:p-6"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <StudentForm action={createStudentAction} submitLabel="Create student" />
        </div>
      </div>
    </div>
  );
}
