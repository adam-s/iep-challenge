// MatterListView — presentation for the home matter list. Dumb: renders a
// MatterListVM, no API access (component-logic-separation.md). Deadline date
// formatting + tone mapping are presentation and live here.
import type { ReactNode } from "react";
import {
  EmptyState,
  Eyebrow,
  FilterBar,
  PageHeader,
  PageShell,
  Text,
  WorkspaceCard,
  type SortOption,
} from "@plugin/ui";
import { formatDeadlineCountdown } from "@plugin/plugin-iep";
import type { MatterListVM, MatterRowVM } from "./matterListViewModel.js";
import styles from "./MatterListPage.module.css";

const SORT_OPTIONS: readonly SortOption[] = [
  { value: "urgency", label: "Next deadline" },
  { value: "title-asc", label: "Title A→Z" },
  { value: "title-desc", label: "Title Z→A" },
  { value: "grade", label: "Grade" },
  { value: "school", label: "School" },
];

function formatShortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: "short",
    month: "numeric",
    day: "numeric",
  });
}

export function MatterListView({ vm }: { vm: MatterListVM }): ReactNode {
  return (
    <PageShell>
      <main data-component="matter-list-page" className={styles.main}>
        <PageHeader
          eyebrow={vm.header.eyebrow}
          title={vm.header.title}
          subtitle={vm.subtitle}
        />
        <div data-page-body className={styles.body}>
          {vm.showAdminKpi && (
            <WorkspaceCard label="District at a glance">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 12,
                }}
              >
                <KpiTile label="Overdue" count={vm.kpi.overdue} href="/deadlines" tone={vm.kpi.overdue > 0 ? "warn" : "muted"} />
                <KpiTile label="Due this week" count={vm.kpi.dueThisWeek} href="/deadlines" tone={vm.kpi.dueThisWeek > 0 ? "info" : "muted"} />
                <KpiTile label="In-flight workflows" count={vm.kpi.inFlight} href="/workflows" tone="muted" />
                <KpiTile label="Awaiting parent" count={vm.kpi.awaitingParent} href="/workflows" tone={vm.kpi.awaitingParent > 0 ? "info" : "muted"} />
              </div>
            </WorkspaceCard>
          )}
          {vm.waitingOnYou.length > 0 && (
            <WorkspaceCard label={`Waiting on you · ${String(vm.waitingOnYou.length)}`}>
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                {vm.waitingOnYou.map((hit) => (
                  <li key={hit.key}>
                    <a
                      href={hit.href}
                      data-component="waiting-on-you-row"
                      data-act="workflow.open"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: 16,
                        padding: "10px 12px",
                        borderRadius: 6,
                        background: "var(--ui-canvas-soft)",
                        border: "1px solid var(--ui-hairline-soft)",
                        textDecoration: "none",
                        color: "inherit",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                        <Text role="body-row" as="span">
                          {hit.matterTitle} · {hit.typeLabel}
                        </Text>
                        <Text role="meta" as="span" color="var(--ui-muted)">
                          {hit.nextAction}
                        </Text>
                      </div>
                      <Eyebrow tone="info" as="span">
                        Open →
                      </Eyebrow>
                    </a>
                  </li>
                ))}
              </ul>
            </WorkspaceCard>
          )}
          <div data-component="matter-list" className={styles.list}>
            <FilterBar
              searchPlaceholder="Search matters by name, grade, or school…"
              sortOptions={SORT_OPTIONS}
              defaultSort={vm.defaultSort}
            />
            {vm.isEmpty ? (
              <EmptyState>
                {vm.query.length > 0 ? `No matters match "${vm.query}".` : vm.header.empty}
              </EmptyState>
            ) : (
              vm.rows.map((row) => <MatterRow key={row.id} row={row} />)
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}

function MatterRow({ row }: { row: MatterRowVM }): ReactNode {
  const next = row.nextDeadline;
  const nextLabel =
    next !== null
      ? `${next.label} · ${formatShortDate(next.dueAt)} (${formatDeadlineCountdown(next.dueAt)})`
      : null;
  const tone: "warn" | "info" | "muted" =
    next?.tone === "warn" || next?.tone === "overdue"
      ? "warn"
      : next?.tone === "info"
        ? "info"
        : "muted";
  return (
    <a
      href={`/matters/${row.id}`}
      data-component="matter-row"
      className={styles.row}
    >
      <div className={styles.titleColumn}>
        <Text role="body-row" as="span">
          {row.title}
        </Text>
        <Text role="meta" as="span">
          {row.grade} · {row.school}
        </Text>
      </div>
      {nextLabel !== null ? (
        <Eyebrow tone={tone} as="span">
          {nextLabel}
        </Eyebrow>
      ) : (
        <Text role="meta" as="span">
          No upcoming deadlines
        </Text>
      )}
    </a>
  );
}

function KpiTile({
  label,
  count,
  href,
  tone,
}: {
  readonly label: string;
  readonly count: number;
  readonly href: string;
  readonly tone: "warn" | "info" | "muted";
}): ReactNode {
  const colorByTone: Readonly<Record<typeof tone, string>> = {
    warn: "var(--ui-warn, #b45309)",
    info: "var(--ui-accent, #5e6ad2)",
    muted: "var(--ui-ink, #18181b)",
  };
  return (
    <a
      href={href}
      data-component="kpi-tile"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "12px 14px",
        borderRadius: 6,
        background: "var(--ui-canvas-soft)",
        border: "1px solid var(--ui-hairline-soft)",
        textDecoration: "none",
        color: "inherit",
      }}
    >
      <span
        style={{
          fontFamily: "var(--ui-font-mono)",
          fontSize: 26,
          lineHeight: 1,
          color: colorByTone[tone],
          fontWeight: 600,
        }}
      >
        {count}
      </span>
      <Eyebrow tone="muted" as="span">
        {label}
      </Eyebrow>
    </a>
  );
}
