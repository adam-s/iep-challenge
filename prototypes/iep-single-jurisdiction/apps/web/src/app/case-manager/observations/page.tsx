import { Timer } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { SectionHeader } from "../../../components/ui/section-header";
import { caseManagerNav } from "../../../lib/case-manager-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Caseload-wide behavior observation feed. Teachers log ABC data
// (antecedent / behavior / consequence) per student; this surface
// rolls those logs up across the case manager's caseload so they can
// spot patterns before the next ARD or BIP review. Distinct from
// discipline incidents — observations are informal classroom data,
// not removals.

export default async function CaseManagerObservationsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [students, observations] = await Promise.all([
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.observations.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
  ]);
  const studentById = new Map(students.map((s) => [s.id, s]));

  // Author name lookup so the feed reads "Tina Teacher · 9:14am" rather
  // than uuid-of-actor.
  const authorIds = Array.from(
    new Set(
      observations
        .map((o) => o.authorPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const authors = authorIds.length
    ? await services.directory.listUsersById(services.db, authorIds)
    : [];
  const authorNameById = new Map(
    authors.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  // Newest first across all students; bucket per day for legibility.
  const sorted = observations
    .slice()
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  const buckets = bucketByDay(sorted);

  return (
    <AppShell persona={persona} nav={caseManagerNav}>
      <PageHeader
        eyebrow="Case manager · Behavior observations"
        title="What the classroom is seeing."
        description={`${observations.length} antecedent/behavior/consequence log${observations.length === 1 ? "" : "s"} across ${students.length} student${students.length === 1 ? "" : "s"}, newest first.`}
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <p
          className="rounded-md border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "var(--shell-canvas)",
            color: "var(--shell-muted)",
          }}
        >
          Observations are informal classroom data that feed
          functional-behavior-assessment (FBA) and behavior-intervention-plan
          (BIP) decisions, plus progress reporting. They are <em>not</em>
          discipline incidents (those live in the cumulative-day clock
          per 34 CFR §300.530). When a pattern emerges, flag the
          relevant goal or schedule an interim revision.
        </p>

        {buckets.length === 0 ? (
          <div className="mt-6">
            <EmptyRow label="No behavior observations logged on your caseload yet." />
          </div>
        ) : (
          buckets.map((bucket) => (
            <DayBucket
              key={bucket.dayKey}
              bucket={bucket}
              studentById={studentById}
              authorNameById={authorNameById}
            />
          ))
        )}
      </div>
    </AppShell>
  );
}

interface ObservationRow {
  id: string;
  studentId: string;
  authorPersonId: string | null;
  occurredAt: Date;
  antecedent: string;
  behavior: string;
  consequence: string;
  durationSeconds: number | null;
  intensity: number | null;
}

interface DayBucketShape {
  dayKey: string;
  dayLabel: string;
  rows: ObservationRow[];
}

function bucketByDay(rows: ObservationRow[]): DayBucketShape[] {
  const map = new Map<string, ObservationRow[]>();
  for (const r of rows) {
    const day = r.occurredAt.toISOString().slice(0, 10);
    const bucket = map.get(day) ?? [];
    bucket.push(r);
    map.set(day, bucket);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dayKey, rows]) => ({
      dayKey,
      dayLabel: formatDayLabel(rows[0].occurredAt),
      rows,
    }));
}

function DayBucket({
  bucket,
  studentById,
  authorNameById,
}: {
  bucket: DayBucketShape;
  studentById: Map<string, { givenName: string; familyName: string }>;
  authorNameById: Map<string, string>;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <SectionHeader
        title={bucket.dayLabel}
        subtitle={`${bucket.rows.length} observation${bucket.rows.length === 1 ? "" : "s"}`}
      />
      <ul
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {bucket.rows.map((o, i) => {
          const student = studentById.get(o.studentId);
          const name = student
            ? `${student.givenName} ${student.familyName}`.trim()
            : "Unknown student";
          const authorName = o.authorPersonId
            ? (authorNameById.get(o.authorPersonId) ?? "Unknown observer")
            : "—";
          return (
            <li
              key={o.id}
              data-shows="queue-item"
              data-queue-kind="observation-logged"
              data-subject={o.id}
              className="px-4 py-3"
              style={{
                borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/case-manager/students/${o.studentId}`}
                    className="text-sm font-medium hover:underline"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {name}
                  </Link>
                  <div
                    className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {authorName} · {formatTime(o.occurredAt)}
                  </div>
                </div>
                <div className="flex shrink-0 items-baseline gap-3">
                  {o.intensity !== null ? (
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
                      style={{
                        background: intensityPalette(o.intensity).bg,
                        color: intensityPalette(o.intensity).fg,
                      }}
                    >
                      Intensity {o.intensity}/5
                    </span>
                  ) : null}
                  {o.durationSeconds !== null ? (
                    <span
                      className="inline-flex items-center gap-1 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      <Timer size={10} strokeWidth={1.75} />
                      {Math.round(o.durationSeconds / 60)} min
                    </span>
                  ) : null}
                </div>
              </div>
              <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs md:grid-cols-3">
                <Cell label="Antecedent" value={o.antecedent} />
                <Cell label="Behavior" value={o.behavior} />
                <Cell label="Consequence" value={o.consequence} />
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt
        className="text-[10px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </dt>
      <dd
        className="mt-0.5 text-xs leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {value}
      </dd>
    </div>
  );
}

function intensityPalette(n: number): { bg: string; fg: string } {
  if (n >= 4) return { bg: "#fbe7e7", fg: "#a13434" };
  if (n >= 3) return { bg: "#fbf3e0", fg: "#7a5a17" };
  return { bg: "#eef0fb", fg: "var(--shell-accent)" };
}

function formatDayLabel(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
