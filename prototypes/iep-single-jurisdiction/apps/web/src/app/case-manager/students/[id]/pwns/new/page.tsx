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
import { PwnForm } from "./pwn-form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function NewPwnPage({ params }: RouteParams) {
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
        attemptedSurface="new prior written notice"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Draft a notice"
        title={`${student.givenName} ${student.familyName}`}
        description={`Prior Written Notice (PWN) under §300.503. The seven content elements below have to be present before this draft can be sent — the validator runs at save and again at send.`}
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
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <PwnForm studentId={studentId} defaultParentLanguage="en" />
      </div>
    </AppShell>
  );
}
