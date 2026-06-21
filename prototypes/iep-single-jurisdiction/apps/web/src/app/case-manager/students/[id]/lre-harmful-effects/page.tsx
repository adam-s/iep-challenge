import {
  HARMFUL_EFFECT_CATEGORIES_SERVICE,
  HARMFUL_EFFECT_CATEGORIES_STUDENT,
  countSpecificEffects,
  isAnalysisSpecific,
} from "@iep/domain/lre";
import { ArrowLeft, LayoutGrid, Scale } from "lucide-react";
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
import { LREHarmfulEffectsForm } from "./form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/case-manager", label: "Caseload", icon: LayoutGrid },
    ],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function LREHarmfulEffectsPage({ params }: RouteParams) {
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
        attemptedSurface="LRE harmful-effects analysis"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const iepId = iepRows[0]?.iep.id ?? null;
  const state = iepId
    ? ((await services.lreHarmfulEffects.getForIep(services.db, iepId)) ??
      null)
    : null;

  const counts = countSpecificEffects(state);
  const specific = isAnalysisSpecific(state);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · LRE harmful-effects analysis"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-027 · 34 CFR §300.116(d) — specific content required, not boilerplate."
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
            <Scale size={11} strokeWidth={1.75} />
            OBL-027 · Specific potential effects, not boilerplate
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            What did the team consider before removing this student from
            general education?
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Per TEA <em>Technical Assistance: Individualized Education
            Program (IEP) Development</em> (July 2020) p. 24, "a statement
            that 'the ARD committee reviewed
            potential harmful effects' is NOT sufficient documentation
            unless the ARD committee has described the specific potential
            harmful effects that were discussed." List each effect on its
            own line; the description must carry the case-specific detail
            (≥ 12 characters).
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Chip
              label="Effects on student"
              value={`${counts.studentSpecific} specific`}
              tone={counts.studentSpecific >= 1 ? "ok" : "warn"}
            />
            <Chip
              label="Effects on service quality"
              value={`${counts.serviceSpecific} specific`}
              tone={counts.serviceSpecific >= 1 ? "ok" : "warn"}
            />
            <Chip
              label="Analysis"
              value={specific ? "specific" : "boilerplate / missing"}
              tone={specific ? "ok" : "warn"}
            />
          </div>
        </section>

        {iepId ? (
          <LREHarmfulEffectsForm
            iepId={iepId}
            studentId={studentId}
            initial={state}
            studentCategories={HARMFUL_EFFECT_CATEGORIES_STUDENT.map((c) => ({
              key: c.key,
              label: c.label,
              helper: c.helper,
            }))}
            serviceCategories={HARMFUL_EFFECT_CATEGORIES_SERVICE.map((c) => ({
              key: c.key,
              label: c.label,
              helper: c.helper,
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
            No plan on file yet — the harmful-effects analysis attaches
            to the student's plan.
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
  tone: "ok" | "warn";
}) {
  const palette = tone === "ok"
    ? { bg: "#eaf7f0", fg: "#1f6b3a" }
    : { bg: "#fbf3e0", fg: "#7a5a17" };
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
