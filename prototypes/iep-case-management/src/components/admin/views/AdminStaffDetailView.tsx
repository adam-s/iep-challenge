import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard } from "../AdminPageBody";
import { AdminTabs, type AdminTabDef } from "../AdminTabs";
import { AdminDetailGrid } from "../AdminDetailGrid";
import type { AdminStaffDetail } from "@/db/queries/admin-tables/staff";

export type StaffTabKey = "overview" | "roles" | "caseload" | "rights" | "audit";

const TAB_LABELS: Record<StaffTabKey, string> = {
  overview: "Overview",
  roles: "Role assignments",
  caseload: "Caseload",
  rights: "Rights",
  audit: "Audit",
};

export function AdminStaffDetailView({
  staff,
  activeTab,
  rightsSlot,
  auditSlot,
}: {
  staff: AdminStaffDetail;
  activeTab: StaffTabKey;
  rightsSlot?: React.ReactNode;
  auditSlot?: React.ReactNode;
}) {
  const baseHref = `/ops/staff/${staff.personId}`;
  const tabs: AdminTabDef[] = (Object.keys(TAB_LABELS) as StaffTabKey[]).map((k) => ({
    href: k === "overview" ? baseHref : `${baseHref}?tab=${k}`,
    label: TAB_LABELS[k],
    count:
      k === "roles"
        ? staff.roles.length
        : k === "caseload"
          ? staff.caseload.length
          : undefined,
  }));
  const activeHref = activeTab === "overview" ? baseHref : `${baseHref}?tab=${activeTab}`;

  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={staff.displayName}
        subtitle={staff.email ?? staff.legalName ?? undefined}
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "Staff", href: "/ops/staff" },
          { label: staff.displayName },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {staff.roles.slice(0, 4).map((r, i) => (
              <span
                key={`${r.roleType}-${i}`}
                className="rounded-full bg-violet-50 px-2 py-0.5 uppercase tracking-wider text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
              >
                {r.roleType.replace(/_/g, " ")}
              </span>
            ))}
            <span className="text-zinc-500">
              {staff.caseload.length} student{staff.caseload.length === 1 ? "" : "s"}
            </span>
          </div>
        }
      />
      <AdminTabs tabs={tabs} activeHref={activeHref} />
      <AdminPageBody>
        {activeTab === "overview" ? <OverviewTab staff={staff} /> : null}
        {activeTab === "roles" ? <RolesTab staff={staff} /> : null}
        {activeTab === "caseload" ? <CaseloadTab staff={staff} /> : null}
        {activeTab === "rights" ? <>{rightsSlot}</> : null}
        {activeTab === "audit" ? <>{auditSlot}</> : null}
      </AdminPageBody>
    </div>
  );
}

function OverviewTab({ staff }: { staff: AdminStaffDetail }) {
  return (
    <AdminDetailGrid
      rows={[
        { label: "Display name", value: staff.displayName },
        { label: "Legal name", value: staff.legalName ?? "—" },
        { label: "Email", value: staff.email ?? "—" },
        { label: "Phone", value: staff.phone ?? "—" },
        { label: "Status", value: staff.status },
        { label: "Preferred language", value: staff.preferredLanguage },
        { label: "Active roles", value: staff.roles.filter((r) => !r.endAt).length.toString() },
        { label: "Caseload", value: staff.caseload.length.toString() },
        { label: "Created", value: new Date(staff.createdAt).toLocaleString() },
        { label: "Last updated", value: new Date(staff.updatedAt).toLocaleString() },
      ]}
    />
  );
}

function RolesTab({ staff }: { staff: AdminStaffDetail }) {
  if (staff.roles.length === 0) {
    return (
      <AdminInfoCard title="No role assignments">
        This person has no role assignments — they may have been deprovisioned.
      </AdminInfoCard>
    );
  }
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Role</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Scope</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Primary</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Source</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Start</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">End</th>
          </tr>
        </thead>
        <tbody>
          {staff.roles.map((r) => (
            <tr key={r.id} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2 font-medium">{r.roleType.replace(/_/g, " ")}</td>
              <td className="px-3 py-2 text-zinc-500">
                {r.scopeKind}
                {r.scopeId ? ` · ${r.scopeId.slice(0, 8)}…` : ""}
              </td>
              <td className="px-3 py-2">
                {r.isPrimary ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-800">
                    primary
                  </span>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
              </td>
              <td className="px-3 py-2 text-[11px] uppercase tracking-wider text-zinc-500">
                {r.sourceBasis}
              </td>
              <td className="px-3 py-2 tabular-nums">{new Date(r.startAt).toLocaleDateString()}</td>
              <td className="px-3 py-2 tabular-nums text-zinc-500">
                {r.endAt ? new Date(r.endAt).toLocaleDateString() : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CaseloadTab({ staff }: { staff: AdminStaffDetail }) {
  if (staff.caseload.length === 0) {
    return (
      <AdminInfoCard title="No active caseload">
        No <code className="font-mono text-xs">CASE_MANAGES</code> edges land on this
        person right now. Add one through the Staff edit flow or directly via the rights
        graph editor.
      </AdminInfoCard>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {staff.caseload.map((s) => (
        <Link
          key={s.studentId}
          href={`/ops/students/${s.studentId}`}
          className="rounded-md border border-zinc-200 bg-white p-3 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-indigo-950/20"
        >
          <div className="font-medium text-zinc-900 dark:text-zinc-100">
            {s.preferredName ?? s.legalName}
          </div>
          {s.preferredName && s.preferredName !== s.legalName ? (
            <div className="text-[11px] text-zinc-500">{s.legalName}</div>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
