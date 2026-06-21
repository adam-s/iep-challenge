import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../../components/shell/page-header";
import { getServices } from "../../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../../lib/persona";
import { specialistNav as nav } from "../../../../../../lib/specialist-nav";
import { AssessmentForm } from "./assessment-form";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function AddAssessmentPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator"]);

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

  const today = new Date().toISOString().slice(0, 10);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Specialist · Add assessment"
        title={`${student.givenName} ${student.familyName}`}
        description="Log an assessment you conducted. Goes onto the evaluation's record and into the audit trail."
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
      <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-8">
        {(await services.evaluations.getReedForEvaluation(
          services.db,
          evaluationId,
        )) ? null : (
          <div
            className="mb-5 rounded-md border px-4 py-3 text-xs leading-relaxed"
            style={{
              borderColor: "rgba(168,54,47,0.32)",
              background: "#fdecea",
              color: "#a8362f",
            }}
          >
            <strong>OBL-006 procedural sequence:</strong> No REED on file for this
            evaluation. Per 34 CFR §300.305(a)(1), the team reviews
            existing evaluation data <em>before</em> adding new assessments;
            adding assessments first is a procedural violation that the
            audit + REED-queue surfaces will flag.{" "}
            <a
              href={`/specialist/evaluations/${evaluationId}/reed`}
              style={{
                color: "#a8362f",
                textDecoration: "underline",
                fontWeight: 500,
              }}
            >
              Capture REED first →
            </a>
          </div>
        )}
        <AssessmentForm
          evaluationId={evaluationId}
          defaultConductedAt={today}
        />
      </div>
    </AppShell>
  );
}
