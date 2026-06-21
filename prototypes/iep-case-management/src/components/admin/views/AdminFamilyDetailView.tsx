import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard, AdminSectionTitle } from "../AdminPageBody";
import { AdminDetailGrid } from "../AdminDetailGrid";
import type { AdminFamilyDetail } from "@/db/queries/admin-tables/families";

export function AdminFamilyDetailView({ family }: { family: AdminFamilyDetail }) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={family.displayName}
        subtitle={family.email ?? family.legalName ?? undefined}
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "Families", href: "/ops/families" },
          { label: family.displayName },
        ]}
      />
      <AdminPageBody>
        <AdminDetailGrid
          rows={[
            { label: "Display name", value: family.displayName },
            { label: "Legal name", value: family.legalName ?? "—" },
            { label: "Email", value: family.email ?? "—" },
            { label: "Phone", value: family.phone ?? "—" },
            { label: "Preferred language", value: family.preferredLanguage },
            { label: "Status", value: family.status },
            { label: "Linked students", value: family.students.length.toString() },
            { label: "Created", value: new Date(family.createdAt).toLocaleString() },
          ]}
        />
        <section>
          <AdminSectionTitle>Legal-party relationships</AdminSectionTitle>
          {family.students.length === 0 ? (
            <AdminInfoCard>No active legal-party edges on file.</AdminInfoCard>
          ) : (
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
                  <tr>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Student</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Grade</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Party type</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Start</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">End</th>
                  </tr>
                </thead>
                <tbody>
                  {family.students.map((s) => (
                    <tr key={s.studentId} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="px-3 py-2">
                        <Link
                          href={`/ops/students/${s.studentId}`}
                          className="font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {s.preferredName ?? s.legalName}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{s.gradeLevel ?? "—"}</td>
                      <td className="px-3 py-2 text-[11px] uppercase tracking-wider text-zinc-500">
                        {s.partyType ?? "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {s.edgeStart ? new Date(s.edgeStart).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-zinc-500">
                        {s.edgeEnd ? new Date(s.edgeEnd).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </AdminPageBody>
    </div>
  );
}
