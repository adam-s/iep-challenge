import type { ARDState } from "@iep/domain/machines";
import { Users } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// District-wide students directory. One row per student with their
// plan posture at a glance: IEP version + ARD state, §504 plan
// presence, current evaluation state (in flight vs eligibility-
// determined). Admin reads it to spot anyone in the district who
// doesn't yet have a plan or whose state machine has been stuck.

interface StudentRow {
  id: string;
  name: string;
  grade: string | null;
  iepVersionNumber: number | null;
  ardState: ARDState | null;
  hasSection504: boolean;
  evalState: string | null;
}

export default async function AdminStudentsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const students = await services.students.listStudents(services.db);
  const studentIds = students.map((s) => s.id);

  const [iepRows, registry, evals] = await Promise.all([
    studentIds.length
      ? services.ieps.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    services.section504.listForRegistry(services.db, { studentIds }),
    studentIds.length
      ? services.evaluations.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
  ]);

  const iepByStudent = new Map<
    string,
    { versionNumber: number; ardState: ARDState }
  >();
  for (const r of iepRows) {
    iepByStudent.set(r.iep.studentId, {
      versionNumber: r.version.versionNumber,
      ardState: services.ard.machine.getState(
        r.version.currentSnapshot,
      ) as ARDState,
    });
  }
  const has504 = new Set(registry.map((r) => r.studentId));

  // Most recent evaluation per student.
  const latestEvalByStudent = new Map<string, string>();
  for (const e of evals) {
    if (!latestEvalByStudent.has(e.studentId)) {
      latestEvalByStudent.set(e.studentId, e.state);
    }
  }

  const rows: StudentRow[] = students
    .map((s) => ({
      id: s.id,
      name: `${s.givenName} ${s.familyName}`.trim(),
      grade: s.grade ?? null,
      iepVersionNumber: iepByStudent.get(s.id)?.versionNumber ?? null,
      ardState: iepByStudent.get(s.id)?.ardState ?? null,
      hasSection504: has504.has(s.id),
      evalState: latestEvalByStudent.get(s.id) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const counts = {
    total: rows.length,
    withIep: rows.filter((r) => r.iepVersionNumber !== null).length,
    with504: rows.filter((r) => r.hasSection504).length,
    withEval: rows.filter((r) => r.evalState !== null).length,
    noPlan: rows.filter((r) => !r.iepVersionNumber && !r.hasSection504).length,
  };

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Students"
        title="Every child in the district."
        description={`${counts.total} total · ${counts.withIep} on an individualized education program · ${counts.with504} on a §504 plan · ${counts.noPlan} with no plan and no active evaluation.`}
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip counts={counts} />
        {rows.length === 0 ? (
          <div className="mt-6">
            <EmptyRow label="No students on file." />
          </div>
        ) : (
          <Table rows={rows} />
        )}
      </div>
    </AppShell>
  );
}

function SummaryStrip({
  counts,
}: {
  counts: {
    total: number;
    withIep: number;
    with504: number;
    withEval: number;
    noPlan: number;
  };
}) {
  const cells = [
    { label: "Total", value: counts.total, tone: "ok" as const },
    { label: "Plan active (IEP)", value: counts.withIep, tone: "ok" as const },
    { label: "§504 plan", value: counts.with504, tone: "ok" as const },
    { label: "Eval on file", value: counts.withEval, tone: "info" as const },
    {
      label: "No plan / no eval",
      value: counts.noPlan,
      tone: counts.noPlan > 0 ? "warn" : ("ok" as const),
    },
  ];
  return (
    <section className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-5">
      {cells.map((c) => {
        const palette = c.tone === "warn"
          ? { bg: "#fbf3e0", fg: "#7a5a17" }
          : c.tone === "info"
            ? { bg: "#eef0fb", fg: "var(--shell-accent)" as string }
            : { bg: "#eaf7f0", fg: "#1f6b3a" };
        return (
          <article
            key={c.label}
            className="rounded-lg border bg-white p-4"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              <Users size={11} strokeWidth={1.75} />
              {c.label}
            </div>
            <div
              className="mt-3 inline-flex items-center gap-2 rounded-md px-2 py-0.5 font-mono text-xl tabular-nums tracking-tight"
              style={{ background: palette.bg, color: palette.fg }}
            >
              {c.value}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function Table({ rows }: { rows: StudentRow[] }) {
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
            <th className="px-4 py-2.5">Grade</th>
            <th className="px-4 py-2.5">Plan</th>
            <th className="px-4 py-2.5">Meeting state</th>
            <th className="px-4 py-2.5">§504</th>
            <th className="px-4 py-2.5">Evaluation</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className="border-t"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <td className="px-4 py-3">
                <Link
                  href={`/case-manager/students/${r.id}`}
                  className="text-sm font-medium hover:underline"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {r.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-xs" style={{ color: "var(--shell-muted)" }}>
                {r.grade ?? "—"}
              </td>
              <td className="px-4 py-3">
                {r.iepVersionNumber !== null ? (
                  <span
                    className="rounded-md px-2 py-0.5 font-mono text-[11px] tabular-nums"
                    style={{ background: "#eaf7f0", color: "#1f6b3a" }}
                  >
                    v{r.iepVersionNumber}
                  </span>
                ) : (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ background: "#f0f0f3", color: "var(--shell-muted)" }}
                  >
                    —
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                {r.ardState ? (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{
                      background: "#eef0fb",
                      color: "var(--shell-accent)",
                    }}
                  >
                    {r.ardState.replaceAll("_", " ")}
                  </span>
                ) : (
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    —
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                {r.hasSection504 ? (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ background: "#eaf7f0", color: "#1f6b3a" }}
                  >
                    on file
                  </span>
                ) : (
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    —
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                {r.evalState ? (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{
                      background:
                        r.evalState === "eligibility_determined"
                          ? "#eaf7f0"
                          : "#fbf3e0",
                      color:
                        r.evalState === "eligibility_determined"
                          ? "#1f6b3a"
                          : "#7a5a17",
                    }}
                  >
                    {r.evalState.replaceAll("_", " ")}
                  </span>
                ) : (
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    —
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
