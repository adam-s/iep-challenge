import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type { AdminSchoolRow } from "@/db/queries/admin-tables/schools";

const columns: AdminColumn<AdminSchoolRow>[] = [
  {
    key: "name",
    header: "Name",
    sortable: true,
    render: (r) => (
      <span className="font-medium text-zinc-900 dark:text-zinc-100">{r.name}</span>
    ),
  },
  {
    key: "parent",
    header: "Parent",
    render: (r) => r.parentName ?? <span className="text-zinc-400">district</span>,
  },
  {
    key: "school_year",
    header: "Year",
    sortable: true,
    render: (r) => r.schoolYear ?? <span className="text-zinc-400">—</span>,
  },
  {
    key: "student_count",
    header: "Students",
    align: "right",
    render: (r) => <span className="tabular-nums">{r.studentCount.toLocaleString()}</span>,
  },
  {
    key: "active",
    header: "Active",
    render: (r) => (
      <span
        className={
          r.active === "true"
            ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-800"
            : "rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium uppercase text-zinc-700"
        }
      >
        {r.active === "true" ? "active" : "inactive"}
      </span>
    ),
  },
];

export function AdminSchoolsListView({
  rows,
  total,
  pageSize,
  state,
}: {
  rows: AdminSchoolRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Schools"
        subtitle={`${total.toLocaleString()} school${total === 1 ? "" : "s"} in the tenant.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Schools" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={columns}
          rows={rows}
          total={total}
          pageSize={pageSize}
          state={state}
          baseHref="/ops/schools"
          rowHref={(r) => `/ops/schools/${r.id}`}
          searchPlaceholder="Search by name…"
        />
      </AdminPageBody>
    </div>
  );
}
