import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";
import { specialistNav as nav } from "../../../../../lib/specialist-nav";
import { ReedForm, type ReedDefaults } from "./reed-form";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function ReedPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator", "case_manager"]);

  const { id: evaluationId } = await params;
  const services = await getServices();

  const evaluation = await services.evaluations.get(services.db, evaluationId);
  if (!evaluation) notFound();

  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(evaluation.studentId)) notFound();

  const student = await services.students.getStudent(
    services.db,
    evaluation.studentId,
  );
  if (!student) notFound();

  const existing = await services.evaluations.getReedForEvaluation(
    services.db,
    evaluationId,
  );

  // Hydrate defaults from any existing REED row. Attendees come back as a
  // typed array of {displayName, role?}; flatten them into the textarea
  // shape the form expects.
  const attendeesArr = Array.isArray(existing?.attendees)
    ? (existing!.attendees as Array<{ displayName: string; role?: string }>)
    : [];
  const attendeesText = attendeesArr
    .map((a) => (a.role ? `${a.displayName}, ${a.role}` : a.displayName))
    .join("\n");

  const meta =
    (existing?.metadata as
      | { evaluationAreas?: ReedDefaults["areas"] }
      | null
      | undefined) ?? null;

  const defaults: ReedDefaults = {
    conductedAt: existing?.conductedAt ?? null,
    parentInformedAt: existing?.parentInformedOfRightToRequestAt ?? null,
    rationale: existing?.rationale ?? null,
    attendeesText,
    areas: meta?.evaluationAreas ?? null,
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`Specialist · ${existing ? "Edit REED" : "Capture REED"}`}
        title={`${student.givenName} ${student.familyName}`}
        description="§300.305 review of existing evaluation data. At least one area decision is required before the report can be finalized (OBL-006)."
        actions={
          <a
            href={`/specialist/evaluations/${evaluationId}`}
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to evaluation
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <ReedForm evaluationId={evaluationId} defaults={defaults} />
      </div>
    </AppShell>
  );
}
