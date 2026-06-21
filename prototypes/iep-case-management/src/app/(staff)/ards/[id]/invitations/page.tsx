import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getArdById, prettyArdSubtype } from "@/db/queries/ards";
import { RsvpForm } from "./RsvpForm";

/**
 * Implementer-side RSVP surface — where gen-ed teachers and related-service
 * providers land from /today when they have a pending ARD invitation. Read-
 * only meeting summary on top, RSVP form below.
 */
export default async function ArdInvitationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const ard = await getArdById(tenantId, id);
  if (!ard) notFound();

  // Only people on the participant roster may see this surface.
  const me = ard.participants.find((p) => p.personId === persona.personId);
  if (!me && persona.kind !== "administrator") {
    notFound();
  }

  const alreadyResponded =
    me?.confirmedAt
      ? ({ kind: "confirmed" as const, confirmedAt: me.confirmedAt })
      : me?.excusedAt
        ? ({
            kind: "excused" as const,
            writtenInput: me.writtenInput,
          })
        : null;

  const studentDisplay = ard.studentPreferredName ?? ard.studentName;

  return (
    <div className="mx-auto w-full max-w-[60rem] space-y-6 px-6 py-6">
      <header className="space-y-2">
        <Link
          href="/today"
          className="text-label text-status-info-fg hover:underline"
        >
          ← Back to today
        </Link>
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          ARD invitation · {prettyArdSubtype(ard.subtype)} · {studentDisplay}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {ard.scheduledAt
            ? `Scheduled ${ard.scheduledAt.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}`
            : "Not yet scheduled."}
        </h1>
      </header>

      <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
        <h2 className="text-title font-heading text-fg-default">
          Your response
        </h2>
        <p className="mt-1 text-label text-fg-muted">
          §300.321(e) — if you can't attend, written input on the student in
          your area is required to substitute for attendance.
        </p>
        <div className="mt-3">
          {persona.kind === "administrator" && !me ? (
            <p className="text-label text-fg-muted">
              You're not on the participant list. (Admin view — no action.)
            </p>
          ) : (
            <RsvpForm meetingId={id} alreadyResponded={alreadyResponded} />
          )}
        </div>
      </section>
    </div>
  );
}
