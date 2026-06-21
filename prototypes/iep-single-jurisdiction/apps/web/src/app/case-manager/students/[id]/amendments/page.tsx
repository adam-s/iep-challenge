import { DisclosureCard } from "@iep/ui";
import { ArrowLeft, FileSignature, LayoutGrid } from "lucide-react";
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
import { AmendmentForm } from "./form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function AmendmentPage({ params }: RouteParams) {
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
        attemptedSurface="amendments"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const latest = iepRows[0];
  const effective =
    latest && latest.version.approvalState === "effective"
      ? latest.version
      : null;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Amendment without a team meeting"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-020 — agreed, in-scope changes can be recorded without convening the team. Red-zone fields are refused."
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
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <FileSignature size={11} strokeWidth={1.75} />
            OBL-020 · Amendment scope
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Green-zone fields only. Red-zone fields are refused by the
            server and need a full team meeting.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            After the annual review meeting, you and the family can agree
            in writing to small, in-scope changes without convening
            another meeting. Goals, eligibility, placement, and anything
            that needs fresh parent consent stay out of bounds — those
            need a full team meeting.
            Recording an amendment here finalizes the change and hands
            you off to a fresh prior-written-notice draft with the right
            trigger pre-filled.
          </p>
          <div className="mt-3">
            <DisclosureCard
              audience="staff"
              headline="When an amendment can skip the meeting"
              citation={{
                ref: "34 CFR §300.324(a)(4) / 19 TAC §89.1050(j) · OBL-020",
                text: "In making changes to a child's IEP after the annual IEP Team meeting for a school year, the parent of a child with a disability and the public agency may agree not to convene an IEP Team meeting for the purposes of making those changes, and instead may develop a written document to amend or modify the child's current IEP.",
              }}
            />
          </div>
        </section>

        <div className="mt-6">
          {effective ? (
            <AmendmentForm
              studentId={studentId}
              iepVersionId={effective.id}
            />
          ) : (
            <p
              className="rounded-md border px-4 py-3 text-sm"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              No effective plan on file yet — an amendment requires an
              effective version. Finalize a plan before recording an
              amendment.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
