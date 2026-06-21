import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import {
  AdminPageBody,
  AdminInfoCard,
  AdminSectionTitle,
} from "../AdminPageBody";
import { AdminStateChartPanel } from "../AdminStateChartPanel";
import { AdminRightsPanel } from "../AdminRightsPanel";
import type { StateChartSubject, RightsGraphSubject } from "@/components/viz/types";
import type { AtlasCounts } from "@/db/queries/admin-tables/atlas-counts";

export function AdminAtlasView({
  machineSubjects,
  rightsSubject,
  counts,
}: {
  machineSubjects: StateChartSubject[];
  rightsSubject: RightsGraphSubject | null;
  counts: AtlasCounts;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Atlas"
        subtitle="The system, from above. Three live state machines, the tenant rights graph, and a roll-up of every entity grouped by where it sits in its lifecycle."
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Atlas" }]}
      />
      <AdminPageBody>
        <section>
          <AdminSectionTitle>Lifecycle machines</AdminSectionTitle>
          <div className="grid grid-rows-1 gap-4 xl:grid-rows-3">
            {machineSubjects.map((subject) => (
              <div key={subject.id} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {subject.label}
                  </h3>
                  {subject.legalAnchor ? (
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      {subject.legalAnchor}
                    </span>
                  ) : null}
                </div>
                <AdminStateChartPanel subject={subject} />
              </div>
            ))}
          </div>
        </section>

        <section>
          <AdminSectionTitle>District at a glance</AdminSectionTitle>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <CountList
              title="ARDs by subtype"
              href="/ops/ards"
              rows={counts.ardSubtypes}
            />
            <CountList
              title="Discipline placements"
              href="/ops/discipline"
              rows={counts.disciplinePlacementStates}
            />
            <CountList
              title="Progress reports"
              href="/ops/ieps"
              rows={counts.progressReportStatuses}
            />
          </div>
        </section>

        <section>
          <AdminSectionTitle>Rights graph (sampled subject)</AdminSectionTitle>
          {rightsSubject ? (
            <AdminRightsPanel subject={rightsSubject} />
          ) : (
            <AdminInfoCard>
              No subject available — the rights inspector lives at{" "}
              <Link href="/ops/rights" className="text-indigo-600 hover:text-indigo-700">
                /ops/rights
              </Link>{" "}
              and every student/staff detail page has a Rights tab.
            </AdminInfoCard>
          )}
        </section>
      </AdminPageBody>
    </div>
  );
}

function CountList({
  title,
  href,
  rows,
}: {
  title: string;
  href: string;
  rows: Array<{ state: string; count: number }>;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {title}
        </h3>
        <Link
          href={href}
          className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
        >
          open →
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-400">No rows.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li
              key={r.state}
              className="flex items-center justify-between rounded-md bg-zinc-50 px-2 py-1 text-sm dark:bg-zinc-800/60"
            >
              <span className="font-mono text-xs">{r.state}</span>
              <span className="tabular-nums font-medium">
                {r.count.toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
