import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard, AdminSectionTitle } from "../AdminPageBody";

export function AdminRightsInspectorView({
  recentStudents,
  recentStaff,
}: {
  recentStudents: Array<{ id: string; legalName: string; preferredName: string | null }>;
  recentStaff: Array<{ id: string; displayName: string }>;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Rights inspector"
        subtitle="Pick a subject — the rights graph for that person or student opens on the detail page's Rights tab. Use this when you need to answer ‘who can see X and why’."
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Rights inspector" }]}
      />
      <AdminPageBody>
        <AdminInfoCard title="How this works">
          Every subject in the rights graph (student, person) has a Rights tab on its
          detail page. That tab renders a force-laid subgraph centered on the subject,
          showing every edge in their orbit — case-management, legal-party-for,
          must-be-informed-of, has-active-iep, etc. Each predicate carries a statute
          anchor (34 CFR §300.x or 19 TAC §89.x) so the graph is traceable, not
          abstract.
        </AdminInfoCard>

        <section>
          <AdminSectionTitle>Recent students</AdminSectionTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentStudents.map((s) => (
              <Link
                key={s.id}
                href={`/ops/students/${s.id}?tab=rights`}
                className="rounded-md border border-zinc-200 bg-white p-3 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-indigo-950/20"
              >
                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                  {s.preferredName ?? s.legalName}
                </div>
                <div className="text-[11px] text-zinc-500">Rights graph →</div>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <AdminSectionTitle>Recent staff</AdminSectionTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentStaff.map((s) => (
              <Link
                key={s.id}
                href={`/ops/staff/${s.id}?tab=rights`}
                className="rounded-md border border-zinc-200 bg-white p-3 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-indigo-950/20"
              >
                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                  {s.displayName}
                </div>
                <div className="text-[11px] text-zinc-500">Rights graph →</div>
              </Link>
            ))}
          </div>
        </section>
      </AdminPageBody>
    </div>
  );
}
