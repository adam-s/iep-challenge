import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import {
  getArdById,
  prettyArdSubtype,
} from "@/db/queries/ards";

const SPECIAL_FACTOR_LABELS: Record<string, string> = {
  behavior: "Behavior impedes learning",
  lep_language: "Limited English proficiency",
  braille: "Braille needs",
  deaf_hh_communication: "Deaf / hard-of-hearing communication",
  assistive_technology: "Assistive technology",
};

export default async function ArdDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const ard = await getArdById(tenantId, id);
  if (!ard) notFound();

  if (persona.kind !== "administrator") {
    const edges = await getTenantStoredEdges(tenantId);
    const scope = deriveVisibility(persona, edges);
    if (!scope.studentIds.has(ard.studentId)) notFound();
  }

  // Hydrate participant names.
  const participantPersonIds = ard.participants.map((p) => p.personId);
  const db = getDb();
  const participantPersons = participantPersonIds.length
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(
          and(
            inArray(persons.id, participantPersonIds),
          ),
        )
    : [];
  const nameById = new Map(participantPersons.map((p) => [p.id, p.displayName]));

  const studentDisplay = ard.studentPreferredName ?? ard.studentName;
  const factors = Object.entries(ard.specialFactorsConsidered ?? {}).filter(
    ([, v]) => v?.considered,
  );

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <header className="space-y-2">
        <Link
          href="/ards"
          className="text-label text-status-info-fg hover:underline"
        >
          ← All ARDs
        </Link>
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          {prettyArdSubtype(ard.subtype)} · {studentDisplay}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {headlineFor(ard.scheduledAt, ard.heldAt)}
        </h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h2 className="text-title font-heading text-fg-default">
              Properties
            </h2>
            <dl className="mt-2 grid gap-1.5 text-label">
              <Row
                k="Scheduled"
                v={
                  ard.scheduledAt
                    ? formatDateTime(ard.scheduledAt)
                    : "Not scheduled"
                }
              />
              <Row
                k="Held"
                v={ard.heldAt ? formatDateTime(ard.heldAt) : "—"}
              />
              <Row
                k="Notice sent"
                v={ard.noticeSentAt ? formatDateTime(ard.noticeSentAt) : "—"}
              />
              {ard.recessEndsAt ? (
                <Row k="Recess ends" v={formatDate(ard.recessEndsAt)} />
              ) : null}
            </dl>
            {ard.scheduledAt && !ard.heldAt ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Link
                  href={`/ards/${ard.meetingId}/prep`}
                  className="text-label font-medium text-status-info-fg hover:underline"
                >
                  Open prep checklist →
                </Link>
                <Link
                  href={`/ards/${ard.meetingId}/minutes`}
                  className="text-label font-medium text-status-info-fg hover:underline"
                >
                  Record minutes →
                </Link>
              </div>
            ) : null}
            {ard.heldAt ? (
              <div className="mt-3">
                <Link
                  href={`/ards/${ard.meetingId}/minutes`}
                  className="text-label font-medium text-status-info-fg hover:underline"
                >
                  Open minutes →
                </Link>
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h2 className="text-title font-heading text-fg-default">Team</h2>
            {ard.participants.length === 0 ? (
              <p className="mt-2 text-label text-fg-muted">
                No participants on the roster yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {ard.participants.map((p, i) => {
                  const name = nameById.get(p.personId) ?? "Unknown";
                  return (
                    <li
                      key={`${p.personId}-${i}`}
                      className="flex items-baseline gap-3 text-label"
                    >
                      <span className="font-medium text-fg-default">
                        {name}
                      </span>
                      {p.role ? (
                        <span className="text-fg-muted">{p.role}</span>
                      ) : null}
                      {p.excusedAt ? (
                        <span className="text-status-warning-fg">
                          Excused
                        </span>
                      ) : null}
                      {p.agreement ? (
                        <span className="ml-auto text-fg-muted">
                          {p.agreement}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h2 className="text-title font-heading text-fg-default">
              Special factors
            </h2>
            <p className="mt-1 text-label text-fg-muted">
              34 CFR §300.324(a)(2) — five-item team consideration.
            </p>
            {factors.length === 0 ? (
              <p className="mt-2 text-label text-fg-muted">
                No special factors flagged yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {factors.map(([key, v]) => (
                  <li key={key} className="text-label">
                    <span className="font-medium text-fg-default">
                      {SPECIAL_FACTOR_LABELS[key] ?? key}
                    </span>
                    {v.rationale ? (
                      <span className="ml-2 text-fg-muted">{v.rationale}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h3 className="text-label uppercase tracking-wide text-fg-subtle">
              Student
            </h3>
            <p className="mt-1 text-title font-heading text-fg-default">
              <Link
                href={`/students/${ard.studentId}`}
                className="hover:underline"
              >
                {studentDisplay}
              </Link>
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-fg-muted">{k}</dt>
      <dd className="font-numeric text-fg-default">{v}</dd>
    </div>
  );
}

function headlineFor(scheduledAt: Date | null, heldAt: Date | null): string {
  if (heldAt) return `Held ${formatDate(heldAt)}.`;
  if (!scheduledAt) return "Not yet scheduled.";
  const now = new Date();
  const days = Math.floor(
    (scheduledAt.getTime() - now.getTime()) / 86_400_000,
  );
  if (days < 0)
    return `Was scheduled ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago.`;
  if (days === 0) return "Scheduled for today.";
  if (days === 1) return "Scheduled for tomorrow.";
  return `Scheduled in ${days} days.`;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(d: Date): string {
  return d.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
