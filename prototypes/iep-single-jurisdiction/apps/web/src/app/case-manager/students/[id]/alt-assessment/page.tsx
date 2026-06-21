import {
  ALT_ASSESSMENT_CONTENT_AREAS,
  type AltAssessmentContentAreaKey,
  type AltAssessmentState,
  countAltAssessmentDecisions,
} from "@iep/domain/alt-assessment";
import { ArrowLeft, ClipboardCheck, LayoutGrid } from "lucide-react";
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
import { AltAssessmentForm } from "./form";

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

export default async function AltAssessmentPage({ params }: RouteParams) {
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
        attemptedSurface="alternate-assessment justification"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const iepId = iepRows[0]?.iep.id ?? null;
  const state = iepId
    ? ((await services.altAssessment.getForIep(services.db, iepId)) ?? null)
    : null;

  const counts = countAltAssessmentDecisions(state);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Alternate assessment"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-029 + OBL-034 · §300.320(a)(6)(ii) + TEA Model Form Section IX — per-content-area participation, three-field justification, and accommodations detail."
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
            <ClipboardCheck size={11} strokeWidth={1.75} />
            OBL-029 · State assessment participation
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Record participation for each content area.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            For each STAAR area, choose general, alternate, or
            not-participating. Per TEA <em>Technical Assistance:
            Individualized Education Program (IEP) Development</em>
            (July 2020) p. 26, this decision is per content area — a STAAR
            Alt-2 selection in math does not justify alternate
            participation in reading.
            <br />
            Selecting <em>alternate</em> opens the two required justification
            fields (federal {`§300.320(a)(6)(ii)(A)+(B)`}); emergent
            bilingual students add a joint statement from the team and
            the Language Proficiency Assessment Committee.
          </p>
          <CountsRow
            recorded={counts.recorded}
            alternate={counts.alternate}
            unjustified={counts.unjustifiedAlternate}
          />
        </section>

        {iepId ? (
          <AltAssessmentForm
            iepId={iepId}
            studentId={studentId}
            initial={state}
            areas={ALT_ASSESSMENT_CONTENT_AREAS.map((a) => ({
              key: a.key as AltAssessmentContentAreaKey,
              label: a.label,
              stateAssessmentLabel: a.stateAssessmentLabel,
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
            No plan on file yet — the alternate-assessment decision
            attaches to the student's plan.
          </p>
        )}
      </div>
    </AppShell>
  );
}

function CountsRow({
  recorded,
  alternate,
  unjustified,
}: {
  recorded: number;
  alternate: number;
  unjustified: number;
}) {
  const total = ALT_ASSESSMENT_CONTENT_AREAS.length;
  return (
    <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
      <Chip label="Recorded" value={`${recorded}/${total}`} tone={recorded === total ? "ok" : "warn"} />
      <Chip label="On alternate" value={`${alternate}`} tone={alternate > 0 ? "info" : "neutral"} />
      <Chip
        label="Missing justification"
        value={`${unjustified}`}
        tone={unjustified > 0 ? "warn" : "ok"}
      />
    </div>
  );
}

function Chip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ok" | "warn" | "info" | "neutral";
}) {
  const palette = (() => {
    switch (tone) {
      case "ok":
        return { bg: "#eaf7f0", fg: "#1f6b3a" };
      case "warn":
        return { bg: "#fbf3e0", fg: "#7a5a17" };
      case "info":
        return { bg: "#eef0fb", fg: "var(--shell-accent)" };
      default:
        return { bg: "#f0f0f3", fg: "var(--shell-muted)" };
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
        className="rounded-md px-2 py-0.5 text-[11px] font-mono font-medium tabular-nums"
        style={{ background: palette.bg, color: palette.fg as string }}
      >
        {value}
      </span>
    </div>
  );
}
