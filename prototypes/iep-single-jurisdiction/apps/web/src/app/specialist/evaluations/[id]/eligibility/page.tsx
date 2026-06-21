import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { DisclosureCard } from "@iep/ui";
import { AppShell } from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";
import { specialistNav as nav } from "../../../../../lib/specialist-nav";
import { EligibilityForm } from "./eligibility-form";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function EligibilityPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator"]);

  const { id: evaluationId } = await params;
  const services = await getServices();

  const evaluation = await services.evaluations.get(services.db, evaluationId);
  if (!evaluation) notFound();

  // Visibility: specialist sees evaluations for students in their scope.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(evaluation.studentId)) notFound();

  const student = await services.students.getStudent(
    services.db,
    evaluation.studentId,
  );
  if (!student) notFound();

  const alreadyRecorded = !!evaluation.eligibilityOutcome;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`Specialist · ${alreadyRecorded ? "Eligibility recorded" : "Determine eligibility"}`}
        title={`${student.givenName} ${student.familyName}`}
        description="The committee's determination under 34 CFR §300.306 — three findings flow into one decision."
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
        <div className="mb-6">
          <DisclosureCard
            audience="staff"
            headline="Eligibility is a group decision — and the parent gets a copy."
            summary={
              <>
                After the assessments are in, qualified professionals and the
                parent decide together whether the child has a disability under
                IDEA and what they need educationally. The public agency then
                provides the parent a copy of the evaluation report and the
                eligibility determination at no cost.
              </>
            }
            citation={{
              ref: "34 CFR §300.306(a) / OBL-001",
              text: "Upon completion of the administration of assessments and other evaluation measures— (1) A group of qualified professionals and the parent of the child determines whether the child is a child with a disability, as defined in §300.8, in accordance with paragraph (c) of this section and the educational needs of the child; and (2) The public agency provides a copy of the evaluation report and the documentation of determination of eligibility at no cost to the parent.",
            }}
          />
        </div>
        <EligibilityForm
          evaluationId={evaluationId}
          studentGivenName={student.givenName}
        />
      </div>
    </AppShell>
  );
}
