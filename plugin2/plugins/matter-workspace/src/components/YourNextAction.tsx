// YourNextAction — hero callout at the top of the matter overview.
// When one or more active workflows are waiting on the current
// viewer (or on the viewer's team), surface the next action with a
// big link straight to that workflow's detail page.
//
// Replaces "go find your action somewhere on this page" with "your
// action is the first thing you see." The verdict-gate magic for
// every persona.

import type { ReactNode } from "react";
import { Eyebrow } from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import { LIFECYCLE_SPECS } from "../lifecycle/specs.js";

export interface YourNextActionProps {
  readonly workflows: readonly Workflow[];
  readonly viewerKind?: string | null;
}

import { isViewerActor } from "../lifecycle/teamMembership.js";

interface ActionableHit {
  readonly workflow: Workflow;
  readonly typeLabel: string;
  readonly nextAction: string;
  readonly priority: number;
}

function findActionable(
  workflows: readonly Workflow[],
  viewerKind: string,
): readonly ActionableHit[] {
  const hits: ActionableHit[] = [];
  for (const w of workflows) {
    const spec = LIFECYCLE_SPECS[w.type];
    if (spec === undefined) continue;
    const step = [...spec.sequence, ...spec.branches].find(
      (s) => s.state === w.state,
    );
    if (
      step === undefined ||
      step.waitingOn === undefined ||
      step.nextAction === undefined
    ) {
      continue;
    }
    if (!isViewerActor(step.waitingOn, viewerKind)) continue;
    const priority = step.waitingOn === viewerKind ? 100 : 50;
    hits.push({
      workflow: w,
      typeLabel: spec.typeLabel,
      nextAction: step.nextAction,
      priority,
    });
  }
  hits.sort((a, b) => b.priority - a.priority);
  return hits;
}

export function YourNextAction(props: YourNextActionProps): ReactNode {
  const viewerKind = props.viewerKind ?? null;
  if (viewerKind === null) return null;
  const hits = findActionable(props.workflows, viewerKind);
  // Reserve the slot even when this persona has nothing to do, so the
  // matter overview doesn't jump vertically between personas (one sees
  // the action banner, another saw nothing). A quiet bordered strip
  // reads as "nothing for you here," not as a missing/broken section.
  if (hits.length === 0) {
    return (
      <section
        data-component="your-next-action"
        data-empty="true"
        style={{
          padding: "10px 20px",
          border: "1px solid var(--ui-hairline-soft)",
          borderRadius: 10,
          color: "var(--ui-muted)",
          fontSize: 13,
          lineHeight: 1.4,
        }}
      >
        No action needed from you right now.
      </section>
    );
  }
  const primary = hits[0]!;
  const more = hits.length - 1;

  return (
    <section
      data-component="your-next-action"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: "16px 20px",
        background:
          "linear-gradient(90deg, var(--ui-accent-soft) 0%, var(--ui-canvas) 100%)",
        border: "1px solid var(--ui-accent-soft-border)",
        borderRadius: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <Eyebrow
          as="span"
          style={{ color: "var(--ui-accent-strong)", fontWeight: 700 }}
        >
          ⚡ Your next action
        </Eyebrow>
        <Eyebrow tone="subtle" as="span">
          {primary.typeLabel}
        </Eyebrow>
      </div>
      <a
        href={`/matters/${primary.workflow.matterId}/workflows/${primary.workflow.id}`}
        data-component="your-next-action-open"
        style={{
          fontSize: 17,
          fontWeight: 600,
          color: "var(--ui-ink)",
          textDecoration: "none",
          lineHeight: 1.35,
        }}
      >
        {primary.nextAction} →
      </a>
      {more > 0 && (
        <span style={{ fontSize: 12, color: "var(--ui-muted)" }}>
          + {more} other {more === 1 ? "workflow" : "workflows"} waiting on
          you on this matter
        </span>
      )}
    </section>
  );
}
