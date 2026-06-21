import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { FamilyShell } from "../../../components/shell/family-shell";
import { SectionHeader } from "../../../components/ui/section-header";
import { getServices } from "../../../lib/composition";
import { parentNav } from "../../../lib/parent-nav";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";

const nav = parentNav;

interface MeetingRow {
  meetingId: string;
  subtype: string;
  scheduledAt: Date | null;
  finalizedAt: Date | null;
  iepVersionId: string;
}

export default async function ParentMeetingsIndex() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const allMeetings = (await services.atlas.meetings(services.db, {
    limit: 500,
  })) as MeetingRow[];
  const familyMeetings = allMeetings.filter((m) =>
    scope.iepVersionIds.has(m.iepVersionId),
  );

  const now = new Date();
  const upcoming = familyMeetings
    .filter((m) => m.scheduledAt && !m.finalizedAt && m.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime());
  const past = familyMeetings
    .filter(
      (m) =>
        m.finalizedAt !== null || (m.scheduledAt !== null && m.scheduledAt < now),
    )
    .sort(
      (a, b) =>
        (b.scheduledAt?.getTime() ?? 0) - (a.scheduledAt?.getTime() ?? 0),
    );

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <header className="mb-7">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Family portal
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 28, color: "var(--shell-ink)" }}
          >
            Meetings about your child
          </h1>
          <p
            className="mt-2 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Each row links to a plain-language brief — who&rsquo;ll be there,
            what&rsquo;s on the table, and your rights at the meeting.
          </p>
        </header>

        <section className="mb-9">
          <SectionHeader
            title="Coming up"
            subtitle={
              upcoming.length === 0
                ? "Nothing scheduled right now"
                : `${upcoming.length} upcoming`
            }
          />
          {upcoming.length === 0 ? (
            <CalmCard>
              No meetings scheduled. If you&rsquo;d like one, message the team.
            </CalmCard>
          ) : (
            <ul className="flex flex-col gap-2">
              {upcoming.map((m) => (
                <MeetingRow key={m.meetingId} meeting={m} />
              ))}
            </ul>
          )}
        </section>

        {past.length > 0 ? (
          <section className="mb-9">
            <SectionHeader title="Past meetings" subtitle={`${past.length} on file`} />
            <ul className="flex flex-col gap-2">
              {past.map((m) => (
                <MeetingRow key={m.meetingId} meeting={m} muted />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </FamilyShell>
  );
}

function MeetingRow({
  meeting,
  muted,
}: {
  meeting: MeetingRow;
  muted?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/parent/meetings/${meeting.meetingId}`}
        className="flex items-center gap-4 rounded-lg border bg-white px-4 py-3 hover:border-[var(--shell-accent)]"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <span
          aria-hidden
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
          style={{
            background: muted ? "#f4f4f7" : "#eef0fb",
            color: muted ? "var(--shell-muted)" : "var(--shell-accent)",
          }}
        >
          <CalendarDays size={16} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {familyMeetingTitle(meeting.subtype)}
          </div>
          <div
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {formatMeetingDate(meeting.scheduledAt)}
            {meeting.finalizedAt ? " · Concluded" : ""}
          </div>
        </div>
      </Link>
    </li>
  );
}

function CalmCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border bg-white px-5 py-4 text-sm leading-relaxed"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      {children}
    </div>
  );
}

function familyMeetingTitle(subtype: string): string {
  switch (subtype) {
    case "annual":
      return "Yearly plan review";
    case "initial_post_fie":
      return "First plan meeting";
    case "reevaluation":
      return "Re-evaluation meeting";
    case "amendment_without_meeting":
      return "Plan update";
    case "manifestation_determination":
      return "Discipline review";
    case "transition":
      return "Transition planning meeting";
    case "dismissal_exit":
      return "Exit-from-services meeting";
    default:
      return subtype.replaceAll("_", " ");
  }
}

function formatMeetingDate(at: Date | null): string {
  if (!at) return "Date to be confirmed";
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
