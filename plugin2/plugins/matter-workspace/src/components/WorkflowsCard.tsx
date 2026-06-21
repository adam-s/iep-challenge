// WorkflowsCard — stack of lifecycle detail cards. Each active
// workflow renders in full detail (header + ribbon + timeline);
// closed workflows collapse into a compact one-line summary at the
// bottom. Not wrapped in a WorkspaceCard — each WorkflowDetail has
// its own visual frame, so the outer card would be a frame around
// frames.

import type { ReactNode } from "react";
import { Eyebrow, Text } from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import {
  WorkflowDetail,
  WorkflowDetailClosed,
} from "../lifecycle/WorkflowDetail.js";
import { FINAL_STATES, LIFECYCLE_SPECS } from "../lifecycle/specs.js";

export interface WorkflowsCardProps {
  readonly workflows: readonly Workflow[];
  readonly viewerKind?: string | null;
}

function relevanceScore(w: Workflow, viewerKind: string | null): number {
  if (viewerKind === null) return 0;
  const spec = LIFECYCLE_SPECS[w.type];
  if (spec === undefined) return 0;
  const all = [...spec.sequence, ...spec.branches];
  const step = all.find((s) => s.state === w.state);
  if (step === undefined || step.waitingOn === undefined) return 0;
  if (step.waitingOn === viewerKind) return 100;
  if (
    step.waitingOn === "team" &&
    (viewerKind === "case_manager" ||
      viewerKind === "special_ed_teacher" ||
      viewerKind === "gen_ed_teacher" ||
      viewerKind === "evaluator" ||
      viewerKind === "administrator" ||
      viewerKind === "related_service_provider")
  ) {
    return 50;
  }
  return 0;
}

function makeActiveComparator(viewerKind: string | null) {
  return (a: Workflow, b: Workflow): number => {
    const ra = relevanceScore(a, viewerKind);
    const rb = relevanceScore(b, viewerKind);
    if (ra !== rb) return rb - ra;
    return a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0;
  };
}

function compareForClosed(a: Workflow, b: Workflow): number {
  return a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0;
}

export function WorkflowsCard(props: WorkflowsCardProps): ReactNode {
  if (props.workflows.length === 0) {
    return null;
  }
  const viewerKind = props.viewerKind ?? null;
  const active = props.workflows
    .filter((w) => !FINAL_STATES.has(w.state))
    .slice()
    .sort(makeActiveComparator(viewerKind));
  const closed = props.workflows
    .filter((w) => FINAL_STATES.has(w.state))
    .slice()
    .sort(compareForClosed);

  return (
    <section
      data-component="workflows-card"
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
    >
      <Eyebrow tone="default" as="h3">
        Workflows · {props.workflows.length}
      </Eyebrow>
      {active.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {active.map((w) => (
            <WorkflowDetail
              key={w.id}
              workflow={w}
              viewerKind={props.viewerKind ?? null}
            />
          ))}
        </div>
      )}
      {closed.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Text role="meta" as="h4">
            Closed · {closed.length}
          </Text>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {closed.map((w) => (
              <WorkflowDetailClosed key={w.id} workflow={w} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
