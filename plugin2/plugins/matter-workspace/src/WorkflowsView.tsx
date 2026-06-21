// WorkflowsView — presentation for the /workflows dashboard. Dumb: takes a
// WorkflowsVM from workflowsView() and renders it, no API access
// (component-logic-separation.md). The lifecycle ribbon is itself a dumb
// component that reads the workflow data carried on each hit.
import type { ReactNode } from "react";
import { EmptyState, Eyebrow, PageHeader, PageShell, Text } from "@plugin/ui";
import { WorkflowLifecycleRibbon } from "./lifecycle/WorkflowLifecycleRibbon.js";
import type { WorkflowHitVM, WorkflowsVM } from "./workflowsViewModel.js";

export function WorkflowsView({ vm }: { vm: WorkflowsVM }): ReactNode {
  return (
    <PageShell>
      <main
        data-component="workflows-page"
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        <PageHeader
          eyebrow={vm.copy.eyebrow}
          title={vm.copy.title}
          subtitle={vm.copy.subtitle}
        />
        <div
          style={{
            padding: "24px 24px 32px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          {vm.isEmpty ? (
            <EmptyState>No workflows in flight.</EmptyState>
          ) : (
            <>
              {vm.yours.length > 0 && (
                <Section label="Waiting on you" tone="accent" count={vm.yours.length}>
                  {vm.yours.map((h) => (
                    <WorkflowRow key={h.workflow.id} hit={h} highlight />
                  ))}
                </Section>
              )}
              {vm.others.length > 0 && (
                <Section label="In flight" tone="muted" count={vm.others.length}>
                  {vm.others.map((h) => (
                    <WorkflowRow key={h.workflow.id} hit={h} />
                  ))}
                </Section>
              )}
              {vm.closedRecent.length > 0 && (
                <Section
                  label="Recently closed"
                  tone="muted"
                  count={vm.closedRecent.length}
                >
                  {vm.closedRecent.map((h) => (
                    <WorkflowRow key={h.workflow.id} hit={h} closed />
                  ))}
                </Section>
              )}
            </>
          )}
        </div>
      </main>
    </PageShell>
  );
}

function Section({
  label,
  count,
  tone,
  children,
}: {
  readonly label: string;
  readonly count: number;
  readonly tone: "accent" | "muted";
  readonly children: ReactNode;
}): ReactNode {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <Eyebrow tone={tone === "accent" ? "default" : "muted"} as="h2">
          {label}
        </Eyebrow>
        <span
          style={{
            fontFamily: "var(--ui-font-mono)",
            fontSize: 11,
            color: "var(--ui-subtle)",
          }}
        >
          · {count}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {children}
      </div>
    </section>
  );
}

function WorkflowRow({
  hit,
  highlight,
  closed,
}: {
  readonly hit: WorkflowHitVM;
  readonly highlight?: boolean;
  readonly closed?: boolean;
}): ReactNode {
  return (
    <a
      href={hit.href}
      data-component="workflows-row"
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(220px, 1fr) minmax(280px, 2fr) auto",
        alignItems: "center",
        gap: 16,
        padding: "14px 16px",
        border: `1px solid ${highlight ? "var(--ui-accent-soft-border)" : "var(--ui-hairline)"}`,
        background: highlight
          ? "var(--ui-accent-soft)"
          : closed === true
            ? "var(--ui-canvas-soft)"
            : "var(--ui-surface)",
        borderRadius: 10,
        textDecoration: "none",
        color: "inherit",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Eyebrow tone="subtle" as="span">
          {hit.typeLabel}
        </Eyebrow>
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--ui-ink)" }}>
          {hit.matterTitle}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {!(closed === true) && hit.nextAction !== undefined && (
          <Text role="body-row" as="span">
            {hit.nextAction}
          </Text>
        )}
        <div style={{ minWidth: 240 }}>
          <WorkflowLifecycleRibbon workflow={hit.workflow} />
        </div>
      </div>
      <Eyebrow
        as="span"
        style={{
          color:
            closed === true
              ? "var(--ui-muted)"
              : highlight
                ? "var(--ui-accent-strong)"
                : "var(--ui-ink-soft)",
          whiteSpace: "nowrap",
        }}
      >
        {hit.humanState}
      </Eyebrow>
    </a>
  );
}
