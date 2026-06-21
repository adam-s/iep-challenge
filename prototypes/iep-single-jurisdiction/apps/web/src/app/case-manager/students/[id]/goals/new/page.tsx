import { ArrowLeft, LayoutGrid } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../../../components/shell/scope-refusal";
import { getServices } from "../../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../../lib/persona";
import { GoalForm } from "./goal-form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function NewGoalPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const { id: studentId } = await params;
  const services = await getServices();

  // Visibility gate.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(studentId)) {
    return (
      <ScopeRefusal
        persona={persona}
        services={services}
        studentId={studentId}
        nav={nav}
        attemptedSurface="new goal"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  // Need a current IEP version to attach the goal to.
  const version = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    studentId,
  );
  let targetVersion = version;
  if (!targetVersion) {
    const rows = await services.ieps.listForStudents(services.db, [studentId]);
    targetVersion = rows[0]?.version;
  }

  if (!targetVersion) {
    return (
      <AppShell persona={persona} nav={nav}>
        <PageHeader
          eyebrow="Case manager · New goal"
          title={`${student.givenName} ${student.familyName}`}
          description="A goal needs an active plan to live on. This student doesn't have one yet — start a plan first."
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
        <div className="mx-auto max-w-2xl px-4 py-8 md:px-8 md:py-10">
          <div
            className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            No active plan on file. The plan composer will land that surface
            in a later batch.
          </div>
        </div>
      </AppShell>
    );
  }

  // Owner candidates: case managers on the district. Default to the
  // current persona since they're the most likely owner of a goal
  // they author.
  const personas = await services.directory.listPersonas(services.db);
  const caseManagerOptions = personas
    .filter((p) => p.kind === "case_manager")
    .map((p) => ({ id: p.personId, displayName: p.displayName }));

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · New goal"
        title={`${student.givenName} ${student.familyName}`}
        description={`Draft a goal for ${student.givenName}'s plan. Goes straight to the audit trail; baseline + target lift the OBL-011 finalization gate.`}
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
        <GoalForm
          iepVersionId={targetVersion.id}
          studentId={studentId}
          caseManagerOptions={caseManagerOptions}
          defaultOwnerId={
            caseManagerOptions.find((o) => o.id === persona.personId)?.id ??
            caseManagerOptions[0]?.id ??
            null
          }
        />
      </div>
    </AppShell>
  );
}
