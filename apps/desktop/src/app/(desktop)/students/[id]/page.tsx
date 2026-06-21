import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ExportGoalButton } from "@/components/reports/export-goal-button";
import { ExportStudentButton } from "@/components/reports/export-student-button";
import { KpiStrip } from "@/components/ui/kpi-strip";
import { KpiTile } from "@/components/ui/kpi-tile";
import { SectionCard } from "@/components/ui/section-card";
import { Sparkline } from "@/components/ui/sparkline";
import { StatusChip } from "@/components/ui/status-chip";
import { deleteStudentAction } from "@/lib/actions";
import {
  getStudent,
  getTemplate,
  listGoalsForStudent,
  listResults,
  type Goal,
} from "@/lib/db/queries";
import { fmtRelativeDay } from "@/lib/format";
import { formatScore, getGoalProgressPoints, type ProgressPoint } from "@/lib/score";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const student = getStudent(id);
  if (!student) notFound();

  const goals = listGoalsForStudent(id);
  const results = listResults({ studentId: id });

  // Per-goal: most recent N captures + score series for the sparkline.
  const goalCards = goals.map((g) => {
    const tpl = getTemplate(g.templateId);
    const items = tpl?.items ?? [];
    const series = getGoalProgressPoints(
      g,
      results.filter((r) => r.goalId === g.id),
      items,
    );
    return { goal: g, series, templateName: tpl?.name ?? "" };
  });

  const active = goalCards.filter((c) => c.goal.status === "active");
  const met = goalCards.filter((c) => c.goal.status === "met");
  const discontinued = goalCards.filter((c) => c.goal.status === "discontinued");

  // KPI metrics
  const now = Date.now();
  const week = 7 * 24 * 60 * 60 * 1000;
  const capturesThisWeek = results.filter((r) => now - r.capturedAt < week).length;
  const last12WeeksByWeek = Array.from({ length: 12 }, (_, i) => {
    const start = now - (12 - i) * week;
    const end = start + week;
    return results.filter((r) => r.capturedAt >= start && r.capturedAt < end).length;
  });
  const lastCapture = results[0]?.capturedAt;
  const daysSince =
    lastCapture !== undefined
      ? Math.floor((now - lastCapture) / (24 * 60 * 60 * 1000))
      : null;
  const onTrack = active.filter((c) => {
    // simplistic: last 3 mean above 60% of criterion target
    const last3 = c.series.slice(-3);
    if (last3.length < 3) return false;
    const m = last3.reduce((s, p) => s + p.score, 0) / 3;
    return m >= c.goal.criterionTarget * 0.6;
  }).length;

  return (
    <div>
      <PageHeader
        eyebrow={
          <Link
            href="/students"
            className="inline-flex items-center gap-1 normal-case tracking-normal"
            style={{ color: "var(--color-muted)" }}
          >
            <ArrowLeft size={11} /> Students
          </Link>
        }
        title={`${student.firstName} ${student.lastName}`}
        description={
          <span className="font-mono tabular-nums text-xs">
            {[
              student.grade ? `Grade ${student.grade}` : null,
              student.dateOfBirth ? `DOB ${student.dateOfBirth}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            {student.notes ? <em style={{ display: "block", marginTop: 4, color: "var(--color-muted)", fontStyle: "italic", letterSpacing: 0 }}>{student.notes}</em> : null}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportStudentButton
              studentId={id}
              studentFirstName={student.firstName}
              studentLastName={student.lastName}
            />
            <Link
              href={`/students/${id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--color-hairline)", color: "var(--color-ink)" }}
            >
              <Pencil size={13} strokeWidth={1.75} />
              Edit
            </Link>
            <ConfirmButton
              action={deleteStudentAction.bind(null, id)}
              confirmLabel="Delete student + all data?"
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--color-hairline)", color: "var(--color-warn)" }}
            >
              <Trash2 size={13} strokeWidth={1.75} />
              Delete
            </ConfirmButton>
            <Link
              href={`/students/${id}/goals/new`}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--color-data)" }}
            >
              <Plus size={13} strokeWidth={2} />
              New goal
            </Link>
          </div>
        }
      />

      <div className="mx-auto max-w-6xl px-5 py-5 md:px-8 md:py-6 space-y-6">
        <KpiStrip>
          <KpiTile label="Active goals" value={active.length} />
          <KpiTile
            label="Goals met"
            value={met.length}
            emphasis="ok"
            subtitle="this IEP year"
          />
          <KpiTile
            label="Captures this week"
            value={capturesThisWeek}
            sparkline={last12WeeksByWeek}
          />
          <KpiTile
            label="On-track goals"
            value={onTrack}
            subtitle={`of ${active.length} active`}
          />
          <KpiTile
            label="Days since capture"
            value={
              daysSince === null
                ? "—"
                : daysSince === 0
                  ? "today"
                  : daysSince === 1
                    ? "yesterday"
                    : daysSince
            }
            emphasis={daysSince !== null && daysSince > 7 ? "warn" : "ink"}
          />
        </KpiStrip>

        {active.length > 0 ? (
          <GoalSection
            title="Active goals"
            count={active.length}
            studentId={id}
            studentLastName={student.lastName}
            cards={active}
          />
        ) : null}

        {met.length > 0 ? (
          <GoalSection
            title="Met goals"
            count={met.length}
            studentId={id}
            studentLastName={student.lastName}
            cards={met}
            emphasis="ok"
          />
        ) : null}

        {discontinued.length > 0 ? (
          <GoalSection
            title="Discontinued goals"
            count={discontinued.length}
            studentId={id}
            studentLastName={student.lastName}
            cards={discontinued}
          />
        ) : null}

        {active.length === 0 && met.length === 0 && discontinued.length === 0 ? (
          <SectionCard eyebrow="Goals">
            <p
              style={{
                margin: 0,
                color: "var(--color-muted)",
                fontSize: 14,
                textAlign: "center",
                padding: "24px 0",
              }}
            >
              No goals yet. Start with “New goal” above.
            </p>
          </SectionCard>
        ) : null}
      </div>
    </div>
  );
}

function GoalSection({
  title,
  count,
  studentId,
  studentLastName,
  cards,
  emphasis,
}: {
  title: string;
  count: number;
  studentId: string;
  studentLastName: string;
  cards: Array<{
    goal: Goal;
    series: ProgressPoint[];
    templateName: string;
  }>;
  emphasis?: "ok";
}) {
  return (
    <section>
      <header
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          paddingBottom: 8,
        }}
      >
        <h2
          className="label-eyebrow"
          style={{ margin: 0, fontSize: 12 }}
        >
          {title}
        </h2>
        <span
          className="label-eyebrow"
          style={{
            color:
              emphasis === "ok" ? "var(--color-ok)" : "var(--color-subtle)",
          }}
        >
          {count}
        </span>
      </header>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 list-none p-0 m-0">
        {cards.map(({ goal, series, templateName }) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            series={series}
            templateName={templateName}
            studentId={studentId}
            studentLastName={studentLastName}
          />
        ))}
      </ul>
    </section>
  );
}

function GoalCard({
  goal,
  series,
  templateName,
  studentId,
  studentLastName,
}: {
  goal: Goal;
  series: ProgressPoint[];
  templateName: string;
  studentId: string;
  studentLastName: string;
}) {
  const nickname = goal.nickname?.trim() || goal.name.slice(0, 60);
  const lastCapture = series[series.length - 1];
  const sparkValues = series.slice(-30).map((p) => p.score);
  const stripeColor = {
    active: "var(--color-data)",
    met: "var(--color-ok)",
    discontinued: "var(--color-subtle)",
  }[goal.status] ?? "var(--color-hairline)";

  return (
    <li
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        padding: "16px 18px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Status stripe — left-edge color cue (CR/clinical convention) */}
      <span
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 3,
          background: stripeColor,
        }}
      />
      <header style={{ display: "flex", alignItems: "start", justifyContent: "space-between", gap: 10 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Link
            href={`/students/${studentId}/goals/${goal.id}`}
            style={{
              fontSize: "var(--text-h2)",
              fontWeight: 600,
              color: "var(--color-ink)",
              textDecoration: "none",
              letterSpacing: "-0.01em",
              display: "block",
            }}
          >
            {nickname}
          </Link>
          <div
            style={{
              marginTop: 2,
              fontSize: 12,
              color: "var(--color-muted)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              maxWidth: "100%",
            }}
            title={goal.name}
          >
            {goal.name}
          </div>
        </div>
        <StatusChip status={goal.status} />
      </header>

      {sparkValues.length > 1 ? (
        <div style={{ marginTop: 2 }}>
          <Sparkline values={sparkValues} width={280} height={42} />
        </div>
      ) : (
        <div
          style={{
            color: "var(--color-subtle)",
            fontSize: 12,
            padding: "6px 0",
          }}
        >
          {series.length === 0 ? "No captures yet" : "Add 2+ captures to chart"}
        </div>
      )}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          fontSize: 11,
          color: "var(--color-muted)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span>{templateName}</span>
        <span>
          target{" "}
          <span style={{ color: "var(--color-ink)" }}>
            {formatScore(goal.criterionTarget, goal.criterionType)}
          </span>
        </span>
        <span>IEP ends {goal.iepEndDate}</span>
        {lastCapture ? (
          <span>captured {fmtRelativeDay(lastCapture.capturedAt)}</span>
        ) : null}
      </div>

      <footer style={{ display: "flex", gap: 8, marginTop: 4 }}>
        <Link
          href={`/students/${studentId}/goals/${goal.id}`}
          style={{
            flex: 1,
            textAlign: "center",
            border: "1px solid var(--color-hairline)",
            background: "var(--color-surface)",
            color: "var(--color-ink)",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 13,
            textDecoration: "none",
          }}
        >
          View
        </Link>
        <ExportGoalButton
          goalId={goal.id}
          goalNickname={nickname}
          studentLastName={studentLastName}
        />
        <Link
          href={`/run/${goal.id}`}
          style={{
            flex: 1,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            background: "var(--color-data)",
            color: "#ffffff",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 13,
            fontWeight: 500,
            textDecoration: "none",
          }}
        >
          <Play size={12} strokeWidth={2} />
          Run
        </Link>
      </footer>
    </li>
  );
}
