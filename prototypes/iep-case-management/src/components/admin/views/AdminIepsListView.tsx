import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type { AdminIepRow } from "@/db/queries/admin-tables/ieps";

const STATE_TONE: Record<string, string> = {
  draft: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
  approved: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
  signed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
  superseded: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

const columns: AdminColumn<AdminIepRow>[] = [
  {
    key: "student",
    header: "Student",
    render: (r) => (
      <span className="font-medium text-zinc-900 dark:text-zinc-100">
        {r.studentName}
      </span>
    ),
  },
  {
    key: "version",
    header: "Version",
    sortable: true,
    render: (r) => (
      <span className="font-mono text-xs">v{r.versionNumber}</span>
    ),
  },
  {
    key: "approval_state",
    header: "State",
    sortable: true,
    render: (r) => (
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${STATE_TONE[r.approvalState] ?? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}
      >
        {r.approvalState}
      </span>
    ),
  },
  {
    key: "effective_at",
    header: "Effective",
    sortable: true,
    render: (r) => (
      <span className="tabular-nums">
        {new Date(r.effectiveAt).toLocaleDateString()}
      </span>
    ),
  },
  {
    key: "annual_review",
    header: "Annual review",
    render: (r) =>
      r.annualReviewDueAt ? (
        <span className="tabular-nums">
          {new Date(r.annualReviewDueAt).toLocaleDateString()}
        </span>
      ) : (
        <span className="text-zinc-400">—</span>
      ),
  },
  {
    key: "superseded",
    header: "Superseded",
    render: (r) =>
      r.supersededAt ? (
        <span className="tabular-nums text-zinc-500">
          {new Date(r.supersededAt).toLocaleDateString()}
        </span>
      ) : (
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          current
        </span>
      ),
  },
];

export function AdminIepsListView({
  rows,
  total,
  pageSize,
  state,
}: {
  rows: AdminIepRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="IEPs in flight"
        subtitle={`${total.toLocaleString()} IEP version${total === 1 ? "" : "s"} across all students. Sort by effective date (default) or approval state.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "IEPs" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={columns}
          rows={rows}
          total={total}
          pageSize={pageSize}
          state={state}
          baseHref="/ops/ieps"
          rowHref={(r) => `/ops/ieps/${r.versionId}`}
          searchable={false}
        />
      </AdminPageBody>
    </div>
  );
}
