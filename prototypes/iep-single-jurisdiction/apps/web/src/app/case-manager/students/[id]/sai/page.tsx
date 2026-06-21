import {
  SAI_ASSESSMENTS,
  SAI_MINIMUM_TOTAL_HOURS,
  SAI_MODALITIES,
  isSaiPlanReady,
  listSaiPlanGaps,
} from "@iep/domain/sai";
import { ArrowLeft, Compass, LayoutGrid } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../../components/shell/scope-refusal";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";
import { SaiPlanForm } from "./form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function SaiPlanPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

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
        attemptedSurface="supplemental accelerated instruction plan"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const iepId = iepRows[0]?.iep.id ?? null;
  const state = iepId
    ? ((await services.saiPlan.getForIep(services.db, iepId)) ?? null)
    : null;

  const gaps = listSaiPlanGaps(state);
  const ready = isSaiPlanReady(state);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Supplemental Accelerated Instruction"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-032 · HB 4545 / TEC §28.0211 — the team acts as the Accelerated Learning Committee after a STAAR/EOC failure."
        actions={
          <a
            href={`/case-manager/students/${studentId}`}
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to student
          </a>
        }
      />
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <Compass size={11} strokeWidth={1.75} />
            OBL-032 · SAI plan readiness
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Plan must meet the nine HB 4545 structural requirements.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Per TEC §28.0211(a-1)(a-4)(f-1)(i) and the TEA Model
            Individualized Education Program (IEP) Form Section XXVI, the
            SAI plan must deliver targeted TEKS-aligned
            instruction in addition to normal instruction, for no less
            than {SAI_MINIMUM_TOTAL_HOURS} hours per failed subject, in
            1-on-1 or small-group (≤3) format, by a trained instructor
            using supplemental materials, on a schedule that does not
            displace foundation curriculum, enrichment curriculum, or
            recess — and a copy must be delivered to the parent or
            guardian.
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Chip
              label="Plan"
              value={ready ? "ready" : `${gaps.length} gap${gaps.length === 1 ? "" : "s"}`}
              tone={ready ? "ok" : "warn"}
            />
            <Chip
              label="Minimum hours"
              value={`${SAI_MINIMUM_TOTAL_HOURS} per failed subject`}
              tone="info"
            />
            <Chip
              label="Group size"
              value="≤ 3 students (small group)"
              tone="info"
            />
          </div>
          {gaps.length > 0 && state ? (
            <ul
              className="mt-4 space-y-1 rounded-md border px-4 py-3 text-xs"
              style={{
                borderColor: "rgba(122,90,23,0.32)",
                background: "#fdf9ec",
                color: "#7a5a17",
              }}
            >
              {gaps.map((g) => (
                <li key={g.code}>· {g.label}</li>
              ))}
            </ul>
          ) : null}
        </section>

        {iepId ? (
          <SaiPlanForm
            iepId={iepId}
            studentId={studentId}
            initial={state}
            assessments={SAI_ASSESSMENTS.map((a) => ({
              key: a.key,
              label: a.label,
              needsGradeLevel: a.needsGradeLevel,
            }))}
            modalities={SAI_MODALITIES.map((m) => ({
              key: m.key,
              label: m.label,
            }))}
          />
        ) : (
          <p
            className="mt-6 rounded-md border px-4 py-3 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            No plan on file yet — the SAI plan attaches to the student's
            plan.
          </p>
        )}
      </div>
    </AppShell>
  );
}

function Chip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ok" | "warn" | "info";
}) {
  const palette = (() => {
    switch (tone) {
      case "ok":
        return { bg: "#eaf7f0", fg: "#1f6b3a" };
      case "warn":
        return { bg: "#fbf3e0", fg: "#7a5a17" };
      default:
        return { bg: "#eef0fb", fg: "var(--shell-accent)" as string };
    }
  })();
  return (
    <div className="flex items-baseline gap-2">
      <span
        className="text-[11px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      <span
        className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ background: palette.bg, color: palette.fg }}
      >
        {value}
      </span>
    </div>
  );
}
