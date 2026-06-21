import { ArrowLeft, LayoutDashboard } from "lucide-react";
import {
  AppShell,
  type NavSection,
} from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { IncidentForm } from "./incident-form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/admin", label: "District", icon: LayoutDashboard },
    ],
  },
];

export default async function NewDisciplineIncidentPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const students = await services.students.listStudents(services.db, {
    limit: 500,
  });

  const studentOptions = students
    .slice()
    .sort((a, b) => {
      const lastA = a.familyName.localeCompare(b.familyName);
      return lastA !== 0 ? lastA : a.givenName.localeCompare(b.givenName);
    })
    .map((s) => ({
      id: s.id,
      displayName: `${s.familyName}, ${s.givenName}`,
      grade: s.grade,
    }));

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Log incident"
        title="Record a discipline incident"
        description="A short factual record. The cumulative-removal calculator runs at save; if this push crosses the 10-day or pattern threshold, the system opens a manifestation determination automatically."
        actions={
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to district
          </a>
        }
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <IncidentForm
          students={studentOptions}
          defaultIncidentDate={todayIso}
        />
      </div>
    </AppShell>
  );
}
