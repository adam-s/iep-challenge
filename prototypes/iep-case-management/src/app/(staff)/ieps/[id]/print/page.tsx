import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  ieps,
  iepVersions,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { PrintHeader } from "../../../print/PrintHeader";

/**
 * Print-only view of an IEP version. Same data shape as `/ieps/[id]` but
 * stripped to ink: no actions, no nav, no validation rollups. The route is
 * stable so day-of-meeting staff can share the link or bookmark it; the
 * @media print rules in globals.css collapse the chrome on Cmd-P.
 */
export default async function IepPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [version] = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      summary: iepVersions.summary,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
    .limit(1);
  if (!version) return null;

  const goalRows = await db
    .select()
    .from(goals)
    .where(and(eq(goals.tenantId, tenantId), eq(goals.iepVersionId, id)))
    .orderBy(asc(goals.domain));
  const services = await db
    .select()
    .from(servicePlans)
    .where(
      and(
        eq(servicePlans.tenantId, tenantId),
        eq(servicePlans.iepVersionId, id),
      ),
    );
  const supports = await db
    .select()
    .from(supportObligations)
    .where(
      and(
        eq(supportObligations.tenantId, tenantId),
        eq(supportObligations.iepVersionId, id),
      ),
    );

  const headerName =
    version.studentPreferredName ?? version.studentLegalName;
  return (
    <article className="mx-auto w-full max-w-[8.5in] space-y-6 px-6 py-8 print:px-0 print:py-0">
      <PrintHeader
        studentLegalName={version.studentLegalName}
        dob={version.dob}
        gradeLevel={version.gradeLevel}
        documentLabel={`IEP · v${version.versionNumber}`}
        documentDate={version.effectiveAt}
      />

      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          IEP · v{version.versionNumber} · effective {formatDate(version.effectiveAt)}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {headerName}&apos;s Individualized Education Program
        </h1>
      </header>

      {version.summary ? (
        <section>
          <h2 className="text-title font-heading text-fg-default">
            Present levels of academic achievement and functional performance
          </h2>
          <p className="mt-2 whitespace-pre-line text-body text-fg-default">
            {version.summary}
          </p>
        </section>
      ) : null}

      <section>
        <h2 className="text-title font-heading text-fg-default">
          Measurable annual goals
        </h2>
        {goalRows.length === 0 ? (
          <p className="mt-2 text-label text-fg-muted">No goals on this version.</p>
        ) : (
          <ol className="mt-2 space-y-4">
            {goalRows.map((g, i) => (
              <li key={g.id} className="space-y-1">
                <p className="text-body font-medium text-fg-default">
                  {i + 1}. {g.statement}
                </p>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-label text-fg-default">
                  <Field label="Domain" value={prettyDomain(g.domain)} />
                  <Field label="Timeframe" value={g.timeframe} />
                  <Field label="Conditions" value={g.conditions} />
                  <Field label="Behavior" value={g.behavior} />
                  <Field label="Criterion" value={g.criterion} />
                  <Field label="Baseline" value={g.baseline} />
                  <Field label="Target" value={g.target} />
                  <Field label="Measurement" value={g.measurementMethod} />
                </dl>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className="text-title font-heading text-fg-default">
          Special education + related services
        </h2>
        {services.length === 0 ? (
          <p className="mt-2 text-label text-fg-muted">None.</p>
        ) : (
          <table className="mt-2 w-full border-collapse text-label text-fg-default">
            <thead>
              <tr className="border-b border-border-default">
                <th className="py-1 text-left">Service</th>
                <th className="py-1 text-left">Frequency</th>
                <th className="py-1 text-left">Location</th>
                <th className="py-1 text-right">Minutes</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id} className="border-b border-border-hairline">
                  <td className="py-1">{prettyService(s.serviceType)}</td>
                  <td className="py-1">{s.frequency ?? "—"}</td>
                  <td className="py-1">{s.location ?? "—"}</td>
                  <td className="py-1 text-right">{s.minutes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="text-title font-heading text-fg-default">
          Accommodations + supports
        </h2>
        {supports.length === 0 ? (
          <p className="mt-2 text-label text-fg-muted">None.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-body text-fg-default">
            {supports.map((s) => (
              <li key={s.id}>
                <p className="font-medium">{s.description}</p>
                {(s.frequency || s.settingScope) ? (
                  <p className="text-label text-fg-muted">
                    {[s.settingScope, s.frequency].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="break-inside-avoid pt-4">
        <h2 className="text-title font-heading text-fg-default">Signatures</h2>
        <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-6 text-label text-fg-default">
          {SIGNATURE_LINES.map((label) => (
            <div key={label}>
              <div className="border-b border-black pb-6" aria-hidden />
              <p className="mt-1 uppercase tracking-wide text-fg-subtle">
                {label}
              </p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}

const SIGNATURE_LINES = [
  "Parent / guardian",
  "Case manager",
  "Special education teacher",
  "General education teacher",
  "LEA representative",
  "Date",
];

function Field({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div>
      <dt className="uppercase tracking-wide text-fg-subtle">{label}</dt>
      <dd>{value || "—"}</dd>
    </div>
  );
}

function formatDate(d: Date | string | null): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Mathematics",
  written_expression: "Written expression",
  speech_language: "Speech & language",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
  functional: "Functional",
  transition: "Transition",
};
function prettyDomain(d: string): string {
  return DOMAIN_LABEL[d] ?? d.replace(/_/g, " ");
}
const SERVICE_LABEL: Record<string, string> = {
  speech_therapy: "Speech therapy",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  counseling: "Counseling",
  resource: "Resource room",
  inclusion_support: "Inclusion support",
  transportation: "Transportation",
};
function prettyService(s: string): string {
  return SERVICE_LABEL[s] ?? s.replace(/_/g, " ");
}
