import type { Section504RegistryRow } from "@iep/data";
import { Plus } from "lucide-react";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { CountsStrip } from "../../../components/ui/counts-strip";
import { EmptyRow } from "../../../components/ui/empty-row";
import { SectionHeader } from "../../../components/ui/section-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// §504 plan registry — district-wide list of every active Section 504
// plan with the two periodic-review clocks (§104.35(d) reevaluation +
// district-conventional annual review). Closes the listing slice of
// OBL-063 / 064 / 065 / 067 — the substrate is fully shipped in
// @iep/domain/section504 + @iep/data/queries/section504; apps/web had
// no §504 surface at all before this.

const MS_PER_DAY = 86_400_000;
const REEVAL_WARN_DAYS = 90;
const REVIEW_WARN_DAYS = 30;

export default async function Section504RegistryPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const plans = await services.section504.listForRegistry(services.db);

  const todayIso = new Date().toISOString().slice(0, 10);
  const today = new Date(todayIso);
  const reevalApproaching = plans.filter((p) =>
    isWithinDays(p.nextReevaluationDueAt, today, REEVAL_WARN_DAYS),
  ).length;
  const reviewApproaching = plans.filter((p) =>
    isWithinDays(p.nextAnnualReviewAt, today, REVIEW_WARN_DAYS),
  ).length;

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · §504"
        title="Section 504 plans, district-wide."
        description="Each plan documents a substantial limitation on a major life activity, the accommodations the team has set, and when the plan is due for periodic reevaluation under §104.35(d)."
        actions={
          <a
            href="/admin/section-504/new"
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} />
            New §504 plan
          </a>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <CountsStrip
          cells={[
            {
              label: "Active plans",
              value: plans.length,
              sub: "Across all campuses.",
              accent: true,
            },
            {
              label: `Annual review ≤${REVIEW_WARN_DAYS} d`,
              value: reviewApproaching,
              sub: "District convention.",
              warn: reviewApproaching > 0,
            },
            {
              label: `Reevaluation ≤${REEVAL_WARN_DAYS} d`,
              value: reevalApproaching,
              sub: "§104.35(d) periodic.",
              warn: reevalApproaching > 0,
            },
          ]}
        />
        <PlanList plans={plans} today={today} />
      </div>
    </AppShell>
  );
}

function PlanList({
  plans,
  today,
}: {
  plans: Section504RegistryRow[];
  today: Date;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Plans"
        subtitle={
          plans.length === 0
            ? "No active §504 plans in the district."
            : `${plans.length} ${plans.length === 1 ? "plan" : "plans"}`
        }
      />
      {plans.length === 0 ? (
        <EmptyRow label="When the §504 committee finalizes a plan, it surfaces here." />
      ) : (
        <div
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="grid grid-cols-[1.4fr_1.2fr_0.8fr_1fr_1fr_1fr] gap-3 border-b px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "#fbfbfc",
              color: "var(--shell-muted)",
            }}
          >
            <span>Student</span>
            <span>Life activity limited</span>
            <span>Effective</span>
            <span>Next reeval</span>
            <span>Annual review</span>
            <span>Coordinator</span>
          </div>
          <ul>
            {plans.map((p, i) => (
              <PlanRow key={p.id} plan={p} firstRow={i === 0} today={today} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function PlanRow({
  plan,
  firstRow,
  today,
}: {
  plan: Section504RegistryRow;
  firstRow: boolean;
  today: Date;
}) {
  return (
    <li
      className="grid grid-cols-[1.4fr_1.2fr_0.8fr_1fr_1fr_1fr] gap-3 px-4 py-3 items-baseline"
      style={{
        borderTop: firstRow ? "none" : "1px solid var(--shell-hairline)",
      }}
    >
      <a
        href={`/admin/section-504/${plan.id}`}
        className="text-sm font-medium hover:underline"
        style={{ color: "var(--shell-ink)" }}
      >
        {plan.studentName}
      </a>
      <span className="text-sm" style={{ color: "var(--shell-ink)" }}>
        {plan.majorLifeActivityLimited}
      </span>
      <span
        className="font-mono text-xs tabular-nums"
        style={{ color: "var(--shell-muted)" }}
      >
        {plan.effectiveAt}
      </span>
      <DeadlineCell
        date={plan.nextReevaluationDueAt}
        today={today}
        warnDays={REEVAL_WARN_DAYS}
      />
      <DeadlineCell
        date={plan.nextAnnualReviewAt}
        today={today}
        warnDays={REVIEW_WARN_DAYS}
      />
      <span
        className="text-sm"
        style={{
          color: plan.coordinatorName
            ? "var(--shell-ink)"
            : "var(--shell-muted)",
        }}
      >
        {plan.coordinatorName ?? "Unassigned"}
      </span>
    </li>
  );
}

function DeadlineCell({
  date,
  today,
  warnDays,
}: {
  date: string | null;
  today: Date;
  warnDays: number;
}) {
  if (!date) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        —
      </span>
    );
  }
  const days = Math.round(
    (new Date(date).getTime() - today.getTime()) / MS_PER_DAY,
  );
  const isOverdue = days < 0;
  const isWarn = !isOverdue && days <= warnDays;
  const color = isOverdue
    ? "#a8362f"
    : isWarn
      ? "#7a5a17"
      : "var(--shell-muted)";
  return (
    <span
      className="font-mono text-xs tabular-nums"
      style={{ color }}
    >
      {date}
      {(isOverdue || isWarn) && (
        <span
          className="ml-1 font-sans text-[10px] uppercase tracking-[0.06em]"
        >
          {isOverdue ? `+${Math.abs(days)}d` : `in ${days}d`}
        </span>
      )}
    </span>
  );
}

function isWithinDays(
  date: string | null,
  today: Date,
  windowDays: number,
): boolean {
  if (!date) return false;
  const days = Math.round(
    (new Date(date).getTime() - today.getTime()) / MS_PER_DAY,
  );
  return days <= windowDays;
}
