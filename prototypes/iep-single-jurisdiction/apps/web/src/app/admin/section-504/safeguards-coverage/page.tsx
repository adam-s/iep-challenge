import {
  SECTION_504_SAFEGUARDS_MILESTONES,
  type Section504SafeguardsMilestoneKey,
  type Section504SafeguardsState,
} from "@iep/domain/section504";
import { DisclosureCard } from "@iep/ui";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

// District-wide safeguards-notice coverage under the federal §504
// procedural-safeguards rule. One row per §504 plan, one column per
// milestone. The admin reads it to spot any §504 decision that
// happened without the notice arriving first.

export default async function SafeguardsCoveragePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const registry = await services.section504.listForRegistry(services.db, {});

  const plans = await Promise.all(
    registry.map(async (r) => {
      const plan = await services.section504.get(services.db, r.id);
      const state =
        ((plan?.metadata as Record<string, unknown> | undefined)
          ?.safeguardsNotices as Section504SafeguardsState | undefined) ?? null;
      return {
        id: r.id,
        studentName: r.studentName,
        state,
      };
    }),
  );

  const totalsByMilestone = SECTION_504_SAFEGUARDS_MILESTONES.map(
    (m) =>
      plans.filter(
        (p) =>
          p.state?.notices?.[m.key as Section504SafeguardsMilestoneKey]
            ?.deliveredAt,
      ).length,
  );

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · §504 safeguards"
        title="Did the notice arrive before the decision?"
        description="Per-milestone delivery of the federal §504 safeguards notice across every §504 plan in the district."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip totals={totalsByMilestone} denom={plans.length} />
        <Table plans={plans} totals={totalsByMilestone} />
        <div className="mt-6">
          <DisclosureCard
            audience="admin"
            headline="Safeguards-notice delivery — regulatory basis"
            summary="The notice must arrive at every §504 decision point — identification, evaluation, placement, periodic reevaluation, and exit — before the decision is final."
            citation={{
              ref: "34 CFR §104.35-104.36 · OBL-067",
              text: "34 CFR §104.36 — the local education agency (LEA) must establish and implement procedural safeguards (notice, opportunity to examine records, impartial hearing with right to representation, review procedure) and the safeguards notice must be delivered at every §504 decision: identification, evaluation, placement, periodic reevaluation (§104.35(d)), and exit. Texas distinction: the §504 impartial hearing officer is district-level, not the State Office of Administrative Hearings (SOAH); SOAH handles Individuals with Disabilities Education Act (IDEA) due process.",
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}

function SummaryStrip({
  totals,
  denom,
}: {
  totals: number[];
  denom: number;
}) {
  return (
    <section className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-5">
      {SECTION_504_SAFEGUARDS_MILESTONES.map((m, i) => {
        const n = totals[i] ?? 0;
        const pct = denom > 0 ? Math.round((n / denom) * 100) : 0;
        const tone = pct === 100 ? "ok" : pct >= 50 ? "warn" : "danger";
        const palette = tone === "ok"
          ? { bg: "#eaf7f0", fg: "#1f6b3a" }
          : tone === "warn"
            ? { bg: "#fbf3e0", fg: "#7a5a17" }
            : { bg: "#fbe7e7", fg: "#a13434" };
        return (
          <article
            key={m.key}
            className="rounded-lg border bg-white p-4"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              <ShieldCheck size={11} strokeWidth={1.75} />
              {m.label}
            </div>
            <div
              className="mt-3 font-mono text-2xl tabular-nums tracking-tight"
              style={{ color: "var(--shell-ink)" }}
            >
              {n}/{denom}
            </div>
            <div
              className="mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
              style={{ background: palette.bg, color: palette.fg }}
            >
              {pct}% delivered
            </div>
          </article>
        );
      })}
    </section>
  );
}

function Table({
  plans,
  totals,
}: {
  plans: Array<{
    id: string;
    studentName: string;
    state: Section504SafeguardsState | null;
  }>;
  totals: number[];
}) {
  return (
    <section
      className="mt-6 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <table className="w-full text-left text-sm">
        <thead
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ background: "#f7f7fa", color: "var(--shell-muted)" }}
        >
          <tr>
            <th className="px-4 py-2.5">§504 plan</th>
            {SECTION_504_SAFEGUARDS_MILESTONES.map((m) => (
              <th key={m.key} className="px-4 py-2.5">
                {m.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plans.length === 0 ? (
            <tr>
              <td
                colSpan={SECTION_504_SAFEGUARDS_MILESTONES.length + 1}
                className="px-4 py-4 text-xs italic"
                style={{ color: "var(--shell-muted)" }}
              >
                No §504 plans in the registry.
              </td>
            </tr>
          ) : (
            plans.map((p) => (
              <tr
                key={p.id}
                className="border-t"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <td className="px-4 py-3">
                  <a
                    href={`/admin/section-504/${p.id}`}
                    className="text-sm font-medium hover:underline"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {p.studentName}
                  </a>
                </td>
                {SECTION_504_SAFEGUARDS_MILESTONES.map((m) => {
                  const delivery =
                    p.state?.notices?.[
                      m.key as Section504SafeguardsMilestoneKey
                    ];
                  return (
                    <td key={m.key} className="px-4 py-3">
                      <DeliveryCell delivery={delivery} planId={p.id} />
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
        {plans.length > 0 ? (
          <tfoot
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ background: "#f7f7fa", color: "var(--shell-muted)" }}
          >
            <tr>
              <th className="px-4 py-2.5 text-left">District total</th>
              {SECTION_504_SAFEGUARDS_MILESTONES.map((m, i) => (
                <th key={m.key} className="px-4 py-2.5">
                  <span className="font-mono tabular-nums">
                    {totals[i] ?? 0}/{plans.length}
                  </span>
                </th>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </section>
  );
}

function DeliveryCell({
  delivery,
  planId,
}: {
  delivery: { deliveredAt: string } | undefined;
  planId: string;
}) {
  if (delivery?.deliveredAt) {
    return (
      <a
        href={`/admin/section-504/${planId}`}
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        ✓ {delivery.deliveredAt.slice(0, 10)}
      </a>
    );
  }
  return (
    <a
      href={`/admin/section-504/${planId}`}
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: "#fbf3e0", color: "#7a5a17" }}
    >
      · Not delivered
    </a>
  );
}

