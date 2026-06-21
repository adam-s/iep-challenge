import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { teacherNav as nav } from "../../../../lib/teacher-nav";
import { LogForm } from "./log-form";

export default async function BehaviorLogPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [students, observations] = await Promise.all([
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.observations.listForStudents(services.db, studentIds, {
          since: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        })
      : Promise.resolve([]),
  ]);

  const studentById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );
  const orderedStudents = students
    .slice()
    .sort((a, b) =>
      a.familyName === b.familyName
        ? a.givenName.localeCompare(b.givenName)
        : a.familyName.localeCompare(b.familyName),
    );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Behavior log"
        title="Antecedent · behavior · consequence."
        description="Fast classroom data — what the student did, what happened around it, and what the response was. Append-only; can't be edited."
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <LogForm
          students={orderedStudents.map((s) => ({
            id: s.id,
            givenName: s.givenName,
            familyName: s.familyName,
          }))}
          defaultOccurredAt={defaultOccurredAt()}
        />
        <RecentObservations
          observations={observations}
          studentById={studentById}
        />
      </div>
    </AppShell>
  );
}

interface ObservationRow {
  id: string;
  studentId: string;
  occurredAt: Date;
  antecedent: string;
  behavior: string;
  consequence: string;
  durationSeconds: number | null;
  intensity: number | null;
}

function RecentObservations({
  observations,
  studentById,
}: {
  observations: ObservationRow[];
  studentById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          Recent observations
        </h2>
        <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
          Last 30 days · {observations.length}{" "}
          {observations.length === 1 ? "entry" : "entries"}
        </p>
      </header>
      {observations.length === 0 ? (
        <div
          className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          No observations logged in the last 30 days.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {observations.map((o) => (
            <li
              key={o.id}
              className="rounded-lg border bg-white p-4"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {studentById.get(o.studentId) ?? "—"}
                </div>
                <span
                  className="font-mono text-[11px] tabular-nums"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {formatStamp(o.occurredAt)}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-xs">
                <Triplet label="Antecedent" text={o.antecedent} />
                <Triplet label="Behavior" text={o.behavior} />
                <Triplet label="Consequence" text={o.consequence} />
              </dl>
              {(o.durationSeconds !== null || o.intensity !== null) && (
                <div
                  className="mt-3 flex gap-5 border-t pt-2 text-[11px]"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-muted)",
                  }}
                >
                  {o.durationSeconds !== null ? (
                    <span>Duration: {o.durationSeconds}s</span>
                  ) : null}
                  {o.intensity !== null ? (
                    <span>Intensity: {o.intensity}/5</span>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Triplet({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt
        className="text-[10px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </dt>
      <dd className="text-xs leading-relaxed" style={{ color: "var(--shell-ink)" }}>
        {text}
      </dd>
    </div>
  );
}

function defaultOccurredAt(): string {
  // Local-time ISO without seconds — matches what datetime-local
  // expects as a default value. Round to the current minute.
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatStamp(at: Date): string {
  return at.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
