import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type { AdminStudentRow } from "@/db/queries/admin-tables/students";

const columns: AdminColumn<AdminStudentRow>[] = [
  {
    key: "legal_name",
    header: "Name",
    sortable: true,
    render: (r) => (
      <div className="flex flex-col">
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          {r.preferredName ?? r.legalName}
        </span>
        {r.preferredName && r.preferredName !== r.legalName ? (
          <span className="text-[11px] text-zinc-500">{r.legalName}</span>
        ) : null}
      </div>
    ),
  },
  {
    key: "school",
    header: "School",
    sortable: true,
    render: (r) =>
      r.schoolName ?? <span className="text-zinc-400">—</span>,
  },
  {
    key: "grade_level",
    header: "Grade",
    sortable: true,
    render: (r) => r.gradeLevel ?? <span className="text-zinc-400">—</span>,
  },
  {
    key: "case_manager",
    header: "Case manager",
    render: (r) =>
      r.caseManagerName ?? <span className="text-zinc-400">— none assigned</span>,
  },
  {
    key: "eligibility_type",
    header: "Eligibility",
    sortable: true,
    render: (r) => (
      <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
        {r.eligibilityType}
      </span>
    ),
  },
  {
    key: "iep_status",
    header: "IEP",
    render: (r) =>
      r.iepStatus ? (
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          {r.iepStatus}
        </span>
      ) : (
        <span className="text-zinc-400">—</span>
      ),
  },
  {
    key: "next_review",
    header: "Next review",
    render: (r) =>
      r.nextReviewAt ? (
        <span className="tabular-nums">
          {new Date(r.nextReviewAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ) : (
        <span className="text-zinc-400">—</span>
      ),
  },
  {
    key: "status",
    header: "Status",
    sortable: true,
    render: (r) => (
      <span className="text-[11px] uppercase tracking-wider text-zinc-500">
        {r.status}
      </span>
    ),
  },
];

export function AdminStudentsListView({
  rows,
  total,
  pageSize,
  state,
}: {
  rows: AdminStudentRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Students"
        subtitle={`${total.toLocaleString()} student${total === 1 ? "" : "s"} in district. Click any row to inspect, edit, or audit.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Students" }]}
        actions={
          <Link
            href="/ops/students/new"
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            <PlusIcon className="size-3.5" aria-hidden />
            New student
          </Link>
        }
      />
      <AdminPageBody>
        <AdminDataTable
          columns={columns}
          rows={rows}
          total={total}
          pageSize={pageSize}
          state={state}
          baseHref="/ops/students"
          rowHref={(r) => `/ops/students/${r.id}`}
          searchPlaceholder="Search by name or grade…"
          emptyHint="No students match — try clearing the search."
        />
      </AdminPageBody>
    </div>
  );
}
