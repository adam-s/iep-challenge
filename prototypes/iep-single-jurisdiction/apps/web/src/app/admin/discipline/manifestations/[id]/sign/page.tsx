import { DisclosureCard } from "@iep/ui";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../../components/shell/page-header";
import { getServices } from "../../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../../lib/persona";
import { SignForm } from "./sign-form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/admin", label: "District", icon: LayoutDashboard },
    ],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function SignManifestationPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { id: manifestationId } = await params;
  const services = await getServices();

  const mdr = await services.discipline.getManifestation(
    services.db,
    manifestationId,
  );
  if (!mdr) notFound();

  const student = await services.students.getStudent(services.db, mdr.studentId);
  if (!student) notFound();

  const alreadySigned = mdr.outcome !== "pending";

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Manifestation determination"
        title={`${student.givenName} ${student.familyName}`}
        description={
          alreadySigned
            ? `This determination was signed already — outcome: ${mdr.outcome.replaceAll("_", " ")}. Edits aren't supported; start over only with new facts.`
            : `Decide whether the conduct was a manifestation of the student's disability. Due by ${mdr.deadlineAt}.`
        }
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
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <div className="mb-5">
          <DisclosureCard
            audience="staff"
            headline="What the team is deciding"
            summary="Within ten school days of a placement change for a conduct violation, the team must decide two things: was the conduct caused by the disability, and did the district fail to implement the IEP. If yes to either, the conduct is a manifestation."
            citation={{
              ref: "34 CFR §300.530 · OBL-058",
              text: "Within 10 school days of any decision to change the placement of a child with a disability because of a violation of a code of student conduct, the LEA, the parent, and relevant members of the child's IEP Team (as determined by the parent and the LEA) must review all relevant information in the student's file, including the child's IEP, any teacher observations, and any relevant information provided by the parents to determine— (i) If the conduct in question was caused by, or had a direct and substantial relationship to, the child's disability; or (ii) If the conduct in question was the direct result of the LEA's failure to implement the IEP.",
            }}
          />
        </div>
        {alreadySigned ? (
          <div
            className="rounded-lg border bg-white p-5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            Already determined.
          </div>
        ) : (
          <SignForm manifestationId={manifestationId} />
        )}
      </div>
    </AppShell>
  );
}
