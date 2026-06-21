import { ArrowLeft, LayoutGrid } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../../../../components/shell/scope-refusal";
import { getServices } from "../../../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../../../lib/persona";
import { GoalEditForm, type GoalDefaults } from "./goal-edit-form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ id: string; goalId: string }>;
}

export default async function EditGoalPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const { id: studentId, goalId } = await params;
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
        attemptedSurface="goal edit"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const goal = await services.ieps.getGoal(services.db, goalId);
  if (!goal) notFound();

  // Defense in depth: the goal must belong to a version of this student's IEP.
  const version = await services.ieps.getVersion(services.db, goal.iepVersionId);
  if (!version) notFound();
  const iep = await services.ieps.getIep(services.db, version.iepId);
  if (!iep || iep.studentId !== studentId) notFound();

  const personas = await services.directory.listPersonas(services.db);
  const caseManagerOptions = personas
    .filter((p) => p.kind === "case_manager")
    .map((p) => ({ id: p.personId, displayName: p.displayName }));

  const narrative = goal.metadata?.fields ?? {};
  const defaults: GoalDefaults = {
    goalId: goal.id,
    expectedUpdatedAt: goal.updatedAt.toISOString(),
    domain: goal.domain,
    statement: goal.statement,
    baseline: goal.baseline,
    target: goal.target,
    measurementMethod: goal.measurementMethod,
    reportingCadence: goal.reportingCadence,
    ownerId: goal.ownerId,
    timeframe: narrative.timeframe ?? null,
    conditions: narrative.conditions ?? null,
    behavior: narrative.behavior ?? null,
    criterion: narrative.criterion ?? null,
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Edit goal"
        title={`${student.givenName} ${student.familyName}`}
        description={`Update ${student.givenName}'s ${goal.domain} goal. Every change writes to the audit trail; baseline + target stay enforced for finalization.`}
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
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
        <GoalEditForm
          studentId={studentId}
          defaults={defaults}
          caseManagerOptions={caseManagerOptions}
        />
      </div>
    </AppShell>
  );
}
