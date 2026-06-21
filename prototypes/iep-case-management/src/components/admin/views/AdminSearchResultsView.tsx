import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard, AdminSectionTitle } from "../AdminPageBody";
import type { GlobalHit } from "@/db/queries/admin-tables/global-search";

const KIND_LABEL: Record<GlobalHit["kind"], string> = {
  student: "Students",
  staff: "Staff",
  family: "Families",
  school: "Schools",
};

const KIND_TONE: Record<GlobalHit["kind"], string> = {
  student: "bg-indigo-100 text-indigo-900",
  staff: "bg-violet-100 text-violet-900",
  family: "bg-amber-100 text-amber-900",
  school: "bg-sky-100 text-sky-900",
};

export function AdminSearchResultsView({
  q,
  hits,
}: {
  q: string;
  hits: GlobalHit[];
}) {
  const buckets: Record<GlobalHit["kind"], GlobalHit[]> = {
    student: [],
    staff: [],
    family: [],
    school: [],
  };
  for (const h of hits) buckets[h.kind].push(h);

  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={`Search: ${q}`}
        subtitle={`${hits.length.toLocaleString()} result${hits.length === 1 ? "" : "s"} across students, staff, families, and schools.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Search" }]}
      />
      <AdminPageBody>
        {hits.length === 0 ? (
          <AdminInfoCard title="No results">
            Try a different query. Search matches student names, person display names,
            email, and school names.
          </AdminInfoCard>
        ) : (
          (Object.keys(buckets) as Array<GlobalHit["kind"]>).map((kind) => {
            const rows = buckets[kind];
            if (rows.length === 0) return null;
            return (
              <section key={kind}>
                <AdminSectionTitle>{KIND_LABEL[kind]} · {rows.length}</AdminSectionTitle>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map((r) => (
                    <Link
                      key={r.id}
                      href={r.href}
                      className="rounded-md border border-zinc-200 bg-white p-3 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-indigo-950/20"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {r.displayLabel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${KIND_TONE[r.kind]}`}
                        >
                          {r.kind}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-500">{r.hint}</div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </AdminPageBody>
    </div>
  );
}
