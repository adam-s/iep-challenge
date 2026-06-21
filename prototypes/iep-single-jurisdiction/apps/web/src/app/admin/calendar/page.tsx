import { CalendarRange } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// District-wide ARD calendar. Builds a six-week strip starting from
// today; each day cell lists scheduled meetings as inline rows. The
// admin reads it for capacity planning (which days are heavy, which
// are empty) and to spot conflicts. Per-meeting deep-link goes to
// case-manager prep — same surface the meeting owner uses.

const WEEKS_AHEAD = 6;

export default async function AdminCalendarPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const meetings = await services.atlas.meetings(services.db, { limit: 500 });

  const now = new Date();
  const startOfToday = startOfDay(now);
  const horizon = new Date(startOfToday);
  horizon.setDate(horizon.getDate() + WEEKS_AHEAD * 7);

  const upcoming = meetings.filter(
    (m) =>
      m.scheduledAt &&
      m.scheduledAt >= startOfToday &&
      m.scheduledAt < horizon &&
      !m.finalizedAt,
  );

  const byDay = bucketByDay(upcoming);
  const weeks = buildWeekStrip(startOfToday, WEEKS_AHEAD);

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Calendar"
        title={`${WEEKS_AHEAD} weeks of ARD load.`}
        description={`${upcoming.length} scheduled meeting${upcoming.length === 1 ? "" : "s"} across the district between today and ${horizon.toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`}
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        {upcoming.length === 0 ? (
          <EmptyRow label="No meetings scheduled in the next six weeks." />
        ) : (
          <div className="space-y-5">
            {weeks.map((week) => (
              <WeekRow
                key={week[0].toISOString()}
                week={week}
                byDay={byDay}
                today={startOfToday}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

interface MeetingCell {
  meetingId: string;
  studentName: string;
  subtype: string;
  scheduledAt: Date;
}

function WeekRow({
  week,
  byDay,
  today,
}: {
  week: Date[];
  byDay: Map<string, MeetingCell[]>;
  today: Date;
}) {
  const first = week[0];
  const last = week[week.length - 1];
  const total = week.reduce(
    (sum, d) => sum + (byDay.get(dayKey(d))?.length ?? 0),
    0,
  );
  return (
    <section>
      <header className="mb-2 flex items-baseline justify-between gap-3">
        <h3
          className="text-[11px] font-semibold uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-ink)" }}
        >
          Week of {first.toLocaleDateString("en-US", { month: "short", day: "numeric" })}{" "}
          – {last.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </h3>
        <span
          className="font-mono text-xs tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {total} meeting{total === 1 ? "" : "s"}
        </span>
      </header>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
        {week.map((d) => (
          <DayCell
            key={d.toISOString()}
            date={d}
            cells={byDay.get(dayKey(d)) ?? []}
            isToday={d.getTime() === today.getTime()}
          />
        ))}
      </div>
    </section>
  );
}

function DayCell({
  date,
  cells,
  isToday,
}: {
  date: Date;
  cells: MeetingCell[];
  isToday: boolean;
}) {
  return (
    <article
      className="rounded-lg border bg-white p-2"
      style={{
        borderColor: isToday
          ? "rgba(94,106,210,0.4)"
          : "var(--shell-hairline)",
        background: isToday ? "#fafaff" : "#ffffff",
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ color: isToday ? "var(--shell-accent)" : "var(--shell-muted)" }}
        >
          {date.toLocaleDateString("en-US", { weekday: "short" })}
        </span>
        <span
          className="font-mono text-xs tabular-nums"
          style={{ color: "var(--shell-ink)" }}
        >
          {date.getDate()}
        </span>
      </div>
      {cells.length === 0 ? (
        <div
          className="mt-2 text-[10px] italic"
          style={{ color: "var(--shell-muted)" }}
        >
          —
        </div>
      ) : (
        <ul className="mt-2 space-y-1">
          {cells.map((c) => (
            <li key={c.meetingId}>
              <Link
                href={`/case-manager/meetings/${c.meetingId}/prep`}
                className="block rounded-md px-1.5 py-1 text-[10px] leading-tight"
                style={{
                  background: "#eef0fb",
                  color: "var(--shell-accent)",
                }}
              >
                <span className="font-mono tabular-nums">
                  {c.scheduledAt.toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <span className="ml-1 font-medium">{c.studentName}</span>
                <span
                  className="ml-1"
                  style={{ color: "var(--shell-muted)" }}
                >
                  · {shortSubtype(c.subtype)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function buildWeekStrip(start: Date, weeksAhead: number): Date[][] {
  // Align to Sunday so each row is Sun–Sat.
  const sunday = new Date(start);
  sunday.setDate(sunday.getDate() - sunday.getDay());

  const weeks: Date[][] = [];
  for (let w = 0; w < weeksAhead; w++) {
    const row: Date[] = [];
    for (let d = 0; d < 7; d++) {
      const cell = new Date(sunday);
      cell.setDate(sunday.getDate() + w * 7 + d);
      row.push(cell);
    }
    weeks.push(row);
  }
  return weeks;
}

function bucketByDay(
  meetings: Array<{
    meetingId: string;
    studentName: string;
    subtype: string;
    scheduledAt: Date | null;
  }>,
): Map<string, MeetingCell[]> {
  const map = new Map<string, MeetingCell[]>();
  for (const m of meetings) {
    if (!m.scheduledAt) continue;
    const key = dayKey(m.scheduledAt);
    const bucket = map.get(key) ?? [];
    bucket.push({
      meetingId: m.meetingId,
      studentName: m.studentName,
      subtype: m.subtype,
      scheduledAt: m.scheduledAt,
    });
    map.set(key, bucket);
  }
  for (const [, list] of map) {
    list.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  }
  return map;
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function shortSubtype(s: string): string {
  switch (s) {
    case "annual":
      return "Annual";
    case "initial_post_fie":
      return "Initial";
    case "manifestation_determination":
      return "MDR";
    case "transition":
      return "Trans";
    case "dismissal_exit":
      return "Exit";
    case "amendment_without_meeting":
      return "Amend";
    case "reevaluation":
      return "Reeval";
    default:
      return s.slice(0, 6);
  }
}
