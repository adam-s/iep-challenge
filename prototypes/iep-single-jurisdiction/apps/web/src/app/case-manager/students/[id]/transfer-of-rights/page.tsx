import { DisclosureCard } from "@iep/ui";
import { ArrowLeft, Gavel, LayoutGrid } from "lucide-react";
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
import { TransferOfRightsForm, type RecipientRow } from "./form";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

const TRANSFER_OF_RIGHTS_REF = "transfer_of_rights_notice";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function TransferOfRightsPage({ params }: RouteParams) {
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
        attemptedSurface="transfer of rights"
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

  // Legal-party recipients: GUARDIAN_OF edges aimed at this student.
  // Mirrors the predicate the mutation uses, so the preview matches
  // what the mutation will fan out to.
  const guardianIds = edges
    .filter(
      (e) =>
        e.predicate === "GUARDIAN_OF" &&
        e.objectKind === "student" &&
        e.objectId === studentId &&
        e.subjectKind === "person",
    )
    .map((e) => e.subjectId);

  const guardianPersons =
    guardianIds.length > 0
      ? await services.directory.listUsersById(services.db, guardianIds)
      : [];

  const existingNotices = effective
    ? await services.notices.listForVersion(services.db, effective.id)
    : [];
  const alreadySentRecipientIds = new Set(
    existingNotices
      .filter((n) => n.responsibilityRef === TRANSFER_OF_RIGHTS_REF)
      .map((n) => n.recipientPersonId),
  );

  const recipients: RecipientRow[] = guardianPersons.map((p) => ({
    personId: p.id,
    name: `${p.givenName ?? ""} ${p.familyName ?? ""}`.trim() || p.email || "Unnamed",
    email: p.email ?? null,
    alreadySent: alreadySentRecipientIds.has(p.id),
  }));

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Transfer-of-rights notice"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-018 — issued no later than one year before the student reaches the age of majority (18 in Texas)."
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
        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <Gavel size={11} strokeWidth={1.75} />
            OBL-018 · Transfer-of-rights at age of majority
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            One notice per legal party. Idempotent — already-sent
            recipients are skipped.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            This surface emits one <code>implementation_notice</code>{" "}
            per active legal party (guardian or appointed surrogate).
            The family-side notice page renders the plain-language
            framing for each recipient.
          </p>
          <div className="mt-3">
            <DisclosureCard
              audience="staff"
              headline="Regulatory basis for transfer-of-rights notice"
              citation={{
                ref: "34 CFR §300.520 + TEC §29.017 / OBL-018",
                text: "34 CFR §300.520 requires that, at least one year before the student reaches the age of majority, the IEP team notify the student and the parent that all IDEA rights will transfer to the student on their 18th birthday (TEC §29.017).",
              }}
            />
          </div>
        </section>

        <div className="mt-6">
          {effective ? (
            <TransferOfRightsForm
              studentId={studentId}
              iepVersionId={effective.id}
              recipients={recipients}
            />
          ) : (
            <p
              className="rounded-md border px-4 py-3 text-sm"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              No effective plan on file yet — the transfer-of-rights
              notice attaches to an effective version. Finalize a plan
              before sending the notice.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
