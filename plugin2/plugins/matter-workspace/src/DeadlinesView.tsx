// DeadlinesView — presentation for the cross-caseload deadlines surface. Dumb:
// renders a DeadlinesVM, no API access (component-logic-separation.md). The
// tone→eyebrow mapping and the countdown formatting are presentation, so they
// live here.
import type { ReactNode } from "react";
import {
  EmptyState,
  Eyebrow,
  PageHeader,
  PageShell,
  Text,
  type EyebrowTone,
} from "@plugin/ui";
import { formatDeadlineCountdown, type DeadlineTone } from "@plugin/plugin-iep";
import type { DeadlineRowVM, DeadlinesVM } from "./deadlinesViewModel.js";

function toneToEyebrow(t: DeadlineTone): EyebrowTone {
  switch (t) {
    case "overdue":
    case "warn":
      return "warn";
    case "info":
      return "info";
    case "muted":
    default:
      return "muted";
  }
}

export function DeadlinesView({ vm }: { vm: DeadlinesVM }): ReactNode {
  return (
    <PageShell>
      <main
        data-component="deadlines-page"
        style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}
      >
        <PageHeader
          eyebrow={vm.copy.eyebrow}
          title={vm.copy.title}
          {...(vm.subtitle !== undefined ? { subtitle: vm.subtitle } : {})}
        />
        <div style={{ padding: "24px 24px 32px" }}>
          {vm.isEmpty ? (
            <EmptyState>{vm.copy.empty}</EmptyState>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {vm.overdue.length > 0 && (
                <DeadlineBucket label="Overdue" rows={vm.overdue} />
              )}
              {vm.thisWeek.length > 0 && (
                <DeadlineBucket label="This week" rows={vm.thisWeek} />
              )}
              {vm.thisMonth.length > 0 && (
                <DeadlineBucket label="This month" rows={vm.thisMonth} />
              )}
              {vm.later.length > 0 && (
                <DeadlineBucket label="Later" rows={vm.later} />
              )}
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}

function DeadlineBucket({
  label,
  rows,
}: {
  readonly label: string;
  readonly rows: readonly DeadlineRowVM[];
}): ReactNode {
  return (
    <section>
      <Text role="meta" as="h3">
        {label} · {rows.length}
      </Text>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
        {rows.map(({ deadline, matterTitle }) => (
          <a
            key={deadline.id}
            href={`/matters/${deadline.matterId}`}
            data-component="deadlines-row"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 16px",
              borderTop: "1px solid var(--ui-hairline)",
              textDecoration: "none",
              color: "inherit",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Text role="body-row" as="span">
                {matterTitle} · {deadline.label}
              </Text>
              <Text role="meta" as="span">
                Due {deadline.dueAt}
                {deadline.citation !== undefined ? ` · ${deadline.citation}` : ""}
              </Text>
            </div>
            <Eyebrow tone={toneToEyebrow(deadline.tone)} as="span">
              {formatDeadlineCountdown(deadline.dueAt)}
            </Eyebrow>
          </a>
        ))}
      </div>
    </section>
  );
}
