import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type { AdminFamilyRow } from "@/db/queries/admin-tables/families";

const columns: AdminColumn<AdminFamilyRow>[] = [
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
    key: "phone",
    header: "Phone",
    render: (r) => r.phone ?? <span className="text-zinc-400">—</span>,
  },
  {
    key: "preferred_language",
    header: "Language",
    render: (r) => r.preferredLanguage,
  },
  {
    key: "student_count",
    header: "Students",
    align: "right",
    render: (r) => <span className="tabular-nums">{r.studentCount}</span>,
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

export function AdminFamiliesListView({
  rows,
  total,
  pageSize,
  state,
}: {
  rows: AdminFamilyRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Families"
        subtitle={`${total.toLocaleString()} legal part${total === 1 ? "y" : "ies"} on file (parents, guardians, surrogates, aged-in adult students).`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Families" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={columns}
          rows={rows}
          total={total}
          pageSize={pageSize}
          state={state}
          baseHref="/ops/families"
          rowHref={(r) => `/ops/families/${r.personId}`}
          searchPlaceholder="Search by name or email…"
        />
      </AdminPageBody>
    </div>
  );
}
