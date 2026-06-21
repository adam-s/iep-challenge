import { countAltAssessmentDecisions } from "@iep/domain/alt-assessment";
import { isAnalysisSpecific } from "@iep/domain/lre";
import { isSaiPlanReady } from "@iep/domain/sai";
import { isAttestationComplete } from "@iep/domain/service-basis";
import { DisclosureCard } from "@iep/ui";
import { ClipboardList } from "lucide-react";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// District-wide completeness view across the four ieps.metadata
// surfaces shipped this iteration cluster. The admin reads it to see
// which children's IEPs haven't yet absorbed the team's discussion on
// the relevant federal/Texas obligations. Each cell links straight to
// the surface where the work happens.

interface CompletenessCell {
  ok: boolean;
  label: string;
  href: string;
  oblCode: string;
}

interface CompletenessRow {
  studentId: string;
  studentName: string;
  iepId: string | null;
  cells: CompletenessCell[];
}

const COLUMNS = [
  { key: "alt_assessment", label: "Alt-assessment", oblCode: "OBL-029 / 034" },
  { key: "service_basis", label: "Service basis", oblCode: "OBL-022" },
  { key: "lre_harmful_effects", label: "Placement harmful-effects", oblCode: "OBL-027" },
  { key: "sai", label: "Accelerated-instruction plan", oblCode: "OBL-032" },
] as const;

export default async function IepCompletenessPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();

  // District scope for administrators: every student with an IEP.
  const allStudents = await services.students.listStudents(services.db);
  const studentIds = allStudents.map((s) => s.id);
  const iepRows = await services.ieps.listForStudents(services.db, studentIds);

  const iepByStudent = new Map<string, string>();
  for (const r of iepRows) iepByStudent.set(r.iep.studentId, r.iep.id);

  const rows: CompletenessRow[] = await Promise.all(
    allStudents
      .filter((s) => iepByStudent.has(s.id))
      .map(async (s): Promise<CompletenessRow> => {
        const iepId = iepByStudent.get(s.id) ?? null;
        const [altAssessment, serviceBasis, lre, sai] = iepId
          ? await Promise.all([
              services.altAssessment.getForIep(services.db, iepId),
              services.serviceBasis.getForIep(services.db, iepId),
              services.lreHarmfulEffects.getForIep(services.db, iepId),
              services.saiPlan.getForIep(services.db, iepId),
            ])
          : [null, null, null, null];

        const altCounts = countAltAssessmentDecisions(altAssessment ?? null);
        const altOk = altCounts.recorded === 5 && altCounts.unjustifiedAlternate === 0;

        return {
          studentId: s.id,
          studentName: `${s.givenName} ${s.familyName}`.trim(),
          iepId,
          cells: [
            {
              ok: altOk,
              label: altCounts.recorded === 0
                ? "not started"
                : `${altCounts.recorded}/5 recorded${altCounts.unjustifiedAlternate ? ` · ${altCounts.unjustifiedAlternate} alt unjustified` : ""}`,
              href: `/case-manager/students/${s.id}/alt-assessment`,
              oblCode: COLUMNS[0].oblCode,
            },
            {
              ok: isAttestationComplete(serviceBasis ?? null),
              label: serviceBasis ? "attested" : "not started",
              href: `/case-manager/students/${s.id}/service-basis`,
              oblCode: COLUMNS[1].oblCode,
            },
            {
              ok: isAnalysisSpecific(lre ?? null),
              label: lre ? "recorded" : "not started",
              href: `/case-manager/students/${s.id}/lre-harmful-effects`,
              oblCode: COLUMNS[2].oblCode,
            },
            {
              ok: isSaiPlanReady(sai ?? null),
              label: sai ? "plan on file" : "not triggered / not started",
              href: `/case-manager/students/${s.id}/sai`,
              oblCode: COLUMNS[3].oblCode,
            },
          ],
        };
      }),
  );

  const totals = COLUMNS.map((_, i) => rows.filter((r) => r.cells[i].ok).length);
  const denom = rows.length;

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Plan completeness"
        title="Which plans have absorbed the team's discussion?"
        description="One row per student with an individualized education program (IEP). Each cell is a structured-decision surface; click through to where the work happens."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip totals={totals} denom={denom} />
        <Table rows={rows} totals={totals} denom={denom} />
        <RegulationDisclosure />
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
    <section className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
      {COLUMNS.map((c, i) => {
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
            key={c.key}
            className="rounded-lg border bg-white p-4"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              <ClipboardList size={11} strokeWidth={1.75} />
              {c.label}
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
              {pct}% complete · {c.oblCode}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function Table({
  rows,
  totals,
  denom,
}: {
  rows: CompletenessRow[];
  totals: number[];
  denom: number;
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
            <th className="px-4 py-2.5">Student</th>
            {COLUMNS.map((c) => (
              <th key={c.key} className="px-4 py-2.5">
                {c.label}
                <div
                  className="font-mono text-[10px] normal-case"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {c.oblCode}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={COLUMNS.length + 1}
                className="px-4 py-4 text-xs italic"
                style={{ color: "var(--shell-muted)" }}
              >
                No students with plans on file.
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr
                key={r.studentId}
                className="border-t"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <td className="px-4 py-3">
                  <a
                    href={`/case-manager/students/${r.studentId}`}
                    className="text-sm font-medium hover:underline"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {r.studentName}
                  </a>
                </td>
                {r.cells.map((cell, i) => (
                  <td key={i} className="px-4 py-3">
                    <a
                      href={cell.href}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
                      style={{
                        background: cell.ok ? "#eaf7f0" : "#fbf3e0",
                        color: cell.ok ? "#1f6b3a" : "#7a5a17",
                      }}
                    >
                      {cell.ok ? "✓" : "·"} {cell.label}
                    </a>
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {denom > 0 ? (
          <tfoot
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ background: "#f7f7fa", color: "var(--shell-muted)" }}
          >
            <tr>
              <th className="px-4 py-2.5 text-left">District total</th>
              {COLUMNS.map((c, i) => (
                <th key={c.key} className="px-4 py-2.5">
                  <span className="font-mono tabular-nums">
                    {totals[i] ?? 0}/{denom}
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

function RegulationDisclosure() {
  return (
    <section
      className="mt-6 rounded-lg border p-4"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "var(--shell-canvas)",
      }}
    >
      <h4
        className="text-[11px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        What each column tracks
      </h4>
      <ul
        className="mt-2 space-y-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        <li>
          <strong>Alt-assessment</strong> — per-content-area participation
          + 3-field justification + Section IX accommodations detail.
        </li>
        <li>
          <strong>Service basis</strong> — individualization rationale +
          5-factor prohibited-basis attestation (see TEA Plan Development
          p. 17).
        </li>
        <li>
          <strong>Placement harmful-effects</strong> — least-restrictive-environment
          per-side specific effects, no boilerplate (see TEA Plan Development p. 24).
        </li>
        <li>
          <strong>Accelerated-instruction plan</strong> — HB 4545 Supplemental
          Accelerated Instruction plan. Only triggered after STAAR/EOC failure.
        </li>
      </ul>
      <div className="mt-3 space-y-2">
        <DisclosureCard
          audience="admin"
          headline="Alt-assessment — regulatory basis"
          citation={{
            ref: "34 CFR §300.320(a)(6)(ii) + 19 TAC §89.1055 / OBL-029 / OBL-034",
            text: "Per-content-area participation plus 3-field justification (34 CFR §300.320(a)(6)(ii)) plus Section IX accommodations detail (19 TAC §89.1055).",
          }}
        />
        <DisclosureCard
          audience="admin"
          headline="Service basis — regulatory basis"
          citation={{
            ref: "34 CFR §300.116 + §300.324 / OBL-022",
            text: "Individualization rationale plus 5-factor prohibited-basis attestation (34 CFR §300.116 / §300.324; TEA IEP Development p. 17).",
          }}
        />
        <DisclosureCard
          audience="admin"
          headline="Placement harmful-effects — regulatory basis"
          citation={{
            ref: "34 CFR §300.116(d) / OBL-027",
            text: "Per-side specific effects, no boilerplate (34 CFR §300.116(d); TEA IEP Development p. 24).",
          }}
        />
        <DisclosureCard
          audience="admin"
          headline="Accelerated-instruction plan — regulatory basis"
          citation={{
            ref: "TEC §28.0211(a-1)(a-4)(f-1)(i) + 19 TAC §104.1001(f)(5) / OBL-032",
            text: "HB 4545 Supplemental Accelerated Instruction plan (TEC §28.0211(a-1)(a-4)(f-1)(i); 19 TAC §104.1001(f)(5)). Only triggered after STAAR/EOC failure.",
          }}
        />
      </div>
    </section>
  );
}
