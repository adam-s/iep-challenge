import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import {
  Card,
  EmptyState,
  Link,
  ListWorkspace,
  SectionHeader,
  SectionStack,
  SummaryStat,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
  type SummaryStatTone,
} from "@plugin/ui";
import { meetingsApiRef, type MeetingSummary } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import { MEETING_STATES, type MeetingState } from "../tables.js";

/**
 * /compliance — building / district admin compliance dashboard.
 *
 * Iter 22 (IEP product loop). The first surface that aggregates
 * across the whole caseload instead of scoping to one persona's
 * relationships. Three sections, each lifting a motif from
 * `plugin/temp/visualization-strategy.md`:
 *
 *   1. State distribution (Motif #9 caseload histogram, Tier 1) —
 *      how many meetings sit in each ARD lifecycle state. The shape
 *      tells the admin where the bottleneck is at a glance: a tall
 *      `notice_pending` bar means notices going out without
 *      follow-through; a tall `adjourned_recording` bar means
 *      ceremonies running long.
 *
 *   2. Clocks at risk (callout numbers) — meetings whose next
 *      statutory gate has slipped or is imminent. Counts:
 *        - notice overdue
 *        - convene overdue
 *        - finalize pending (adjourned_recording / forced_impl)
 *
 *   3. Caseload distribution per case manager (Motif #9, Tier 1) —
 *      how many active meetings each CM is carrying. Reveals load
 *      imbalances before they become process breakdowns.
 *
 * Visibility: administrator + auditor see the dashboard with real
 * counts; other personas see a "this is for admins" empty state
 * so the route is reachable but the data isn't leaked. Read-only
 * surface — no new write actions in this iteration.
 */

interface ClocksAtRisk {
  readonly noticeOverdue: readonly MeetingSummary[];
  readonly conveneOverdue: readonly MeetingSummary[];
  readonly finalizePending: readonly MeetingSummary[];
}

function tallyClocksAtRisk(
  meetings: readonly MeetingSummary[],
  asOf: Date,
): ClocksAtRisk {
  const asOfMs = asOf.getTime();
  const noticeOverdue: MeetingSummary[] = [];
  const conveneOverdue: MeetingSummary[] = [];
  const finalizePending: MeetingSummary[] = [];
  for (const m of meetings) {
    if (m.finalizedAt !== null) continue;
    const noticeAt = m.noticeSentAt ?? m.noticeWaiverSignedAt;
    const scheduledMs =
      m.scheduledAt !== null ? Date.parse(m.scheduledAt) : Number.NaN;
    const scheduledInPast =
      !Number.isNaN(scheduledMs) && scheduledMs < asOfMs;
    // Iter 25: notice overdue is the real §300.322 violation —
    // notice was due 5 days before the meeting and the meeting
    // date has passed without notice being sent. Earlier shape
    // ("state !== proposed and noticeAt === null") flagged every
    // meeting moved past proposed; that conflated "no notice yet"
    // (acceptable while proposed) with "notice never sent and the
    // meeting already happened" (the actual violation).
    if (noticeAt === null && scheduledInPast) {
      noticeOverdue.push(m);
    }
    if (m.heldAt === null && scheduledInPast && noticeAt !== null) {
      conveneOverdue.push(m);
    }
    if (
      m.state === "adjourned_recording" ||
      m.state === "forced_implementation"
    ) {
      finalizePending.push(m);
    }
  }
  return { noticeOverdue, conveneOverdue, finalizePending };
}

function tallyByState(
  meetings: readonly MeetingSummary[],
): ReadonlyMap<MeetingState, number> {
  const counts = new Map<MeetingState, number>();
  for (const s of MEETING_STATES) counts.set(s, 0);
  for (const m of meetings) {
    counts.set(m.state, (counts.get(m.state) ?? 0) + 1);
  }
  return counts;
}

/**
 * Tier 1 CSS bar histogram. Bar width is proportional to the
 * largest bucket so the visualization scales without re-tuning when
 * the caseload grows. Empty buckets render at zero width with the
 * label still visible (so "no notice_pending meetings today" reads
 * as a present-but-empty bucket, not a missing bucket).
 */
function CssHistogram({
  rows,
  ariaLabel,
}: {
  rows: readonly { readonly label: string; readonly count: number }[];
  ariaLabel: string;
}): React.ReactElement {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul
      data-css-histogram
      role="list"
      aria-label={ariaLabel}
      className="flex flex-col gap-2"
    >
      {rows.map((row) => {
        const pct = (row.count / max) * 100;
        return (
          <li
            key={row.label}
            data-histogram-row={row.label}
            className="flex items-center gap-3"
          >
            <div
              className="w-44 truncate text-xs font-medium text-muted"
              
              title={row.label}
            >
              {row.label}
            </div>
            <div
              className="relative h-6 flex-1 overflow-hidden rounded bg-canvas-soft"
              
            >
              <div
                className="absolute inset-y-0 left-0 rounded"
                style={{
                  width: `${String(pct)}%`,
                  background: "var(--ui-accent-soft)",
                  borderRight:
                    row.count > 0
                      ? "2px solid var(--ui-accent)"
                      : "none",
                }}
              />
            </div>
            <div
              className="w-10 text-right font-mono text-sm text-ink"
              
            >
              {String(row.count)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Iter 23: clocks-at-risk callout with inline drill-down. The count
 * + label sits above a (up-to-5) list of the actual at-risk meetings
 * so the admin doesn't have to navigate to find which ones. The
 * truncation note ("...and N more") keeps the card from blowing out
 * when the building is in trouble, while still naming the scale.
 */
function ClockCard({
  id,
  label,
  description,
  color,
  meetings,
  studentNameOf,
}: {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly color: "danger" | "warn";
  readonly meetings: readonly MeetingSummary[];
  readonly studentNameOf: (studentId: string) => string;
}): React.ReactElement {
  const count = meetings.length;
  const tone: SummaryStatTone =
    count === 0 ? "neutral" : color === "danger" ? "danger" : "warn";
  const visible = meetings.slice(0, 5);
  const remaining = count - visible.length;
  return (
    <Card
      className="flex flex-col gap-3 px-4 py-4"
      data-clock-card={id}
    >
      <SummaryStat
        label={label}
        value={String(count)}
        hint={description}
        tone={tone}
        layout="stacked"
      />
      {count > 0 && (
        <ul
          data-clock-drilldown
          className="flex flex-col gap-1.5 border-t pt-2 border-hairline"
          
        >
          {visible.map((m) => (
            <li
              key={m.id}
              data-drilldown-row={m.id}
              className="flex items-center justify-between gap-2"
              style={{
                fontSize: "var(--ui-text-meta)",
                lineHeight: "var(--ui-text-meta-leading)",
              }}
            >
              <Link
                href={`/meetings/${m.id}`}
                className="truncate text-accent"
                
              >
                {studentNameOf(m.studentId)}
              </Link>
              <span
                className="shrink-0"
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-micro)",
                  lineHeight: "var(--ui-text-micro-leading)",
                }}
              >
                {m.state.replace(/_/g, " ")}
              </span>
            </li>
          ))}
          {remaining > 0 && (
            <li
              className="italic"
              style={{
                color: "var(--ui-subtle)",
                fontSize: "var(--ui-text-micro)",
                lineHeight: "var(--ui-text-micro-leading)",
              }}
            >
              …and {String(remaining)} more
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}

export async function ComplianceDashboardPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const directory = await identity.listAvailablePersonas();

  if (persona === undefined || persona === null) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🛡️",
          title: "Compliance",
          meta: <span>Sign in to see compliance metrics.</span>,
        }}
        center={
          <EmptyState
            title="No persona is active"
            description="Pick an admin or auditor persona to see district-wide compliance metrics."
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  if (persona.kind !== "administrator" && persona.kind !== "auditor") {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🛡️",
          title: "Compliance",
          meta: (
            <span>
              Caseload health, gate slippage, and case-manager load.
            </span>
          ),
        }}
        center={
          <EmptyState
            title="Compliance dashboard is admin/auditor only"
            description={
              <>
                You're signed in as <strong>{persona.displayName}</strong>{" "}
                (<code>{persona.kind}</code>). District-wide compliance
                metrics are scoped to administrator + auditor personas.
              </>
            }
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  const store = getMeetingsStore();
  const asOf = new Date();
  const meetings = api
    .listMeetingIds()
    .map((id) => api.getMeeting(id))
    .filter((m): m is MeetingSummary => m !== undefined);

  if (meetings.length === 0) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🛡️",
          title: "Compliance",
          meta: (
            <span>Caseload health, gate slippage, and case-manager load.</span>
          ),
        }}
        center={
          <EmptyState
            title="No meetings tracked yet"
            description={
              <>
                The compliance dashboard reports on meeting state across
                the district. When the team starts scheduling meetings,
                metrics will populate here. In development you can hit{" "}
                <Link href="/api/meetings/seed">/api/meetings/seed</Link> to
                populate sample data.
              </>
            }
          />
        }
        centerVariant="raw"
      />
    );
  }

  const byState = tallyByState(meetings);
  const stateRows = MEETING_STATES.map((s) => ({
    label: s.replace(/_/g, " "),
    count: byState.get(s) ?? 0,
  }));

  const clocks = tallyClocksAtRisk(meetings, asOf);
  const anyAtRisk =
    clocks.noticeOverdue.length > 0 ||
    clocks.conveneOverdue.length > 0 ||
    clocks.finalizePending.length > 0;
  const studentNameOf = (studentId: string): string => {
    const s = store.getStudent(studentId);
    return s !== undefined ? `${s.firstName} ${s.lastName}` : studentId;
  };

  // Caseload per CM: for each case-manager persona in the directory,
  // count the meetings whose student they manage. The store doesn't
  // yet expose "managers for a given student", so this is the
  // inverse query — fine at O(personas × students) for <1000 of
  // each.
  const cmLoads = new Map<string, number>();
  const cmPersonas = directory.filter((p) => p.kind === "case_manager");
  for (const cm of cmPersonas) {
    const cmStudentIds = new Set(store.listStudentIdsCaseManagedBy(cm.id));
    const count = meetings.filter((m) => cmStudentIds.has(m.studentId)).length;
    cmLoads.set(cm.displayName, count);
  }
  const cmRows = Array.from(cmLoads.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const totalAtRisk =
    clocks.noticeOverdue.length +
    clocks.conveneOverdue.length +
    clocks.finalizePending.length;

  return (
    <ListWorkspace
      titleBar={{
        icon: "🛡️",
        title: "Compliance",
        meta: (
          <span>
            {meetings.length} meeting{meetings.length === 1 ? "" : "s"} ·
            {" "}building-wide IEP caseload health, as of{" "}
            {asOf.toLocaleString()}
          </span>
        ),
      }}
      centerVariant="raw"
      right={
        <>
          <WidgetCard title="Clocks at risk">
            <ul className="flex flex-col gap-2">
              <WidgetStatRow
                label="Total at risk"
                value={String(totalAtRisk)}
              />
              <WidgetStatRow
                label="Notice overdue"
                value={String(clocks.noticeOverdue.length)}
              />
              <WidgetStatRow
                label="Convene overdue"
                value={String(clocks.conveneOverdue.length)}
              />
              <WidgetStatRow
                label="Finalize pending"
                value={String(clocks.finalizePending.length)}
              />
            </ul>
          </WidgetCard>
          <WidgetCard
            title="Caseload"
            subtitle={`${cmRows.length} case manager${cmRows.length === 1 ? "" : "s"}`}
          >
            <ul className="flex flex-col gap-2">
              <WidgetStatRow
                label="Total meetings"
                value={String(meetings.length)}
              />
              <WidgetStatRow
                label="Case managers"
                value={String(cmRows.length)}
              />
              <WidgetStatRow
                label="Avg / CM"
                value={
                  cmRows.length === 0
                    ? "—"
                    : (meetings.length / cmRows.length).toFixed(1)
                }
              />
            </ul>
          </WidgetCard>
        </>
      }
      center={
        <SectionStack level="section">
        <section data-section="clocks-at-risk">
          <SectionStack level="related">
            <SectionHeader label="Clocks at risk" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ClockCard
                id="notice-overdue"
                label="Notice overdue"
                description="5-day clock (§300.322) running with no notice sent"
                color="danger"
                meetings={clocks.noticeOverdue}
                studentNameOf={studentNameOf}
              />
              <ClockCard
                id="convene-overdue"
                label="Convene overdue"
                description="Scheduled time passed; meeting hasn't been marked held"
                color="warn"
                meetings={clocks.conveneOverdue}
                studentNameOf={studentNameOf}
              />
              <ClockCard
                id="finalize-pending"
                label="Finalize pending"
                description="In adjourned_recording awaiting signatures + lock"
                color="warn"
                meetings={clocks.finalizePending}
                studentNameOf={studentNameOf}
              />
            </div>
            {!anyAtRisk && (
              <p
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-meta)",
                  lineHeight: "var(--ui-text-meta-leading)",
                }}
              >
                Every active meeting is inside its statutory window.
              </p>
            )}
          </SectionStack>
        </section>

        <section data-section="state-distribution">
          <SectionStack level="related">
            <SectionHeader label="State distribution" />
            <Card className="px-4 py-4">
              <CssHistogram
                rows={stateRows}
                ariaLabel="Meetings count per ARD lifecycle state"
              />
              <p
                className="mt-3"
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-meta)",
                  lineHeight: "var(--ui-text-meta-leading)",
                }}
              >
                Shape tells you where the bottleneck is. A tall
                <code> notice_pending </code>
                bar means notices going out without follow-through;
                <code> adjourned_recording </code>
                means signature ceremonies stalling.
              </p>
            </Card>
          </SectionStack>
        </section>

        <section data-section="caseload-distribution">
          <SectionStack level="related">
            <SectionHeader label="Caseload distribution" />
            <Card className="px-4 py-4">
              {cmRows.length === 0 ? (
                <EmptyState
                  title="No case managers assigned yet"
                  description="Once students have a case manager linked, the caseload distribution will plot here."
                />
              ) : (
                <CssHistogram
                  rows={cmRows}
                  ariaLabel="Active meetings per case manager"
                />
              )}
              <p
                className="mt-3"
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-meta)",
                  lineHeight: "var(--ui-text-meta-leading)",
                }}
              >
                Active meetings each case manager is carrying. Imbalances
                here usually predict the next process breakdown.
              </p>
            </Card>
          </SectionStack>
        </section>
      </SectionStack>
      }
    />
  );
}
