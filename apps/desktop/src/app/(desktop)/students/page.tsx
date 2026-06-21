import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { DataTable, type Column } from "@/components/data-table";
import { Pager } from "@/components/pager";
import { listStudents } from "@/lib/db/queries";
import type { Student } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const { rows, total, pageSize } = listStudents(page);

  const columns: Column<Student>[] = [
    {
      key: "name",
      header: "Name",
      cell: (s) => (
        <span className="font-medium">
          {s.lastName}, {s.firstName}
        </span>
      ),
    },
    {
      key: "grade",
      header: "Grade",
      width: "120px",
      cell: (s) =>
        s.grade ? (
          <span className="font-mono tabular-nums">{s.grade}</span>
        ) : (
          <span style={{ color: "var(--shell-muted)" }}>—</span>
        ),
    },
    {
      key: "dob",
      header: "Date of birth",
      width: "180px",
      cell: (s) =>
        s.dateOfBirth ? (
          <span className="font-mono tabular-nums">{s.dateOfBirth}</span>
        ) : (
          <span style={{ color: "var(--shell-muted)" }}>—</span>
        ),
    },
    {
      key: "added",
      header: "Added",
      width: "160px",
      cell: (s) => (
        <span
          className="font-mono tabular-nums text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          {new Date(s.createdAt).toISOString().slice(0, 10)}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Records"
        title="Students"
        description="Everyone on this device's roster. Click a row to see assessments."
        actions={
          <Link
            href="/students/new"
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} />
            New student
          </Link>
        }
      />
      <div className="mx-auto max-w-6xl px-5 py-5 md:px-8 md:py-6">
        <DataTable
          columns={columns}
          rows={rows}
          rowHref={(s) => `/students/${s.id}`}
          empty="No students yet. Click 'New student' to add the first record."
        />
        <Pager
          basePath="/students"
          page={page}
          total={total}
          pageSize={pageSize}
        />
      </div>
    </div>
  );
}
