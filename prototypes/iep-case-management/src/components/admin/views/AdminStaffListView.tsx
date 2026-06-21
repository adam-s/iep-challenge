import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type { AdminStaffRow } from "@/db/queries/admin-tables/staff";

const columns: AdminColumn<AdminStaffRow>[] = [
  {
    key: "display_name",
    header: "Name",
    sortable: true,
    render: (r) => (
      <div className="flex flex-col">
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          {r.displayName}
        </span>
        {r.email ? <span className="text-[11px] text-zinc-500">{r.email}</span> : null}
      </div>
    ),
  },
  {
    key: "roles",
    header: "Roles",
    render: (r) =>
      r.roles.length === 0 ? (
        <span className="text-zinc-400">—</span>
      ) : (
        <div className="flex flex-wrap gap-1">
          {r.roles.slice(0, 3).map((role, i) => (
            <span
              key={`${role.roleType}-${i}`}
              className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
            >
              {role.roleType.replace(/_/g, " ")}
            </span>
          ))}
          {r.roles.length > 3 ? (
            <span className="text-[11px] text-zinc-500">+{r.roles.length - 3}</span>
          ) : null}
        </div>
      ),
  },
  {
    key: "caseload",
    header: "Caseload",
    align: "right",
    render: (r) => (
      <span className="tabular-nums">{r.caseloadCount.toLocaleString()}</span>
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
  {
    key: "phone",
    header: "Phone",
    render: (r) => r.phone ?? <span className="text-zinc-400">—</span>,
  },
];

export function AdminStaffListView({
  rows,
  total,
  pageSize,
  state,
}: {
  rows: AdminStaffRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Staff"
        subtitle={`${total.toLocaleString()} ${total === 1 ? "person" : "people"} with at least one role assignment.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Staff" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={columns}
          rows={rows}
          total={total}
          pageSize={pageSize}
          state={state}
          baseHref="/ops/staff"
          rowHref={(r) => `/ops/staff/${r.personId}`}
          searchPlaceholder="Search by name or email…"
        />
      </AdminPageBody>
    </div>
  );
}
