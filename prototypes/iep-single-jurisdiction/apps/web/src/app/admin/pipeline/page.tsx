import {
  AlarmClock,
  ClipboardEdit,
  FlaskConical,
  GraduationCap,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// District-wide identification + evaluation pipeline. Lifts the
// prototype `/pipeline` funnel onto real data: every evaluation row,
// bucketed by `state`, with deadline urgency surfaced inline. Admins
// read the funnel for bottlenecks, the columns for the next call.

type EvaluationState =
  | "consent_pending"
  | "in_progress"
  | "report_drafted"
  | "report_finalized"
  | "eligibility_determined";

const STAGES: {
  key: EvaluationState;
  label: string;
  blurb: string;
  Icon: typeof UserPlus;
}[] = [
  {
    key: "consent_pending",
    label: "Consent pending",
    blurb: "Parent consent requested; 45-school-day evaluation clock not yet started",
    Icon: UserPlus,
  },
  {
    key: "in_progress",
    label: "In progress",
    blurb: "Assessments underway; 45-school-day evaluation clock is running",
    Icon: FlaskConical,
  },
  {
    key: "report_drafted",
    label: "Report drafted",
    blurb: "Evaluation report in review; eligibility meeting not yet held",
    Icon: ClipboardEdit,
  },
  {
    key: "report_finalized",
    label: "Report finalized",
    blurb: "Report signed off; awaiting eligibility decision",
    Icon: ShieldCheck,
  },
  {
    key: "eligibility_determined",
    label: "Eligibility determined",
    blurb: "Decision recorded; plan drafting follows in the plan / §504 surface",
    Icon: GraduationCap,
  },
];

export default async function AdminPipelinePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const evaluations = await services.evaluations.list(services.db);
  // REED captured per evaluation — Set<id> for O(1) lookup. Drives the
  // per-card "blocker" hint on report_drafted rows (OBL-006: must
  // capture REED before finalizing).
  const reedSet = await services.evaluations.listEvaluationsWithReed(
    services.db,
    evaluations.map((e) => e.id),
  );

  const studentIds = Array.from(new Set(evaluations.map((e) => e.studentId)));
  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentNameById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`.trim()]),
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const grouped = new Map<EvaluationState, typeof evaluations>();
  for (const e of evaluations) {
    const key = e.state as EvaluationState;
    const bucket = grouped.get(key) ?? [];
    bucket.push(e);
    grouped.set(key, bucket);
  }

  // Per-row blocker hint: the plain-language guard reason that's
  // keeping this evaluation in its current state. Computed server-side
  // so the card body has something diagnostic to render.
  function blockerFor(e: EvalRow): string | null {
    switch (e.state as EvaluationState) {
      case "consent_pending":
        return e.consentReceivedAt
          ? null
          : "Awaiting parent consent (45-school-day evaluation clock not yet started).";
      case "in_progress": {
        const count = Array.isArray(e.assessmentsConducted)
          ? e.assessmentsConducted.length
          : 0;
        if (count === 0) return "No assessments recorded yet.";
        return null;
      }
      case "report_drafted":
        if (!reedSet.has(e.id))
          return "Review of existing evaluation data (REED) missing — record §300.305 area decisions before finalize.";
        if (!e.reportDueAt) return "Report due date not set.";
        return null;
      case "report_finalized":
        return e.eligibilityOutcome
          ? null
          : "Eligibility outcome not yet recorded.";
      case "eligibility_determined":
        return null;
    }
    return null;
  }

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Pipeline"
        title="From first concern to a plan that fits."
        description="Every active full and individual evaluation (FIE) in the district, with the 45-school-day clock surfaced inline."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <FunnelStrip grouped={grouped} />
        <StageColumns
          grouped={grouped}
          studentNameById={studentNameById}
          todayIso={todayIso}
          blockerFor={blockerFor}
        />
        <RegulationDisclosure />
      </div>
    </AppShell>
  );
}

function FunnelStrip({
  grouped,
}: {
  grouped: Map<EvaluationState, Array<{ state: string }>>;
}) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {STAGES.map((s, i) => (
        <FunnelCell
          key={s.key}
          stage={s}
          count={grouped.get(s.key)?.length ?? 0}
          accent={i === 0}
          tone={s.key === "eligibility_determined" ? "good" : "neutral"}
        />
      ))}
    </section>
  );
}

function FunnelCell({
  stage,
  count,
  accent,
  tone,
}: {
  stage: typeof STAGES[number];
  count: number;
  accent?: boolean;
  tone?: "good" | "neutral";
}) {
  const palette = (() => {
    if (tone === "good") return { bg: "#eaf7f0", fg: "#1f6b3a" };
    if (accent) return { bg: "#eef0fb", fg: "var(--shell-accent)" as string };
    return { bg: "var(--shell-canvas)" as string, fg: "var(--shell-ink)" as string };
  })();
  const Icon = stage.Icon;
  return (
    <article
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ background: palette.bg, color: palette.fg }}
      >
        <Icon size={11} strokeWidth={1.75} />
        {stage.label}
      </div>
      <div
        className="mt-3 font-mono text-2xl tabular-nums tracking-tight"
        style={{ color: "var(--shell-ink)" }}
      >
        {count}
      </div>
      <p
        className="mt-1 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        {stage.blurb}
      </p>
    </article>
  );
}

interface EvalRow {
  id: string;
  studentId: string;
  evaluationType: "initial_fie" | "reevaluation" | "section_504_evaluation";
  state: string;
  reportDueAt: string | null;
  eligibilityOutcome: string | null;
  updatedAt: Date;
  // Fields used by the page's blockerFor helper to compute the
  // per-card guard-reason hint.
  consentReceivedAt: string | null;
  assessmentsConducted: unknown;
}

function StageColumns({
  grouped,
  studentNameById,
  todayIso,
  blockerFor,
}: {
  grouped: Map<EvaluationState, EvalRow[]>;
  studentNameById: Map<string, string>;
  todayIso: string;
  blockerFor: (row: EvalRow) => string | null;
}) {
  return (
    <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
      {STAGES.map((s) => (
        <StageColumn
          key={s.key}
          stage={s}
          rows={grouped.get(s.key) ?? []}
          studentNameById={studentNameById}
          todayIso={todayIso}
          blockerFor={blockerFor}
        />
      ))}
    </section>
  );
}

function StageColumn({
  stage,
  rows,
  studentNameById,
  todayIso,
  blockerFor,
}: {
  stage: typeof STAGES[number];
  rows: EvalRow[];
  studentNameById: Map<string, string>;
  todayIso: string;
  blockerFor: (row: EvalRow) => string | null;
}) {
  return (
    <div>
      <header className="mb-2 flex items-baseline justify-between gap-2">
        <h3
          className="text-[11px] font-semibold uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-ink)" }}
        >
          {stage.label}
        </h3>
        <span
          className="font-mono text-xs tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {rows.length}
        </span>
      </header>
      {rows.length === 0 ? (
        <p
          className="rounded-md border border-dashed px-3 py-3 text-xs italic"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          No students in this stage.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <PipelineCard
                row={r}
                studentName={
                  studentNameById.get(r.studentId) ?? "Unknown student"
                }
                todayIso={todayIso}
                blocker={blockerFor(r)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PipelineCard({
  row,
  studentName,
  todayIso,
  blocker,
}: {
  row: EvalRow;
  studentName: string;
  todayIso: string;
  blocker: string | null;
}) {
  const urgency = computeUrgency(row.state, row.reportDueAt, todayIso);
  return (
    <a
      href={`/specialist/evaluations/${row.id}`}
      className="block rounded-md border bg-white p-3 hover:bg-[#f6f7fb]"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div
            className="truncate text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {studentName}
          </div>
          <div
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {humanizeType(row.evaluationType)}
          </div>
        </div>
        <UrgencyChip urgency={urgency} />
      </div>
      {blocker ? (
        <p
          className="mt-1.5 text-xs"
          style={{ color: "#a13434" }}
        >
          {blocker}
        </p>
      ) : null}
      {row.state === "eligibility_determined" && row.eligibilityOutcome ? (
        <p
          className="mt-1.5 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Outcome: {row.eligibilityOutcome.replaceAll("_", " ")}
        </p>
      ) : null}
    </a>
  );
}

type UrgencyTone = "ok" | "warn" | "danger" | "muted";

function UrgencyChip({
  urgency,
}: {
  urgency: { tone: UrgencyTone; label: string };
}) {
  const palette = (() => {
    switch (urgency.tone) {
      case "ok":
        return { bg: "#eaf7f0", fg: "#1f6b3a" };
      case "warn":
        return { bg: "#fbf3e0", fg: "#7a5a17" };
      case "danger":
        return { bg: "#fbe7e7", fg: "#a13434" };
      default:
        return { bg: "#f0f0f3", fg: "var(--shell-muted)" as string };
    }
  })();
  return (
    <span
      className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.fg }}
    >
      <AlarmClock size={9} strokeWidth={1.75} className="mr-0.5 inline" />
      {urgency.label}
    </span>
  );
}

function computeUrgency(
  state: string,
  reportDueAt: string | null,
  todayIso: string,
): { tone: UrgencyTone; label: string } {
  if (state === "eligibility_determined") {
    return { tone: "muted", label: "Closed" };
  }
  if (!reportDueAt) {
    return { tone: "muted", label: "No clock yet" };
  }
  const due = new Date(reportDueAt);
  const today = new Date(todayIso);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return { tone: "danger", label: `${-diffDays}d overdue` };
  if (diffDays <= 14) return { tone: "warn", label: `${diffDays}d left` };
  return { tone: "ok", label: `${diffDays}d left` };
}

function humanizeType(t: EvalRow["evaluationType"]): string {
  switch (t) {
    case "initial_fie":
      return "Initial evaluation";
    case "reevaluation":
      return "Reevaluation";
    case "section_504_evaluation":
      return "§504 evaluation";
  }
}

function RegulationDisclosure() {
  return (
    <section
      className="mt-8 rounded-lg border p-4"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "var(--shell-canvas)",
      }}
    >
      <h4
        className="text-[11px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Operative anchors
      </h4>
      <ul
        className="mt-2 space-y-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        <li>
          <strong>Evaluation timeline</strong> — 34 CFR §300.301(c) + TEC §29.004(a):
          45 school days from consent to written report.
        </li>
        <li>
          <strong>Eligibility decision</strong> — 34 CFR §300.306: the
          plan committee determines eligibility from evaluation data within
          30 calendar days of the report.
        </li>
        <li>
          <strong>Reevaluation cadence</strong> — 34 CFR §300.303 (triennial)
          + 34 CFR §300.305 (review of existing evaluation data, REED).
          Texas: TEC §29.004(a-1).
        </li>
      </ul>
    </section>
  );
}
