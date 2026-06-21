import { notFound } from "next/navigation";
import Link from "next/link";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  graphEdges,
  iepVersions,
  ieps,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Math",
  written_expression: "Writing",
  speech_language: "Speech & language",
  occupational_therapy: "OT",
  physical_therapy: "PT",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
};

const SERVICE_LABEL: Record<string, string> = {
  speech_therapy: "Speech therapy",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  counseling: "Counseling",
  resource: "Resource room",
  inclusion_support: "Inclusion support",
};

export default async function FamilyIepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();
  const now = new Date();

  const childEdges = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, persona.personId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
      ),
    );
  const childIds = childEdges.map((e) => e.studentId);
  if (childIds.length === 0) notFound();

  const [version] = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      effectiveAt: iepVersions.effectiveAt,
      summary: iepVersions.summary,
      studentId: ieps.studentId,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.id, id),
        inArray(ieps.studentId, childIds),
      ),
    )
    .limit(1);
  if (!version) notFound();

  const [student] = await db
    .select({
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(students)
    .where(eq(students.id, version.studentId))
    .limit(1);
  const displayName = student?.preferredName ?? student?.legalName ?? "your child";

  const [goalRows, supportRows, serviceRows] = await Promise.all([
    db
      .select({
        id: goals.id,
        domain: goals.domain,
        statement: goals.statement,
        target: goals.target,
        measurementMethod: goals.measurementMethod,
      })
      .from(goals)
      .where(
        and(
          eq(goals.tenantId, tenantId),
          eq(goals.iepVersionId, version.id),
        ),
      ),
    db
      .select({
        id: supportObligations.id,
        description: supportObligations.description,
        settingScope: supportObligations.settingScope,
        frequency: supportObligations.frequency,
      })
      .from(supportObligations)
      .where(
        and(
          eq(supportObligations.tenantId, tenantId),
          eq(supportObligations.iepVersionId, version.id),
        ),
      ),
    db
      .select({
        id: servicePlans.id,
        serviceType: servicePlans.serviceType,
        minutes: servicePlans.minutes,
        frequency: servicePlans.frequency,
        location: servicePlans.location,
      })
      .from(servicePlans)
      .where(
        and(
          eq(servicePlans.tenantId, tenantId),
          eq(servicePlans.iepVersionId, version.id),
        ),
      ),
  ]);

  const goalsByDomain = new Map<string, typeof goalRows>();
  for (const g of goalRows) {
    const arr = goalsByDomain.get(g.domain) ?? [];
    arr.push(g);
    goalsByDomain.set(g.domain, arr);
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href="/family/progress"
          className="text-label text-status-info-fg hover:underline print:hidden"
        >
          ← Progress
        </Link>
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Individualized Education Program
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {displayName}&apos;s IEP
        </h1>
        <p className="text-body text-fg-muted">
          Effective{" "}
          {version.effectiveAt.toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
          {student?.gradeLevel ? ` · Grade ${student.gradeLevel}` : ""}
        </p>
        <p className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-label text-fg-muted print:hidden">
          To save or print this page, press Cmd-P (Mac) or Ctrl-P (Windows).
        </p>
      </header>

      {version.summary ? (
        <section className="rounded-lg border border-border-hairline bg-bg-surface p-4">
          <h2 className="text-title font-heading text-fg-default">Summary</h2>
          <p className="mt-2 whitespace-pre-wrap text-body text-fg-default">
            {version.summary}
          </p>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">Goals</h2>
        {goalRows.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
            No goals on this version.
          </p>
        ) : (
          [...goalsByDomain.entries()].map(([domain, gs]) => (
            <div key={domain} className="space-y-2">
              <h3 className="text-label uppercase tracking-wide text-fg-subtle">
                {DOMAIN_LABEL[domain] ?? domain.replace(/_/g, " ")}
              </h3>
              <ul className="space-y-2">
                {gs.map((g) => (
                  <li
                    key={g.id}
                    className="rounded-lg border border-border-hairline bg-bg-surface p-3"
                  >
                    <p className="text-body text-fg-default">{g.statement}</p>
                    {g.target ? (
                      <p className="mt-1 text-label text-fg-muted">
                        Target: {g.target}
                      </p>
                    ) : null}
                    {g.measurementMethod ? (
                      <p className="mt-1 text-label text-fg-muted">
                        Measured by: {g.measurementMethod}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">Supports</h2>
        {supportRows.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
            No classroom supports on this version.
          </p>
        ) : (
          <ul className="space-y-2">
            {supportRows.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-border-hairline bg-bg-surface p-3"
              >
                <p className="text-body text-fg-default">{s.description}</p>
                {s.settingScope || s.frequency ? (
                  <p className="mt-1 text-label text-fg-muted">
                    {[s.settingScope, s.frequency].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">Services</h2>
        {serviceRows.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
            No services on this version.
          </p>
        ) : (
          <ul className="space-y-2">
            {serviceRows.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-border-hairline bg-bg-surface p-3"
              >
                <p className="text-body text-fg-default">
                  {SERVICE_LABEL[s.serviceType] ?? s.serviceType}
                </p>
                <p className="mt-1 text-label text-fg-muted">
                  {[
                    s.minutes ? `${s.minutes} minutes` : null,
                    s.frequency,
                    s.location,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

