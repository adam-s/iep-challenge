import type { Goal, SupportObligation } from "@iep/data";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../components/shell/scope-refusal";
import { EmptyRow } from "../../../../components/ui/empty-row";
import { SectionHeader } from "../../../../components/ui/section-header";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { teacherNav as nav } from "../../../../lib/teacher-nav";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function TeacherStudentDetail({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "administrator"]);

  const { id: studentId } = await params;
  const services = await getServices();

  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(studentId)) {
    return (
      <ScopeRefusal
        persona={persona}
        services={services}
        studentId={studentId}
        nav={nav}
        attemptedSurface="student detail"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const version = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    studentId,
  );
  let activeVersionId = version?.id ?? null;
  if (!activeVersionId) {
    const rows = await services.ieps.listForStudents(services.db, [studentId]);
    activeVersionId = rows[0]?.version.id ?? null;
  }

  const [goals, supports, observations, allMeetings] = await Promise.all([
    activeVersionId
      ? services.ieps.listGoals(services.db, activeVersionId)
      : Promise.resolve([]),
    activeVersionId
      ? services.ieps.listSupports(services.db, activeVersionId)
      : Promise.resolve([]),
    services.observations.listForStudents(services.db, [studentId]),
    services.atlas.meetings(services.db, { limit: 200 }),
  ]);

  const now = new Date();
  const upcoming = allMeetings
    .filter(
      (m) =>
        scope.iepVersionIds.has(m.iepVersionId) &&
        m.scheduledAt &&
        !m.finalizedAt &&
        m.scheduledAt >= now,
    )
    .filter((m) => activeVersionId && m.iepVersionId === activeVersionId)
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime())
    .slice(0, 3);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Student"
        title={`${student.givenName} ${student.familyName}`}
        description={`Grade ${student.grade ?? "—"} · ${
          activeVersionId
            ? "Active plan on file. What's below is what the team has asked you to do."
            : "No plan on file yet."
        }`}
        actions={
          <a
            href="/teacher"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to today
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <UpcomingMeetings rows={upcoming} />

        <section className="mt-9">
          <SectionHeader
            title="What to measure"
            subtitle="Goals on the active plan. Data collection responsibility may be the case manager or you — confirm with the team."
          />
          {goals.length === 0 ? (
            <EmptyRow label="No goals on the active plan." />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {goals.map((g) => (
                <GoalCard key={g.id} goal={g} />
              ))}
            </ul>
          )}
        </section>

        <section className="mt-9">
          <SectionHeader
            title="What to provide"
            subtitle="Supports the plan requires every school day. If anything here is impossible in your classroom, tell the case manager."
          />
          {supports.length === 0 ? (
            <EmptyRow label="No supports recorded on the plan." />
          ) : (
            <ul
              className="divide-y rounded-lg border bg-white"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              {supports.map((s) => (
                <SupportRow key={s.id} support={s} />
              ))}
            </ul>
          )}
        </section>

        <section className="mt-9">
          <header className="mb-3 flex items-baseline justify-between gap-3">
            <h2
              className="font-semibold tracking-tight"
              style={{ fontSize: 18, color: "var(--shell-ink)" }}
            >
              Recent behavior observations
            </h2>
            <a
              href="/teacher/log/behavior"
              className="text-xs font-medium"
              style={{ color: "var(--shell-accent)" }}
            >
              + Log observation
            </a>
          </header>
          {observations.length === 0 ? (
            <EmptyRow label="No observations recorded for this student yet." />
          ) : (
            <ul
              className="divide-y rounded-lg border bg-white"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              {observations.slice(0, 5).map((o) => (
                <ObservationRow key={o.id} observation={o} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  return (
    <li
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {goal.domain}
      </div>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {goal.statement}
      </p>
      {goal.target ? (
        <p
          className="mt-3 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <span
            className="text-[10px] font-medium uppercase tracking-[0.08em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Target ·{" "}
          </span>
          {goal.target}
        </p>
      ) : null}
      {goal.measurementMethod ? (
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <span
            className="text-[10px] font-medium uppercase tracking-[0.08em]"
            style={{ color: "var(--shell-muted)" }}
          >
            How measured ·{" "}
          </span>
          {goal.measurementMethod}
        </p>
      ) : null}
    </li>
  );
}

function SupportRow({ support }: { support: SupportObligation }) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline gap-2">
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {humanizeSupportType(support.supportType)}
        </span>
        {support.frequency ? (
          <span
            className="text-[10px]"
            style={{ color: "var(--shell-muted)" }}
          >
            · {support.frequency}
          </span>
        ) : null}
      </div>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {support.description}
      </p>
      {support.settingScope ? (
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Setting: {support.settingScope}
        </p>
      ) : null}
    </li>
  );
}

interface ObservationLike {
  id: string;
  occurredAt: Date | string;
  antecedent: string | null;
  behavior: string | null;
  consequence: string | null;
}

function ObservationRow({ observation }: { observation: ObservationLike }) {
  const when =
    typeof observation.occurredAt === "string"
      ? new Date(observation.occurredAt)
      : observation.occurredAt;
  return (
    <li className="px-4 py-3">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {formatShortDate(when)}
      </div>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {observation.behavior ?? "No behavior recorded"}
      </p>
      {(observation.antecedent || observation.consequence) && (
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          {[
            observation.antecedent ? `Before: ${observation.antecedent}` : null,
            observation.consequence ? `After: ${observation.consequence}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </li>
  );
}

interface MeetingLike {
  meetingId: string;
  iepVersionId: string;
  subtype: string;
  scheduledAt: Date | null;
}

function UpcomingMeetings({ rows }: { rows: MeetingLike[] }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <SectionHeader
        title="Coming up"
        subtitle="Meetings on this student's plan in the next stretch."
      />
      <ul
        className="divide-y rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {rows.map((m) => (
          <li key={m.meetingId} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <div
                className="text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {meetingSubtypeLabel(m.subtype)}
              </div>
              <div
                className="mt-0.5 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {m.scheduledAt ? formatLongDate(m.scheduledAt) : "Date pending"}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function humanizeSupportType(t: string): string {
  switch (t) {
    case "accommodation":
      return "Accommodation";
    case "supplementary_aid":
      return "Supplementary aid";
    case "modification":
      return "Modification";
    case "assistive_technology":
      return "Assistive technology";
    case "support_for_school_personnel":
      return "Support for school staff";
    default:
      return t;
  }
}

function meetingSubtypeLabel(s: string): string {
  switch (s) {
    case "annual":
      return "Annual review";
    case "initial":
      return "Initial review meeting";
    case "reevaluation":
      return "Reevaluation meeting";
    case "amendment":
      return "Amendment";
    case "manifestation":
      return "Manifestation determination";
    default:
      return s.replaceAll("_", " ");
  }
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatLongDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
  });
}
