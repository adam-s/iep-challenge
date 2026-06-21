"use client";

/**
 * TodayWorkspace — interactive shell for /today (iter 79n).
 *
 * Same composition as the iter-78c admin pages
 * (StaffWorkspace / StudentsWorkspace / AssignmentsWorkspace):
 *
 *   ViewsTabs (Today / Needs attention / On track)
 *   WorkspaceTitleBar (persona-aware greeting + meta + actions)
 *   InnerTabs (Table / Cards / Calendar)
 *   3-column body:
 *     Left   — CollapsibleCard + FacetList for Status + Grade
 *     Center — DataTable | PersonRow stack | DayTimeline
 *     Right  — Today's schedule widget + Attention summary + Distribution
 *
 * The Card tab preserves the iter-49 PersonRow narrative; the Table
 * tab adds a sortable bordered DataTable for dense scanning; the
 * Calendar tab lifts the right-rail DayTimeline into the center for
 * full-width day planning.
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  Avatar,
  Badge,
  BreakdownRow,
  CollapsibleCard,
  DataTable,
  DayTimeline,
  DensityToggle,
  EmptyState,
  FacetItem,
  FacetList,
  Link,
  ListWorkspace,
  PageToolbar,
  PersonRow,
  SectionStack,
  StatusDot,
  WidgetCard,
  WidgetStatRow,
  type BadgeTone,
  type DataTableColumn,
  type DayTimelineEvent,
  type DensityValue,
  type InnerTabsTab,
  type PageToolbarFilterChip,
  type StatusDotTone,
  type ViewsTabsTab,
} from "@plugin/ui";

export type TodayTone = "overdue" | "due" | "calm";

export interface TodayRow {
  readonly studentId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly grade: string | null;
  readonly homeLanguage: string;
  readonly meetingCount: number;
  readonly headline: string;
  readonly headlineTone: TodayTone;
  readonly nextStep: string | null;
  /** First non-finalized meeting (preferred), else first meeting, else null. */
  readonly nextMeetingId: string | null;
}

export type TodayDayEvent = DayTimelineEvent;

const TONE_LABEL: Record<TodayTone, string> = {
  overdue: "Overdue",
  due: "Due soon",
  calm: "On track",
};

const TONE_RANK: Record<TodayTone, number> = {
  overdue: 0,
  due: 1,
  calm: 2,
};

const TONE_BADGE: Record<TodayTone, BadgeTone & StatusDotTone> = {
  overdue: "danger",
  due: "accent",
  calm: "success",
};

const SAVED_VIEWS = [
  { id: "all", label: "Today" },
  { id: "attention", label: "Needs attention" },
  { id: "on_track", label: "On track" },
] as const;

const INNER_TAB_DEFS = [
  { id: "table", label: "Table" },
  { id: "cards", label: "Cards" },
  { id: "calendar", label: "Calendar" },
] as const;

/**
 * Cal7: lightweight shape of the next 3 calendar events for the
 * right-rail widget. The full CalendarEvent ships from
 * @plugin/plugin-calendar; this trimmed shape avoids leaking the
 * calendar package's whole API surface into the meetings plugin's
 * boundary.
 */
export interface UpcomingEvent {
  readonly id: string;
  readonly startIso: string;
  readonly title: string;
  readonly kind: string;
  readonly drillRoute: string;
}

export interface TodayWorkspaceProps {
  readonly title: string;
  readonly lede: string;
  readonly rows: readonly TodayRow[];
  readonly dayEvents: readonly TodayDayEvent[];
  /** Next 3 calendar events for this persona (next 14 days). */
  readonly upcomingEvents?: readonly UpcomingEvent[];
  /** When the persona is missing — show the sign-in CTA in the center. */
  readonly signInPrompt?: boolean;
}

export function TodayWorkspace(props: TodayWorkspaceProps): ReactNode {
  const [query, setQuery] = useState("");
  const [toneFilter, setToneFilter] = useState<Set<TodayTone>>(
    () => new Set(),
  );
  const [gradeFilter, setGradeFilter] = useState<Set<string>>(
    () => new Set(),
  );
  const [density, setDensity] = useState<DensityValue>("regular");
  const [view, setView] = useState<(typeof SAVED_VIEWS)[number]["id"]>(
    "all",
  );
  const [innerTabId, setInnerTabId] =
    useState<(typeof INNER_TAB_DEFS)[number]["id"]>("table");

  // Saved-view selection is a hard switch on the tone filter so the
  // facets and the views strip stay coherent — same pattern as
  // StudentsWorkspace.
  const onViewChange = (id: typeof view): void => {
    setView(id);
    if (id === "all") setToneFilter(new Set());
    else if (id === "attention")
      setToneFilter(new Set(["overdue", "due"] as TodayTone[]));
    else setToneFilter(new Set(["calm"] as TodayTone[]));
  };

  const toneCounts = useMemo(() => {
    const map = new Map<TodayTone, number>();
    for (const r of props.rows)
      map.set(r.headlineTone, (map.get(r.headlineTone) ?? 0) + 1);
    return map;
  }, [props.rows]);

  const gradeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of props.rows) {
      const k = r.grade ?? "—";
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [props.rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.rows.filter((r) => {
      if (toneFilter.size > 0 && !toneFilter.has(r.headlineTone))
        return false;
      if (gradeFilter.size > 0 && !gradeFilter.has(r.grade ?? "—"))
        return false;
      if (q.length === 0) return true;
      const hay = `${r.firstName} ${r.lastName} ${r.grade ?? ""} ${r.homeLanguage} ${r.headline}`.toLowerCase();
      return hay.includes(q);
    });
  }, [props.rows, query, toneFilter, gradeFilter]);

  // Always tone-sort within whatever subset survived filtering — the
  // page's whole purpose is "what needs attention surfaces first".
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const t = TONE_RANK[a.headlineTone] - TONE_RANK[b.headlineTone];
      if (t !== 0) return t;
      return a.lastName.localeCompare(b.lastName);
    });
  }, [filtered]);

  const toggleTone = (t: TodayTone): void => {
    setToneFilter((cur) => {
      const next = new Set(cur);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
    setView("all");
  };
  const toggleGrade = (g: string): void => {
    setGradeFilter((cur) => {
      const next = new Set(cur);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      return next;
    });
  };

  const filterChips: PageToolbarFilterChip[] = useMemo(() => {
    const chips: PageToolbarFilterChip[] = [];
    for (const t of toneFilter) {
      chips.push({
        id: `tone:${t}`,
        label: TONE_LABEL[t],
        active: true,
        onClick: () => toggleTone(t),
      });
    }
    for (const g of gradeFilter) {
      chips.push({
        id: `grade:${g}`,
        label: g === "—" ? "No grade" : `Grade ${g}`,
        active: true,
        onClick: () => toggleGrade(g),
      });
    }
    return chips;
  }, [toneFilter, gradeFilter]);

  const viewTabs: ViewsTabsTab[] = SAVED_VIEWS.map((v) => ({
    id: v.id,
    label: v.label,
    active: v.id === view,
    onClick: () => onViewChange(v.id),
  }));

  const innerTabs: InnerTabsTab[] = INNER_TAB_DEFS.map((t) => ({
    id: t.id,
    label: t.label,
    onClick: () => setInnerTabId(t.id),
  }));

  const sortedGrades = [...gradeCounts.keys()].sort((a, b) => {
    if (a === "—") return 1;
    if (b === "—") return -1;
    const na = Number(a);
    const nb = Number(b);
    if (Number.isNaN(na) || Number.isNaN(nb)) return a.localeCompare(b);
    return na - nb;
  });

  const columns: DataTableColumn<TodayRow>[] = [
    {
      id: "name",
      header: "Name",
      sortValue: (r) => `${r.lastName} ${r.firstName}`,
      minWidth: 220,
      cell: (r) => (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={`${r.firstName} ${r.lastName}`} size="sm" />
          <div className="min-w-0">
            <div
              className="truncate font-medium text-ink"
              
            >
              <Link
                href={
                  r.nextMeetingId !== null
                    ? `/meetings/${r.nextMeetingId}`
                    : `/students/${r.studentId}`
                }
                style={{ color: "inherit" }}
              >
                {r.firstName} {r.lastName}
              </Link>
            </div>
            <div
              className="truncate"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
                lineHeight: "var(--ui-text-label-leading)",
              }}
            >
              {r.grade !== null ? `Grade ${r.grade}` : "No grade"}
              {r.homeLanguage !== "English" ? ` · ${r.homeLanguage}` : ""}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortValue: (r) => TONE_RANK[r.headlineTone],
      width: 220,
      cell: (r) => {
        const tone = TONE_BADGE[r.headlineTone];
        return (
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={tone} title={r.headline} />
            <Badge tone={tone} appearance="subtle" size="md">
              {r.headline}
            </Badge>
          </span>
        );
      },
    },
    {
      id: "next_step",
      header: "Next step",
      sortValue: (r) => r.nextStep,
      minWidth: 260,
      cell: (r) =>
        r.nextStep !== null ? (
          <span className="text-ink-soft">{r.nextStep}</span>
        ) : null,
    },
    {
      id: "meetings",
      header: "Meetings",
      align: "right",
      numeric: true,
      sortValue: (r) => r.meetingCount,
      width: 100,
      cell: (r) => String(r.meetingCount),
    },
  ];

  if (props.signInPrompt === true) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "☀️",
          title: props.title,
          meta: <span>{props.lede}</span>,
        }}
        center={
          <EmptyState
            title="No persona is active"
            description="Pick a persona to see your daily landing — caseload, deadlines, and today's events."
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  if (props.rows.length === 0) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "☀️",
          title: props.title,
          meta: <span>{props.lede}</span>,
        }}
        center={
          <EmptyState
            title="No students linked to you yet"
            description={
              <>
                When you're assigned to a student — by case manager,
                family link, or teaching relationship — they will appear
                here. In development you can hit{" "}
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

  const overdue = toneCounts.get("overdue") ?? 0;
  const due = toneCounts.get("due") ?? 0;
  const calm = toneCounts.get("calm") ?? 0;

  return (
    <ListWorkspace
      views={{ tabs: viewTabs, newViewLabel: "+ View" }}
      titleBar={{
        icon: "☀️",
        title: props.title,
        meta: (
          <span>
            {props.rows.length} student{props.rows.length === 1 ? "" : "s"} ·{" "}
            {props.lede}
          </span>
        ),
      }}
      innerTabs={{ tabs: innerTabs, activeId: innerTabId }}
      left={
        <>
          <CollapsibleCard
            title="Status"
            defaultOpen
            headerRight={
              toneFilter.size > 0 ? (
                <button
                  type="button"
                  onClick={() => setToneFilter(new Set())}
                  className="text-xs underline text-muted"
                  
                >
                  Clear
                </button>
              ) : undefined
            }
          >
            <FacetList>
              {(["overdue", "due", "calm"] as TodayTone[])
                .filter((t) => toneCounts.has(t))
                .map((t) => (
                  <FacetItem
                    key={t}
                    label={TONE_LABEL[t]}
                    count={toneCounts.get(t) ?? 0}
                    checked={toneFilter.has(t)}
                    onChange={() => toggleTone(t)}
                    tone={TONE_BADGE[t]}
                  />
                ))}
            </FacetList>
          </CollapsibleCard>
          {sortedGrades.length > 1 && (
            <CollapsibleCard
              title="Grade"
              defaultOpen={false}
              headerRight={
                gradeFilter.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setGradeFilter(new Set())}
                    className="text-xs underline text-muted"
                    
                  >
                    Clear
                  </button>
                ) : undefined
              }
            >
              <FacetList>
                {sortedGrades.map((g) => (
                  <FacetItem
                    key={g}
                    label={g === "—" ? "No grade" : `Grade ${g}`}
                    count={gradeCounts.get(g) ?? 0}
                    checked={gradeFilter.has(g)}
                    onChange={() => toggleGrade(g)}
                  />
                ))}
              </FacetList>
            </CollapsibleCard>
          )}
        </>
      }
      centerVariant={innerTabId === "table" ? "card" : "raw"}
      center={
        innerTabId === "table" ? (
          <>
            <PageToolbar
              searchValue={query}
              onSearchChange={setQuery}
              searchPlaceholder="Search by name, grade, language, status…"
              filterChips={filterChips}
              densityToggle={
                <DensityToggle value={density} onChange={setDensity} />
              }
            />
            <div className="flex-1 min-h-0 overflow-auto">
              <DataTable<TodayRow>
                columns={columns}
                rows={sorted}
                rowKey={(r) => r.studentId}
                density={density}
                empty={
                  <EmptyState
                    title="No students match this filter"
                    description="Clear or widen the filter to see more of your caseload."
                  />
                }
              />
            </div>
          </>
        ) : innerTabId === "cards" ? (
          <SectionStack level="related" as="ul">
            {sorted.map((row) => {
              const tone = TONE_BADGE[row.headlineTone];
              const headlineColor =
                row.headlineTone === "overdue"
                  ? "var(--ui-danger)"
                  : row.headlineTone === "due"
                    ? "var(--ui-accent)"
                    : "var(--ui-muted)";
              const href =
                row.nextMeetingId !== null
                  ? `/meetings/${row.nextMeetingId}`
                  : `/students/${row.studentId}`;
              return (
                <PersonRow
                  key={row.studentId}
                  as="li"
                  variant="card"
                  density="comfortable"
                  href={href}
                  testId={row.studentId}
                  person={{
                    id: row.studentId,
                    displayName: `${row.firstName} ${row.lastName}`,
                    role:
                      row.grade !== null
                        ? `Grade ${row.grade}${row.homeLanguage !== "English" ? ` · ${row.homeLanguage}` : ""}`
                        : null,
                  }}
                  trailing={
                    <span className="flex flex-col items-end gap-0.5 text-right">
                      <span className="inline-flex items-center gap-1.5">
                        <StatusDot tone={tone} />
                        <span
                          className="font-medium"
                          style={{
                            color: headlineColor,
                            fontSize: "var(--ui-text-body)",
                            lineHeight: "var(--ui-text-body-leading)",
                          }}
                        >
                          {row.headline}
                        </span>
                      </span>
                      {row.nextStep !== null && (
                        <span
                          style={{
                            color: "var(--ui-subtle)",
                            fontSize: "var(--ui-text-label)",
                            lineHeight: "var(--ui-text-label-leading)",
                          }}
                        >
                          → {row.nextStep}
                        </span>
                      )}
                    </span>
                  }
                />
              );
            })}
          </SectionStack>
        ) : (
          <div
            className="rounded-[var(--ui-radius-md)] border p-4"
            style={{
              background: "var(--ui-surface)",
              borderColor: "var(--ui-hairline)",
            }}
          >
            <h2
              className="mb-3"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
                letterSpacing: "var(--ui-tracking-eyebrow)",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              Today's schedule — full day
            </h2>
            <DayTimeline
              events={props.dayEvents}
              emptyMessage="No meetings scheduled for today — the timeline picks up the moment one is proposed."
            />
          </div>
        )
      }
      right={
        <>
          <WidgetCard
            title="Today's schedule"
            subtitle={
              props.dayEvents.length > 0
                ? `${String(props.dayEvents.length)} meeting${props.dayEvents.length === 1 ? "" : "s"}`
                : "Day calendar"
            }
          >
            <DayTimeline
              events={props.dayEvents}
              emptyMessage="No meetings scheduled for today — the timeline picks up the moment one is proposed."
            />
          </WidgetCard>
          {/* Cal7: next 3 calendar events in the 14-day window */}
          {props.upcomingEvents !== undefined &&
            props.upcomingEvents.length > 0 && (
              <WidgetCard
                title="What's coming up"
                subtitle="Next events on your calendar"
                headerRight={
                  <Link href="/calendar" className="text-meta text-accent">
                    View calendar →
                  </Link>
                }
              >
                <ul className="flex flex-col gap-2">
                  {props.upcomingEvents.map((e) => (
                    <li key={e.id}>
                      <Link
                        href={e.drillRoute}
                        className="flex items-baseline gap-3"
                      >
                        <span
                          className="text-meta tabular-nums text-muted shrink-0"
                          style={{ minWidth: 88 }}
                        >
                          {formatUpcomingDate(e.startIso)}
                        </span>
                        <span className="min-w-0 flex-1 text-meta text-ink truncate">
                          {e.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </WidgetCard>
            )}
          <WidgetCard title="Attention summary">
            <ul className="flex flex-col gap-2">
              <WidgetStatRow
                label="Students"
                value={String(props.rows.length)}
              />
              <WidgetStatRow label="Overdue" value={String(overdue)} />
              <WidgetStatRow label="Due soon" value={String(due)} />
              <WidgetStatRow label="On track" value={String(calm)} />
            </ul>
          </WidgetCard>
          <WidgetCard
            title="Distribution"
            subtitle="What needs attention vs what's calm"
          >
            <ul className="flex flex-col gap-1.5">
              <BreakdownRow
                label="Overdue"
                count={overdue}
                total={props.rows.length}
                tone="danger"
              />
              <BreakdownRow
                label="Due soon"
                count={due}
                total={props.rows.length}
                tone="accent"
              />
              <BreakdownRow
                label="On track"
                count={calm}
                total={props.rows.length}
                tone="success"
              />
            </ul>
          </WidgetCard>
        </>
      }
    />
  );
}

/**
 * Cal7: short upcoming-event timestamp for the right-rail widget.
 *   - Same day: "2:30 PM"
 *   - Same week: "Wed · 2:30 PM"
 *   - Beyond: "May 28"
 */
function formatUpcomingDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const diffMs = d.getTime() - now.getTime();
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  if (diffMs >= 0 && diffMs < oneWeekMs) {
    const dayShort = d.toLocaleDateString(undefined, { weekday: "short" });
    const timeStr = d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${dayShort} · ${timeStr}`;
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
