import {
  PROHIBITED_SERVICE_BASES,
  countBasisAcknowledged,
  isAttestationComplete,
} from "@iep/domain/service-basis";
import { ArrowLeft, LayoutGrid, ShieldAlert } from "lucide-react";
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
import { ServiceBasisForm } from "./form";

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

export default async function ServiceBasisPage({ params }: RouteParams) {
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
        attemptedSurface="service-basis attestation"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const iepId = iepRows[0]?.iep.id ?? null;
  const state = iepId
    ? ((await services.serviceBasis.getForIep(services.db, iepId)) ?? null)
    : null;

  const ackCount = countBasisAcknowledged(state);
  const complete = isAttestationComplete(state);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Service-basis attestation"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-022 · 34 CFR §300.116 / §300.324 — services follow the child, not the system."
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
            <ShieldAlert size={11} strokeWidth={1.75} />
            OBL-022 · Individualization, not configuration
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Affirm that services follow this student's needs.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Per TEA <em>Technical Assistance: Individualized Education
            Program (IEP) Development</em> (July 2020) p. 17, service and
            program decisions must be based on the individual student's
            abilities and needs — not on five prohibited bases. The team
            affirms each below and records the individualization rationale
            that did drive the decisions.
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Chip
              label="Bases acknowledged"
              value={`${ackCount}/${PROHIBITED_SERVICE_BASES.length}`}
              tone={
                ackCount === PROHIBITED_SERVICE_BASES.length ? "ok" : "warn"
              }
            />
            <Chip
              label="Rationale"
              value={state?.individualizationRationale?.trim() ? "saved" : "missing"}
              tone={state?.individualizationRationale?.trim() ? "ok" : "warn"}
            />
            <Chip
              label="Attestation"
              value={complete ? "complete" : "incomplete"}
              tone={complete ? "ok" : "warn"}
            />
          </div>
        </section>

        {iepId ? (
          <ServiceBasisForm
            iepId={iepId}
            studentId={studentId}
            initial={state}
            bases={PROHIBITED_SERVICE_BASES.map((b) => ({
              key: b.key,
              label: b.label,
              helper: b.helper,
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
            No plan on file yet — the service-basis attestation attaches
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
