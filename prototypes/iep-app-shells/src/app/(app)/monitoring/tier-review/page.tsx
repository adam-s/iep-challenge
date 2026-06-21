// Tier-review board — the "Optimize Clinical Process" room in the
// translated Dalfin stepper. After data is collected and trends are
// read, the team has to actually *decide*: continue the current plan,
// add intervention intensity, step a student back to general supports,
// or move toward re-evaluation. This surface is the ceremony for that
// decision — one card per student who needs a call, with the data the
// team needs to make it.

import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Clock,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { MiniSparkline } from "@/components/charts/sparkline";
import { monitors, type StudentMonitor } from "@/lib/sample-data";

type Decision = "escalate" | "continue" | "step-down" | "evaluate";

type RecommendationCard = {
  decision: Decision;
  headline: string;
  rationale: string;
  actions: string[];
};

function PreLiftNote() {
  return (
    <aside
      className="mb-4 rounded-md border px-4 py-3"
      style={{ borderColor: "rgba(94,106,210,0.32)", background: "#fafaff" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Needs before lift
      </div>
      <ul
        className="mt-1 max-w-prose space-y-0.5 text-xs leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        <li>
          · <span style={{ fontWeight: 500 }}>Rights model</span> — RTI team
          edges (intervention specialist, gen-ed teacher, family) need their
          own predicate; this surface is upstream of special-ed eligibility,
          not gated by IS_CASE_MANAGER_OF.
        </li>
        <li>
          · <span style={{ fontWeight: 500 }}>State machine</span> — tier
          transitions (tier-2 → tier-3 → referral) are decisions; each
          decision row needs to emit a typed event the way{" "}
          <span className="font-mono">flag_for_revision</span> does today.
        </li>
      </ul>
    </aside>
  );
}

function recommend(monitor: StudentMonitor): RecommendationCard {
  if (monitor.abnormalCount >= 2 && monitor.serviceTier !== "III") {
    return {
      decision: "evaluate",
      headline: "Move toward a re-evaluation.",
      rationale:
        "Multiple goals are off-aim and the current plan isn't catching the trend. A re-evaluation lets the team gather fresh data before another plan cycle.",
      actions: [
        "Send consent to re-evaluate",
        "Compile recent probe + behavior data",
        "Loop the family in on next steps",
      ],
    };
  }
  if (monitor.abnormalCount === 1) {
    return {
      decision: "escalate",
      headline: "Add intensity on the off-aim goal.",
      rationale:
        "One goal has dipped below the aim line for multiple probes. A short, focused intervention often course-corrects before a plan change is needed.",
      actions: [
        "Trial a 15-minute daily block",
        "Re-probe in two weeks",
        "Notify the gen-ed teacher",
      ],
    };
  }
  if (
    monitor.serviceTier !== "I" &&
    monitor.vitals.every((v) => v.tone === "good" || v.tone === "muted") &&
    monitor.daysOnPlan > 200
  ) {
    return {
      decision: "step-down",
      headline: "Consider stepping back to lighter supports.",
      rationale:
        "Goals have held above aim for several weeks. The team can ease back the supplemental block and revisit at the annual review.",
      actions: [
        "Reduce service minutes to half",
        "Keep the probe schedule for two more cycles",
      ],
    };
  }
  return {
    decision: "continue",
    headline: "Hold the plan — gather more data.",
    rationale:
      "Trends are short or stable. Let the current plan run another cycle before any tier change.",
    actions: ["Continue the current probe cadence", "Revisit at the next data day"],
  };
}

const decisionStyle: Record<
  Decision,
  { Icon: typeof ArrowUpRight; tone: string; bg: string; label: string }
> = {
  escalate: { Icon: ArrowUpRight, tone: "#a4423a", bg: "#fdf6f4", label: "Escalate" },
  evaluate: { Icon: AlertTriangle, tone: "#a4423a", bg: "#fdf6f4", label: "Re-evaluate" },
  "step-down": { Icon: ArrowDownRight, tone: "#1f6f44", bg: "#f1f6f3", label: "Step down" },
  continue: { Icon: CircleCheck, tone: "var(--shell-ink)", bg: "#fafafc", label: "Continue" },
};

export default function TierReviewPage() {
  const recommendations = monitors.map((m) => ({ monitor: m, rec: recommend(m) }));
  const counts = recommendations.reduce<Record<Decision, number>>(
    (acc, r) => {
      acc[r.rec.decision] = (acc[r.rec.decision] ?? 0) + 1;
      return acc;
    },
    { escalate: 0, evaluate: 0, "step-down": 0, continue: 0 },
  );

  return (
    <div>
      <PageHeader
        eyebrow="Caseload · Tier review"
        title="The decision room."
        description="One card per student. The data does its job; the team's job is to commit — continue, escalate, step down, or move toward re-evaluation. Decisions made here flow back into the plan."
        actions={
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <RefreshCw size={12} strokeWidth={1.75} />
              Refresh from data
            </button>
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Schedule data day
              <ArrowRight size={12} strokeWidth={2} />
            </button>
          </div>
        }
      />

      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <PreLiftNote />
        {/* Counts strip — one chip per decision band */}
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <DecisionCount decision="escalate" count={counts.escalate} />
          <DecisionCount decision="evaluate" count={counts.evaluate} />
          <DecisionCount decision="step-down" count={counts["step-down"]} />
          <DecisionCount decision="continue" count={counts.continue} />
          <span className="ml-auto text-xs" style={{ color: "var(--shell-muted)" }}>
            <Clock
              size={11}
              strokeWidth={1.75}
              style={{ display: "inline-block", verticalAlign: "-1px" }}
            />{" "}
            Last refreshed at 8:42 am · 12 new probes since the last review
          </span>
        </div>

        {/* Stack of decisions */}
        <ul className="mt-6 space-y-4">
          {recommendations
            // Highest urgency first.
            .sort((a, b) => priority(b.rec.decision) - priority(a.rec.decision))
            .map(({ monitor, rec }) => (
              <li key={monitor.studentId}>
                <DecisionCard monitor={monitor} rec={rec} />
              </li>
            ))}
        </ul>

        <footer
          className="mt-8 flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={12} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
            Recommendations are read off the trend lines. The team always has the final call.
          </span>
          <Link href="/monitoring" className="inline-flex items-center gap-1 font-medium" style={{ color: "var(--shell-accent)" }}>
            Back to the caseload <ArrowRight size={11} strokeWidth={2} />
          </Link>
        </footer>
      </div>
    </div>
  );
}

function priority(d: Decision): number {
  switch (d) {
    case "evaluate":
      return 4;
    case "escalate":
      return 3;
    case "step-down":
      return 2;
    case "continue":
      return 1;
  }
}

function DecisionCount({ decision, count }: { decision: Decision; count: number }) {
  const style = decisionStyle[decision];
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs"
      style={{ background: style.bg, color: style.tone }}
    >
      <style.Icon size={12} strokeWidth={1.75} />
      <span className="font-mono font-medium">{count}</span>
      {style.label}
    </span>
  );
}

function DecisionCard({ monitor, rec }: { monitor: StudentMonitor; rec: RecommendationCard }) {
  const style = decisionStyle[rec.decision];
  const primarySeries = monitor.trajectory[0];
  return (
    <article
      className="grid grid-cols-1 overflow-hidden rounded-lg border bg-white md:grid-cols-[260px_1fr_240px]"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {/* Left rail — who */}
      <div
        className="flex flex-col justify-between gap-3 border-r px-5 py-4"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div>
          <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
            {monitor.caseNumber}
          </div>
          <Link
            href={`/monitoring/${monitor.studentId}`}
            className="mt-0.5 block text-base font-semibold hover:underline"
            style={{ color: "var(--shell-ink)" }}
          >
            {monitor.shortName}
          </Link>
          <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
            {monitor.grade} · Tier {monitor.serviceTier} · {monitor.setting}
          </div>
          <div className="mt-3 text-[11px] leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            On plan {monitor.daysOnPlan} days · need-intensity{" "}
            <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
              {monitor.needIntensity}
            </span>
          </div>
        </div>
        {primarySeries ? (
          <div>
            <div
              className="text-[10px] font-medium uppercase tracking-[0.12em]"
              style={{ color: "var(--shell-muted)" }}
            >
              {primarySeries.label}
            </div>
            <div className="mt-1">
              <MiniSparkline data={primarySeries.data} width={180} height={32} color={primarySeries.color} />
            </div>
            <div className="text-[10px]" style={{ color: "var(--shell-muted)" }}>
              {primarySeries.data[0]} → {primarySeries.data[primarySeries.data.length - 1]}{" "}
              {primarySeries.unit}
            </div>
          </div>
        ) : null}
      </div>

      {/* Middle — what the data is saying */}
      <div className="px-5 py-4">
        <div
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{ background: style.bg, color: style.tone }}
        >
          <style.Icon size={11} strokeWidth={1.75} />
          {style.label}
        </div>
        <h3
          className="mt-2 text-base font-semibold leading-snug"
          style={{ color: "var(--shell-ink)" }}
        >
          {rec.headline}
        </h3>
        <p
          className="mt-2 max-w-prose text-sm leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {rec.rationale}
        </p>
        <ul className="mt-3 space-y-1.5">
          {rec.actions.map((a) => (
            <li
              key={a}
              className="flex items-start gap-2 text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              <span
                aria-hidden
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: style.tone }}
              />
              {a}
            </li>
          ))}
        </ul>
      </div>

      {/* Right rail — commit */}
      <div
        className="flex flex-col justify-between gap-3 border-l px-5 py-4"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div className="space-y-2">
          {(["escalate", "continue", "step-down", "evaluate"] as Decision[]).map((d) => {
            const s = decisionStyle[d];
            const isRecommended = d === rec.decision;
            return (
              <button
                key={d}
                className="flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors"
                style={{
                  borderColor: isRecommended ? s.tone : "var(--shell-hairline)",
                  background: isRecommended ? s.bg : "#ffffff",
                  color: isRecommended ? s.tone : "var(--shell-ink)",
                  fontWeight: isRecommended ? 500 : 400,
                }}
              >
                <s.Icon size={12} strokeWidth={1.75} />
                {s.label}
                {isRecommended ? (
                  <span
                    className="ml-auto text-[9px] uppercase tracking-[0.12em]"
                    style={{ color: s.tone, opacity: 0.7 }}
                  >
                    Suggested
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="text-[10px]" style={{ color: "var(--shell-muted)" }}>
          Choose, then add a note. Decision flows into the plan log.
        </div>
      </div>
    </article>
  );
}
