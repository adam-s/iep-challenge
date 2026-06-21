import type { ARDState } from "@iep/domain/machines";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { SectionHeader } from "../../../components/ui/section-header";
import { caseManagerNav } from "../../../lib/case-manager-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Caseload-wide meetings queue for the case-manager. The persona's
// landing carries the rolled-up counts (in-prep / convened / finalized);
// this view drills into the actual rows in three time buckets so the
// case manager can plan the week of meeting prep without clicking into
// each student individually.

const nav = caseManagerNav;

interface MeetingRow {
  id: string;
  iepVersionId: string;
  subtype: string;
  scheduledAt: Date | null;
  noticeSentAt: Date | null;
  finalizedAt: Date | null;
  studentId: string;
  studentName: string;
  ardState: ARDState;
}

export default async function CaseManagerMeetingsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [iepRows, districtMeetings] = await Promise.all([
    studentIds.length
      ? services.ieps.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    services.atlas.meetings(services.db, { limit: 500 }),
  ]);

  // Map iepVersionId → ardState so each row carries the current
  // lifecycle position alongside the meeting metadata.
  const ardStateByVersion = new Map<string, ARDState>();
  for (const row of iepRows) {
    ardStateByVersion.set(
      row.version.id,
      services.ard.machine.getState(row.version.currentSnapshot) as ARDState,
    );
  }

  const myMeetings: MeetingRow[] = districtMeetings
    .filter((m) => ardStateByVersion.has(m.iepVersionId))
    .map((m) => ({
      id: m.meetingId,
      iepVersionId: m.iepVersionId,
      subtype: m.subtype,
      scheduledAt: m.scheduledAt,
      noticeSentAt: m.noticeSentAt,
      finalizedAt: m.finalizedAt,
      studentId: m.studentId,
      studentName: m.studentName,
      ardState: ardStateByVersion.get(m.iepVersionId)!,
    }));

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfToday);
  endOfWeek.setDate(endOfWeek.getDate() + 7);

  const thisWeek = myMeetings
    .filter(
      (m) =>
        m.scheduledAt &&
        !m.finalizedAt &&
        m.scheduledAt >= startOfToday &&
        m.scheduledAt < endOfWeek,
    )
    .sort((a, b) => (a.scheduledAt!.getTime() - b.scheduledAt!.getTime()));

  const later = myMeetings
    .filter(
      (m) =>
        m.scheduledAt &&
        !m.finalizedAt &&
        m.scheduledAt >= endOfWeek,
    )
    .sort((a, b) => (a.scheduledAt!.getTime() - b.scheduledAt!.getTime()));

  const recentlyFinalized = myMeetings
    .filter((m) => m.finalizedAt)
    .sort((a, b) => b.finalizedAt!.getTime() - a.finalizedAt!.getTime())
    .slice(0, 10);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Meetings"
        title="The plan meetings on your calendar."
        description={`${thisWeek.length + later.length} upcoming · ${recentlyFinalized.length} finalized recently.`}
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Bucket
          title="This week"
          subtitle="Meetings scheduled in the next seven days."
          rows={thisWeek}
          tone="warn"
          emptyLabel="No meetings on the calendar this week."
        />
        <Bucket
          title="Later"
          subtitle="Beyond the seven-day window."
          rows={later}
          tone="info"
          emptyLabel="No meetings scheduled beyond seven days."
        />
        <Bucket
          title="Recently finalized"
          subtitle="Last 10 meetings that completed."
          rows={recentlyFinalized}
          tone="ok"
          emptyLabel="No meetings have finalized on your caseload yet."
        />
      </div>
    </AppShell>
  );
}

function Bucket({
  title,
  subtitle,
  rows,
  tone,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  rows: MeetingRow[];
  tone: "warn" | "info" | "ok";
  emptyLabel: string;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <SectionHeader
        title={title}
        subtitle={`${rows.length} meeting${rows.length === 1 ? "" : "s"} · ${subtitle}`}
      />
      {rows.length === 0 ? (
        <EmptyRow label={emptyLabel} />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((m, i) => (
            <li
              key={m.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <div className="min-w-0 flex-1">
                <Link
                  href={`/case-manager/students/${m.studentId}`}
                  className="text-sm font-medium hover:underline"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {m.studentName}
                </Link>
                <div
                  className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {humanizeSubtype(m.subtype)} · State: {m.ardState.replaceAll("_", " ")}
                </div>
              </div>
              <span
                className="shrink-0 font-mono text-xs tabular-nums"
                style={{ color: "var(--shell-muted)" }}
              >
                {formatWhen(m, tone)}
              </span>
              <Link
                href={`/case-manager/meetings/${m.id}/prep`}
                className="shrink-0 rounded-md px-3 py-1 text-xs font-medium"
                style={{
                  background: tone === "ok" ? "#eaf7f0" : "#eef0fb",
                  color: tone === "ok" ? "#1f6b3a" : "var(--shell-accent)",
                }}
              >
                {tone === "ok" ? "View" : "Open prep"}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function humanizeSubtype(s: string): string {
  switch (s) {
    case "annual":
      return "Annual review";
    case "initial_post_fie":
      return "Initial (post-evaluation)";
    case "manifestation_determination":
      return "Manifestation determination";
    case "transition":
      return "Transition";
    case "dismissal_exit":
      return "Dismissal / exit";
    case "amendment_without_meeting":
      return "Amendment (no meeting)";
    case "reevaluation":
      return "Reevaluation";
    default:
      return s.replaceAll("_", " ");
  }
}

function formatWhen(m: MeetingRow, tone: "warn" | "info" | "ok"): string {
  if (tone === "ok" && m.finalizedAt) {
    return `Finalized ${m.finalizedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  if (m.scheduledAt) {
    return m.scheduledAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return "—";
}
