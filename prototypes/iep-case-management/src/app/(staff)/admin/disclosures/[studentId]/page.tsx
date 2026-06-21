import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { ArrowLeftIcon } from "lucide-react";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  listAllAuditForStudent,
  listSchoolOfficialAccessForStudent,
} from "@/db/queries/disclosure-log";
import {
  isRecordableDisclosure,
  prettyDisclosureAction,
} from "@/lib/disclosure/recordable-actions";

const ROLE_LABEL: Record<string, string> = {
  case_manager: "Case manager",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related-service provider",
  administrator: "Administrator",
  other: "Other school official",
};

export default async function AdminDisclosureLogPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ since?: string; actor?: string; action?: string }>;
}) {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") redirect("/");

  const { studentId } = await params;
  const sp = await searchParams;
  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const sinceDate =
    sp.since && /^\d{4}-\d{2}-\d{2}$/.test(sp.since)
      ? new Date(sp.since + "T00:00:00Z")
      : new Date(now.getTime() - 60 * 86_400_000);

  const db = getDb();
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, studentId)))
    .limit(1);
  if (!student) notFound();

  const [allRows, officials] = await Promise.all([
    listAllAuditForStudent(tenantId, studentId, sinceDate),
    listSchoolOfficialAccessForStudent(tenantId, studentId, sinceDate),
  ]);

  const filteredRows = allRows.filter((r) => {
    if (sp.actor && r.actorPersonId !== sp.actor) return false;
    if (sp.action && !r.action.toLowerCase().includes(sp.action.toLowerCase())) {
      return false;
    }
    return true;
  });

  const recordableCount = filteredRows.filter((r) =>
    isRecordableDisclosure({ action: r.action, metadata: r.metadata }),
  ).length;

  const actorOptions = Array.from(
    new Map(
      allRows
        .filter((r) => r.actorPersonId && r.actorName)
        .map((r) => [r.actorPersonId!, r.actorName!] as const),
    ).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const childName = student.preferredName ?? student.legalName;
  const sinceIso = sinceDate.toISOString().slice(0, 10);

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <nav className="text-label print:hidden">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-fg-muted hover:text-fg-default hover:underline"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden /> Back to admin
        </Link>
      </nav>

      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          FERPA §99.32 disclosure log · for {childName}
          {student.gradeLevel ? ` · grade ${student.gradeLevel}` : ""}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Disclosure log
        </h1>
        <p className="text-body text-fg-muted">
          {filteredRows.length} audit row{filteredRows.length === 1 ? "" : "s"}{" "}
          since {sinceIso} · {recordableCount} recordable disclosure
          {recordableCount === 1 ? "" : "s"} to outside parties.
        </p>
      </header>

      <form
        method="get"
        className="grid gap-3 rounded-md border border-border-hairline bg-bg-surface p-3 sm:grid-cols-3 print:hidden"
      >
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Since
          <input
            type="date"
            name="since"
            defaultValue={sinceIso}
            className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1 text-body text-fg-default"
          />
        </label>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Actor
          <select
            name="actor"
            defaultValue={sp.actor ?? ""}
            className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1 text-body text-fg-default"
          >
            <option value="">All actors</option>
            {actorOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Action contains
          <input
            type="text"
            name="action"
            placeholder="e.g. pwn, records_request, transition"
            defaultValue={sp.action ?? ""}
            className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1 text-body text-fg-default"
          />
        </label>
        <div className="sm:col-span-3 flex justify-end">
          <button
            type="submit"
            className="rounded-md border border-border-default bg-bg-surface px-3 py-1.5 text-label font-medium text-fg-default hover:bg-bg-surface-muted"
          >
            Apply filters
          </button>
        </div>
      </form>

      <section aria-labelledby="audit-table" className="space-y-1">
        <h2 id="audit-table" className="text-title font-heading text-fg-default">
          Audit rows
        </h2>
        <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
          <table className="w-full text-label">
            <thead className="bg-bg-surface-muted text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left font-medium">When</th>
                <th className="px-3 py-2 text-left font-medium">Who</th>
                <th className="px-3 py-2 text-left font-medium">Action</th>
                <th className="px-3 py-2 text-left font-medium">Resource</th>
                <th className="px-3 py-2 text-left font-medium">FERPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-fg-muted">
                    No audit rows match the filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const recordable = isRecordableDisclosure({
                    action: r.action,
                    metadata: r.metadata,
                  });
                  return (
                    <tr
                      key={r.id}
                      className={
                        recordable
                          ? "bg-status-warning-surface/40"
                          : "text-fg-muted"
                      }
                    >
                      <td className="px-3 py-2 font-numeric">
                        {r.occurredAt.toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-3 py-2">
                        {r.actorName ?? <em>(system)</em>}
                      </td>
                      <td className="px-3 py-2 font-mono text-label">
                        {r.action}
                      </td>
                      <td className="px-3 py-2 text-label">
                        {r.resourceKind}
                      </td>
                      <td className="px-3 py-2">
                        {recordable ? (
                          <span className="rounded-sm bg-status-warning-surface px-1.5 py-0.5 text-label font-medium text-status-warning-fg">
                            Recordable
                          </span>
                        ) : (
                          <span className="text-label text-fg-subtle">
                            §99.32(d) exempt
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="officials" className="space-y-1">
        <h2 id="officials" className="text-title font-heading text-fg-default">
          School officials with access ({officials.length})
        </h2>
        <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
          <table className="w-full text-label">
            <thead className="bg-bg-surface-muted text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Name</th>
                <th className="px-3 py-2 text-left font-medium">Role</th>
                <th className="px-3 py-2 text-left font-medium">Last access</th>
                <th className="px-3 py-2 text-left font-medium">Actions in window</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {officials.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-fg-muted">
                    No school officials tied to this student.
                  </td>
                </tr>
              ) : (
                officials.map((o) => (
                  <tr key={o.personId}>
                    <td className="px-3 py-2">{o.personName}</td>
                    <td className="px-3 py-2">{ROLE_LABEL[o.role] ?? o.role}</td>
                    <td className="px-3 py-2 font-numeric">
                      {o.lastAccessAt
                        ? o.lastAccessAt.toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "—"}
                    </td>
                    <td className="px-3 py-2 font-numeric">{o.accessCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="text-label text-fg-subtle">
          §99.32(d): school officials with legitimate educational interest
          aren&apos;t recorded individually on the parent log; this roster is
          shown here for audit visibility only.
        </p>
      </section>
    </div>
  );
}

export const dynamic = "force-dynamic";

void prettyDisclosureAction;
