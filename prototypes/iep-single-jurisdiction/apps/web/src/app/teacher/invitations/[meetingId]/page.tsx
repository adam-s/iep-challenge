import { ArrowLeft, Inbox } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { teacherNav as nav } from "../../../../lib/teacher-nav";
import { RsvpForm } from "./rsvp-form";

interface RouteParams {
  params: Promise<{ meetingId: string }>;
}

export default async function InvitationPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "administrator"]);

  const { meetingId } = await params;
  const services = await getServices();

  const meeting = await services.ieps.getMeetingById(services.db, meetingId);
  if (!meeting) notFound();

  // Verify the teacher is in scope for this meeting's iep_version.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.iepVersionIds.has(meeting.iepVersionId)) {
    // Teachers may also be invited via MUST_BE_INFORMED_OF — check that
    // edge directly so the page is reachable when scope doesn't cover.
    const informed = edges.some(
      (e) =>
        e.predicate === "MUST_BE_INFORMED_OF" &&
        e.subjectId === persona.personId &&
        e.objectKind === "iep_version" &&
        e.objectId === meeting.iepVersionId,
    );
    if (!informed) notFound();
  }

  // Pull the student name for context.
  const version = await services.ieps.getVersion(
    services.db,
    meeting.iepVersionId,
  );
  let studentName = "the student";
  if (version) {
    const iep = await services.ieps.getIep(services.db, version.iepId);
    if (iep) {
      const s = await services.students.getStudent(
        services.db,
        iep.studentId,
      );
      if (s) studentName = `${s.givenName} ${s.familyName}`;
    }
  }

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Meeting invitation"
        title={`${meetingSubtypeLabel(meeting.subtype)} for ${studentName}`}
        description={
          meeting.scheduledAt
            ? `Scheduled for ${formatLong(meeting.scheduledAt)}.`
            : "Date to be confirmed."
        }
        actions={
          <a
            href="/teacher"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to today
          </a>
        }
      />
      <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-8">
        <section
          className="mb-5 flex items-start gap-3 rounded-lg border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <span
            aria-hidden
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
            style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
          >
            <Inbox size={16} strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <div
              className="text-sm font-medium"
              style={{ color: "var(--shell-ink)" }}
            >
              You&rsquo;re invited as someone who implements{" "}
              {studentName === "the student" ? "this plan" : `${studentName}'s plan`}.
            </div>
            <p
              className="mt-0.5 text-xs leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              The team needs to know whether to expect you in person or to
              read your written input into the record.
            </p>
          </div>
        </section>
        <RsvpForm meetingId={meetingId} />
      </div>
    </AppShell>
  );
}

function meetingSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case "annual":
      return "Annual review";
    case "initial":
      return "Initial meeting";
    case "reevaluation":
      return "Reevaluation meeting";
    case "amendment":
      return "Plan amendment";
    case "manifestation":
      return "Manifestation determination";
    default:
      return subtype.replaceAll("_", " ");
  }
}

function formatLong(at: Date): string {
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
