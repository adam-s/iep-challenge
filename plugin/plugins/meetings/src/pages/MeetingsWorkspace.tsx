"use client";

/**
 * MeetingsWorkspace — interactive shell for /meetings (iter 79o).
 *
 * Mirror of StudentsWorkspace / StaffWorkspace / AssignmentsWorkspace
 * and the iter-79n TodayWorkspace:
 *
 *   ViewsTabs (All / This week / Overdue / Later / Finalized)
 *   WorkspaceTitleBar (📅 + meta + RealtimeRefresh)
 *   InnerTabs (Table / Cards / Calendar)
 *   3-column body:
 *     Left   — CollapsibleCard + FacetList for Bucket + State
 *     Center — DataTable | ItemRow stack | DayTimeline
 *     Right  — Today's schedule + Pipeline + Bucket distribution
 *
 * The Cards tab preserves the iter-79b bucket-section stack
 * (This week / Later / Finalized) for users who prefer the
 * narrative; the Table tab adds the sortable DataTable for dense
 * scanning; the Calendar tab lifts a full-width DayTimeline of
 * today's meetings into the center.
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  Badge,
  BreakdownRow,
  CollapsibleCard,
  DataTable,
  DayTimeline,
  DensityToggle,
  EmptyState,
  FacetItem,
  FacetList,
  ItemRow,
  Link,
  ListWorkspace,
  PageToolbar,
  RealtimeRefresh,
  SectionHeader,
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

export type MeetingBucket = "this-week" | "later" | "done";

export interface MeetingRow {
  readonly meetingId: string;
  readonly studentId: string;
  readonly studentDisplayName: string | null;
  readonly state: string;
  readonly scheduledAt: string | null;
  readonly createdAt: string;
  readonly nextGateLabel: string;
  readonly daysToNextGate: number | null;
  readonly bucket: MeetingBucket;
}

export type MeetingDayEvent = DayTimelineEvent;

const BUCKET_LABEL: Record<MeetingBucket, string> = {
  "this-week": "This week",
  later: "Later",
  done: "Finalized",
};

const BUCKET_TONE: Record<MeetingBucket, BadgeTone & StatusDotTone> = {
  "this-week": "danger",
  later: "accent",
  done: "success",
};

const BUCKET_ORDER: readonly MeetingBucket[] = ["this-week", "later", "done"];

const SAVED_VIEWS = [
  { id: "all", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "this-week", label: "This week" },
  { id: "later", label: "Later" },
  { id: "done", label: "Finalized" },
] as const;

const INNER_TAB_DEFS = [
  { id: "table", label: "Table" },
  { id: "cards", label: "Cards" },
  { id: "calendar", label: "Calendar" },
] as const;

const STATE_LABEL: Record<string, string> = {
  proposed: "Proposed",
  notice_pending: "Notice pending",
  in_meeting: "In meeting",
  reconciled: "Reconciled",
  recess_pending: "Recess pending",
  adjourned_recording: "Adjourned",
  forced_implementation: "Forced impl.",
  finalized_locked: "Finalized",
};

const REALTIME_EVENTS = [
  "meeting.notice_sent",
  "meeting.convened",
  "meeting.consensus_reached",
  "meeting.scheduled",
  "meeting.decision_recorded",
] as const;

function formatCountdown(label: string, days: number | null): string {
  if (days === null) return label;
  if (days === 0) return label;
  if (days < 0) {
    const ago = -days;
    if (ago === 1) return `${label} · 1d ago`;
    return `${label} · ${String(ago)}d ago`;
  }
  if (days === 1) return `${label} · in 1d`;
  return `${label} · in ${String(days)}d`;
}

function rowTone(row: MeetingRow): BadgeTone & StatusDotTone {
  if (row.daysToNextGate !== null && row.daysToNextGate < 0) return "danger";
  if (row.bucket === "this-week") return "accent";
  if (row.bucket === "done") return "success";
  return "neutral";
}

export interface MeetingsWorkspaceProps {
  readonly rows: readonly MeetingRow[];
  readonly dayEvents: readonly MeetingDayEvent[];
  readonly scopeDescription: string;
  /** No persona — show sign-in CTA in the center. */
  readonly signInPrompt?: boolean;
  /** Unsupported persona kind — show roadmap framing. */
  readonly viewerKind?: string;
}

export function MeetingsWorkspace(
  props: MeetingsWorkspaceProps,
): ReactNode {
  const [query, setQuery] = useState("");
  const [bucketFilter, setBucketFilter] = useState<Set<MeetingBucket>>(
    () => new Set(),
  );
  const [stateFilter, setStateFilter] = useState<Set<string>>(
    () => new Set(),
  );
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [density, setDensity] = useState<DensityValue>("regular");
  const [view, setView] =
    useState<(typeof SAVED_VIEWS)[number]["id"]>("all");
  const [innerTabId, setInnerTabId] =
    useState<(typeof INNER_TAB_DEFS)[number]["id"]>("table");

  // Saved-view click is a hard switch on the bucket/overdue filters
  // so views + facet cards stay coherent (same pattern as
  // StudentsWorkspace + TodayWorkspace).
  const onViewChange = (id: typeof view): void => {
    setView(id);
    setStateFilter(new Set());
    if (id === "all") {
      setBucketFilter(new Set());
      setOverdueOnly(false);
    } else if (id === "overdue") {
      setBucketFilter(new Set());
      setOverdueOnly(true);
    } else {
      setBucketFilter(new Set([id as MeetingBucket]));
      setOverdueOnly(false);
    }
  };

  const bucketCounts = useMemo(() => {
    const map = new Map<MeetingBucket, number>();
    for (const r of props.rows)
      map.set(r.bucket, (map.get(r.bucket) ?? 0) + 1);
    return map;
  }, [props.rows]);

  const stateCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of props.rows)
      map.set(r.state, (map.get(r.state) ?? 0) + 1);
    return map;
  }, [props.rows]);

  const overdueCount = useMemo(
    () =>
      props.rows.filter(
        (r) => r.daysToNextGate !== null && r.daysToNextGate < 0,
      ).length,
    [props.rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.rows.filter((r) => {
      if (bucketFilter.size > 0 && !bucketFilter.has(r.bucket)) return false;
      if (stateFilter.size > 0 && !stateFilter.has(r.state)) return false;
      if (overdueOnly && (r.daysToNextGate === null || r.daysToNextGate >= 0))
        return false;
      if (q.length === 0) return true;
      const hay = `${r.studentDisplayName ?? ""} ${r.state} ${r.nextGateLabel}`.toLowerCase();
      return hay.includes(q);
    });
  }, [props.rows, query, bucketFilter, stateFilter, overdueOnly]);

  // Always rank by next-gate countdown first (overdue/today/tomorrow
  // before later), then by scheduled date.
  const sortFn = (a: MeetingRow, b: MeetingRow): number => {
    if (a.daysToNextGate === null && b.daysToNextGate === null) return 0;
    if (a.daysToNextGate === null) return 1;
    if (b.daysToNextGate === null) return -1;
    return a.daysToNextGate - b.daysToNextGate;
  };
  const sorted = useMemo(
    () => [...filtered].sort(sortFn),
    [filtered],
  );

  const toggleBucket = (b: MeetingBucket): void => {
    setBucketFilter((cur) => {
      const next = new Set(cur);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });
    setView("all");
  };
  const toggleState = (s: string): void => {
    setStateFilter((cur) => {
      const next = new Set(cur);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  };
  const toggleOverdue = (): void => {
    setOverdueOnly((v) => !v);
    setView("all");
  };

  const filterChips: PageToolbarFilterChip[] = useMemo(() => {
    const chips: PageToolbarFilterChip[] = [];
    if (overdueOnly)
      chips.push({
        id: "overdue",
        label: "Overdue only",
        active: true,
        onClick: () => toggleOverdue(),
      });
    for (const b of bucketFilter) {
      chips.push({
        id: `bucket:${b}`,
        label: BUCKET_LABEL[b],
        active: true,
        onClick: () => toggleBucket(b),
      });
    }
    for (const s of stateFilter) {
      chips.push({
        id: `state:${s}`,
        label: STATE_LABEL[s] ?? s,
        active: true,
        onClick: () => toggleState(s),
      });
    }
    return chips;
  }, [bucketFilter, stateFilter, overdueOnly]);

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

  const columns: DataTableColumn<MeetingRow>[] = [
    {
      id: "student",
      header: "Student",
      sortValue: (r) => r.studentDisplayName ?? r.studentId,
      minWidth: 220,
      cell: (r) => (
        <Link
          href={`/meetings/${r.meetingId}`}
          style={{ color: "var(--ui-ink)", fontWeight: 500 }}
        >
          {r.studentDisplayName ?? r.studentId}
        </Link>
      ),
    },
    {
      id: "state",
      header: "State",
      sortValue: (r) => r.state,
      width: 160,
      cell: (r) => (
        <span className="text-ink-soft">
          {STATE_LABEL[r.state] ?? r.state}
        </span>
      ),
    },
    {
      id: "scheduled",
      header: "Scheduled",
      sortValue: (r) =>
        r.scheduledAt !== null ? Date.parse(r.scheduledAt) : null,
      width: 140,
      cell: (r) =>
        r.scheduledAt !== null
          ? new Date(r.scheduledAt).toLocaleDateString()
          : null,
    },
    {
      id: "next_gate",
      header: "Next gate",
      sortValue: (r) => r.daysToNextGate,
      width: 220,
      cell: (r) => {
        const tone = rowTone(r);
        return (
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={tone} />
            <Badge tone={tone} appearance="subtle" size="md">
              {formatCountdown(r.nextGateLabel, r.daysToNextGate)}
            </Badge>
          </span>
        );
      },
    },
  ];

  if (props.signInPrompt === true) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "📅",
          title: "Meetings",
          meta: <span>{props.scopeDescription}</span>,
        }}
        center={
          <EmptyState
            title="No persona is active"
            description="Pick a persona to see the meetings that belong to that role."
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  if (props.viewerKind !== undefined) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "📅",
          title: "Meetings",
          meta: <span>{props.scopeDescription}</span>,
        }}
        center={
          <EmptyState
            title={`Dashboard for ${props.viewerKind} is on the roadmap`}
            description={
              <>
                The meetings dashboard tuned for{" "}
                <code>{props.viewerKind}</code> hasn't been built yet. To
                preview the case-manager dashboard,{" "}
                <Link href="/admin/persona">switch to Casey Liu</Link>.
              </>
            }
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
          icon: "📅",
          title: "Meetings",
          meta: <span>{props.scopeDescription}</span>,
        }}
        center={
          <EmptyState
            title="No meetings on your caseload yet"
            description={
              <>
                When the team schedules an IEP meeting, it will land here.
                In development you can hit{" "}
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

  const sortedStates = [...stateCounts.keys()].sort(
    (a, b) =>
      (stateCounts.get(b) ?? 0) - (stateCounts.get(a) ?? 0) ||
      a.localeCompare(b),
  );

  // Bucket-grouped sections for the Cards inner tab.
  const bucketSections = BUCKET_ORDER.map((b) => ({
    key: b,
    title: BUCKET_LABEL[b],
    description:
      b === "this-week"
        ? "Overdue + the next 7 days. Act here first."
        : b === "later"
          ? "Future-scheduled or no schedule yet."
          : "Locked; no next action.",
    items: sorted.filter((r) => r.bucket === b),
  }));

  return (
    <>
      <RealtimeRefresh on={REALTIME_EVENTS} />
      <ListWorkspace
        views={{ tabs: viewTabs, newViewLabel: "+ View" }}
        titleBar={{
          icon: "📅",
          title: "Meetings",
          meta: (
            <span>
              {props.rows.length} meeting{props.rows.length === 1 ? "" : "s"}{" "}
              · {props.scopeDescription}
            </span>
          ),
        }}
        innerTabs={{ tabs: innerTabs, activeId: innerTabId }}
        left={
          <>
            <CollapsibleCard
              title="Bucket"
              defaultOpen
              headerRight={
                bucketFilter.size > 0 || overdueOnly ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBucketFilter(new Set());
                      setOverdueOnly(false);
                    }}
                    className="text-xs underline text-muted"
                    
                  >
                    Clear
                  </button>
                ) : undefined
              }
            >
              <FacetList>
                {overdueCount > 0 && (
                  <FacetItem
                    label="Overdue"
                    count={overdueCount}
                    checked={overdueOnly}
                    onChange={() => toggleOverdue()}
                    tone="danger"
                  />
                )}
                {BUCKET_ORDER.filter((b) => bucketCounts.has(b)).map((b) => (
                  <FacetItem
                    key={b}
                    label={BUCKET_LABEL[b]}
                    count={bucketCounts.get(b) ?? 0}
                    checked={bucketFilter.has(b)}
                    onChange={() => toggleBucket(b)}
                    tone={BUCKET_TONE[b]}
                  />
                ))}
              </FacetList>
            </CollapsibleCard>
            {sortedStates.length > 1 && (
              <CollapsibleCard
                title="State"
                defaultOpen={false}
                headerRight={
                  stateFilter.size > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStateFilter(new Set())}
                      className="text-xs underline text-muted"
                      
                    >
                      Clear
                    </button>
                  ) : undefined
                }
              >
                <FacetList>
                  {sortedStates.map((s) => (
                    <FacetItem
                      key={s}
                      label={STATE_LABEL[s] ?? s}
                      count={stateCounts.get(s) ?? 0}
                      checked={stateFilter.has(s)}
                      onChange={() => toggleState(s)}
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
                searchPlaceholder="Search by student, state, next gate…"
                filterChips={filterChips}
                densityToggle={
                  <DensityToggle value={density} onChange={setDensity} />
                }
              />
              <div className="flex-1 min-h-0 overflow-auto">
                <DataTable<MeetingRow>
                  columns={columns}
                  rows={sorted}
                  rowKey={(r) => r.meetingId}
                  density={density}
                  empty={
                    <EmptyState
                      title="No meetings match this filter"
                      description="Clear or widen the filter to see more meetings."
                    />
                  }
                />
              </div>
            </>
          ) : innerTabId === "cards" ? (
            <SectionStack level="section">
              {bucketSections.map((section) => {
                if (section.items.length === 0) return null;
                return (
                  <section
                    key={section.key}
                    data-meetings-bucket={section.key}
                  >
                    <SectionStack level="related">
                      <div>
                        <SectionHeader
                          label={section.title}
                          count={section.items.length}
                        />
                        <p
                          className="mt-1"
                          style={{
                            color: "var(--ui-subtle)",
                            fontSize: "var(--ui-text-meta)",
                            lineHeight: "var(--ui-text-meta-leading)",
                          }}
                        >
                          {section.description}
                        </p>
                      </div>
                      <SectionStack level="tight" as="ul">
                        {section.items.map((row) => {
                          const tone = rowTone(row);
                          return (
                            <ItemRow
                              key={row.meetingId}
                              as="li"
                              variant="card"
                              density="comfortable"
                              href={`/meetings/${row.meetingId}`}
                              testId={`meeting-${row.meetingId}`}
                              primary={
                                row.studentDisplayName ?? row.studentId
                              }
                              secondary={
                                row.scheduledAt !== null
                                  ? `Scheduled ${new Date(row.scheduledAt).toLocaleDateString()}`
                                  : "Not yet scheduled"
                              }
                              trailing={
                                <span className="inline-flex items-center gap-1.5">
                                  <StatusDot tone={tone} />
                                  <Badge
                                    tone={tone}
                                    appearance="subtle"
                                    size="md"
                                  >
                                    {formatCountdown(
                                      row.nextGateLabel,
                                      row.daysToNextGate,
                                    )}
                                  </Badge>
                                </span>
                              }
                            />
                          );
                        })}
                      </SectionStack>
                    </SectionStack>
                  </section>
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
            <WidgetCard title="Pipeline">
              <ul className="flex flex-col gap-2">
                <WidgetStatRow
                  label="Total meetings"
                  value={String(props.rows.length)}
                />
                <WidgetStatRow
                  label="Overdue"
                  value={String(overdueCount)}
                />
                <WidgetStatRow
                  label="This week"
                  value={String(bucketCounts.get("this-week") ?? 0)}
                />
                <WidgetStatRow
                  label="Later"
                  value={String(bucketCounts.get("later") ?? 0)}
                />
                <WidgetStatRow
                  label="Finalized"
                  value={String(bucketCounts.get("done") ?? 0)}
                />
              </ul>
            </WidgetCard>
            <WidgetCard title="Bucket distribution">
              <ul className="flex flex-col gap-1.5">
                <BreakdownRow
                  label="This week"
                  count={bucketCounts.get("this-week") ?? 0}
                  total={props.rows.length}
                  tone="danger"
                />
                <BreakdownRow
                  label="Later"
                  count={bucketCounts.get("later") ?? 0}
                  total={props.rows.length}
                  tone="accent"
                />
                <BreakdownRow
                  label="Finalized"
                  count={bucketCounts.get("done") ?? 0}
                  total={props.rows.length}
                  tone="success"
                />
              </ul>
            </WidgetCard>
          </>
        }
      />
    </>
  );
}
