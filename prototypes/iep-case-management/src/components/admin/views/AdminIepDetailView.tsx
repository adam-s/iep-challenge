import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard, AdminSectionTitle } from "../AdminPageBody";
import { AdminTabs, type AdminTabDef } from "../AdminTabs";
import { AdminDetailGrid } from "../AdminDetailGrid";
import type { AdminIepDetail } from "@/db/queries/admin-tables/ieps";

export type IepTabKey =
  | "overview"
  | "goals"
  | "services"
  | "supports"
  | "progress"
  | "lifecycle"
  | "versions"
  | "audit";

const TAB_LABELS: Record<IepTabKey, string> = {
  overview: "Overview",
  goals: "Goals",
  services: "Services",
  supports: "Supports",
  progress: "Progress reports",
  lifecycle: "Lifecycle",
  versions: "Versions",
  audit: "Audit",
};

export function AdminIepDetailView({
  iep,
  activeTab,
  lifecycleSlot,
  auditSlot,
}: {
  iep: AdminIepDetail;
  activeTab: IepTabKey;
  lifecycleSlot?: React.ReactNode;
  auditSlot?: React.ReactNode;
}) {
  const baseHref = `/ops/ieps/${iep.versionId}`;
  const tabs: AdminTabDef[] = (Object.keys(TAB_LABELS) as IepTabKey[]).map((k) => ({
    href: k === "overview" ? baseHref : `${baseHref}?tab=${k}`,
    label: TAB_LABELS[k],
    count:
      k === "goals"
        ? iep.goals.length
        : k === "services"
          ? iep.services.length
          : k === "supports"
            ? iep.supports.length
            : k === "progress"
              ? iep.progressReports.length
              : k === "versions"
                ? iep.siblingVersions.length
                : undefined,
  }));
  const activeHref = activeTab === "overview" ? baseHref : `${baseHref}?tab=${activeTab}`;

  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={`IEP v${iep.versionNumber} — ${iep.studentName}`}
        subtitle={iep.summary ?? undefined}
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "IEPs", href: "/ops/ieps" },
          { label: `v${iep.versionNumber}` },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 uppercase tracking-wider text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {iep.approvalState}
            </span>
            <span className="text-zinc-500">
              Effective {new Date(iep.effectiveAt).toLocaleDateString()}
            </span>
            {iep.supersededAt ? (
              <span className="text-zinc-500">
                · Superseded {new Date(iep.supersededAt).toLocaleDateString()}
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                current
              </span>
            )}
            <Link
              href={`/ops/students/${iep.studentId}`}
              className="text-indigo-600 hover:text-indigo-700"
            >
              View student →
            </Link>
          </div>
        }
      />
      <AdminTabs tabs={tabs} activeHref={activeHref} />
      <AdminPageBody>
        {activeTab === "overview" ? <OverviewTab iep={iep} /> : null}
        {activeTab === "goals" ? <GoalsTab iep={iep} /> : null}
        {activeTab === "services" ? <ServicesTab iep={iep} /> : null}
        {activeTab === "supports" ? <SupportsTab iep={iep} /> : null}
        {activeTab === "progress" ? <ProgressTab iep={iep} /> : null}
        {activeTab === "lifecycle" ? <>{lifecycleSlot}</> : null}
        {activeTab === "versions" ? <VersionsTab iep={iep} /> : null}
        {activeTab === "audit" ? <>{auditSlot}</> : null}
      </AdminPageBody>
    </div>
  );
}

function OverviewTab({ iep }: { iep: AdminIepDetail }) {
  return (
    <>
      <AdminDetailGrid
        rows={[
          { label: "Student", value: <Link href={`/ops/students/${iep.studentId}`} className="text-indigo-600 hover:text-indigo-700">{iep.studentName}</Link> },
          { label: "Legal name", value: iep.studentLegalName },
          { label: "Version", value: `v${iep.versionNumber}` },
          { label: "Approval state", value: iep.approvalState },
          { label: "Effective", value: new Date(iep.effectiveAt).toLocaleDateString() },
          { label: "Annual review due", value: iep.annualReviewDueAt ? new Date(iep.annualReviewDueAt).toLocaleDateString() : "—" },
          { label: "Implementation effective", value: iep.implementationEffectiveAt ? new Date(iep.implementationEffectiveAt).toLocaleString() : "—" },
          { label: "Goals", value: iep.goals.length.toString() },
          { label: "Services", value: iep.services.length.toString() },
          { label: "Supports", value: iep.supports.length.toString() },
          { label: "Progress reports", value: iep.progressReports.length.toString() },
        ]}
      />
      {iep.summary ? (
        <AdminInfoCard title="Summary">{iep.summary}</AdminInfoCard>
      ) : null}
    </>
  );
}

function GoalsTab({ iep }: { iep: AdminIepDetail }) {
  if (iep.goals.length === 0) {
    return <AdminInfoCard>No goals on this version.</AdminInfoCard>;
  }
  return (
    <div className="space-y-3">
      {iep.goals.map((g) => (
        <div
          key={g.id}
          className="rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
              {g.domain}
            </span>
            {g.promptLevel ? (
              <span className="text-[11px] text-zinc-500">prompt: {g.promptLevel}</span>
            ) : null}
          </div>
          <p className="mt-2 text-sm">{g.statement}</p>
          <dl className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-zinc-500">Baseline</dt>
              <dd>{g.baseline ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Target</dt>
              <dd>{g.target ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Measurement</dt>
              <dd>{g.measurementMethod ?? "—"}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  );
}

function ServicesTab({ iep }: { iep: AdminIepDetail }) {
  if (iep.services.length === 0) {
    return <AdminInfoCard>No service plan rows.</AdminInfoCard>;
  }
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Type</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Provider</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Minutes</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Frequency</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Location</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Window</th>
          </tr>
        </thead>
        <tbody>
          {iep.services.map((s) => (
            <tr key={s.id} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2">{s.serviceType}</td>
              <td className="px-3 py-2 text-zinc-500">{s.providerKind ?? "—"}</td>
              <td className="px-3 py-2 tabular-nums">{s.minutes ?? "—"}</td>
              <td className="px-3 py-2">{s.frequency ?? "—"}</td>
              <td className="px-3 py-2">{s.location ?? "—"}</td>
              <td className="px-3 py-2 text-[11px] text-zinc-500">
                {s.startAt ? new Date(s.startAt).toLocaleDateString() : "—"}
                {s.endAt ? ` → ${new Date(s.endAt).toLocaleDateString()}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SupportsTab({ iep }: { iep: AdminIepDetail }) {
  if (iep.supports.length === 0) {
    return <AdminInfoCard>No support obligations on this version.</AdminInfoCard>;
  }
  return (
    <div className="space-y-2">
      {iep.supports.map((s) => (
        <div
          key={s.id}
          className="rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
              {s.supportType}
            </span>
            <span className="text-[11px] text-zinc-500">
              {s.settingScope ?? "—"} · {s.frequency ?? "—"}
            </span>
          </div>
          <p className="mt-2 text-sm">{s.description}</p>
        </div>
      ))}
    </div>
  );
}

function ProgressTab({ iep }: { iep: AdminIepDetail }) {
  if (iep.progressReports.length === 0) {
    return <AdminInfoCard>No progress reports issued yet for this IEP version.</AdminInfoCard>;
  }
  return (
    <>
      <AdminSectionTitle>Progress reports</AdminSectionTitle>
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
            <tr>
              <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Window</th>
              <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Status</th>
              <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Finalized</th>
              <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Delivered</th>
            </tr>
          </thead>
          <tbody>
            {iep.progressReports.map((p) => (
              <tr key={p.id} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="px-3 py-2 tabular-nums">
                  {new Date(p.windowStart).toLocaleDateString()} →{" "}
                  {new Date(p.windowEnd).toLocaleDateString()}
                </td>
                <td className="px-3 py-2">
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider dark:bg-zinc-800">
                    {p.status}
                  </span>
                </td>
                <td className="px-3 py-2 tabular-nums text-zinc-500">
                  {p.finalizedAt ? new Date(p.finalizedAt).toLocaleDateString() : "—"}
                </td>
                <td className="px-3 py-2 tabular-nums text-zinc-500">
                  {p.deliveredAt ? new Date(p.deliveredAt).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminInfoCard title="Lifecycle">
        See the <Link href={`/ops/ieps/${iep.versionId}?tab=lifecycle`} className="text-indigo-600 hover:text-indigo-700">Lifecycle tab</Link> for the
        progress-report state machine with the most recent report&apos;s trajectory highlighted.
      </AdminInfoCard>
    </>
  );
}

function VersionsTab({ iep }: { iep: AdminIepDetail }) {
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Version</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">State</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Effective</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Superseded</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider"></th>
          </tr>
        </thead>
        <tbody>
          {iep.siblingVersions.map((v) => (
            <tr
              key={v.versionId}
              className={
                v.versionId === iep.versionId
                  ? "border-t border-indigo-200 bg-indigo-50/30 dark:border-indigo-900 dark:bg-indigo-950/20"
                  : "border-t border-zinc-100 dark:border-zinc-800"
              }
            >
              <td className="px-3 py-2 font-mono text-xs">v{v.versionNumber}</td>
              <td className="px-3 py-2">{v.approvalState}</td>
              <td className="px-3 py-2 tabular-nums">{new Date(v.effectiveAt).toLocaleDateString()}</td>
              <td className="px-3 py-2 tabular-nums text-zinc-500">
                {v.supersededAt ? new Date(v.supersededAt).toLocaleDateString() : "—"}
              </td>
              <td className="px-3 py-2 text-right">
                {v.versionId === iep.versionId ? (
                  <span className="text-[11px] text-zinc-500">this</span>
                ) : (
                  <Link
                    href={`/ops/ieps/${v.versionId}`}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Open →
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
