// WorkflowDetail — header + lifecycle ribbon + event timeline for
// one workflow. Stack of these on the matter overview replaces the
// old flat Workflows list. Closed workflows render in a compact
// single-line form (`WorkflowDetailClosed`) so the active work
// stays at the top.

import type { ReactNode } from "react";
import type { Workflow } from "@plugin/workflow";
import { FINAL_STATES, LIFECYCLE_SPECS } from "./specs.js";
import { WorkflowLifecycleRibbon } from "./WorkflowLifecycleRibbon.js";
import { WorkflowEventTimeline } from "./WorkflowEventTimeline.js";
import styles from "./WorkflowDetail.module.css";

export interface WorkflowDetailProps {
  readonly workflow: Workflow;
  // When provided, the "waiting on" line lights up if the responsible
  // role matches the viewer's role kind ("← that's you").
  readonly viewerKind?: string | null;
}

import { labelForRole } from "./roleLabels.js";

const ALARM_BRANCHES = new Set([
  "forced_implementation",
  "consent_refused",
  "is_manifestation",
  "refused",
  "revoked",
]);

const NEUTRAL_FINALS = new Set([
  "withdrawn",
  "superseded",
  "routed_to_meeting",
  "not_eligible",
  "not_manifestation",
]);

function statePillClass(state: string, isClosed: boolean): string {
  const base = styles.statePill ?? "";
  if (!isClosed) return `${base} ${styles.statePillCurrent ?? ""}`;
  if (ALARM_BRANCHES.has(state)) return `${base} ${styles.statePillAlarm ?? ""}`;
  if (NEUTRAL_FINALS.has(state)) return `${base} ${styles.statePillNeutral ?? ""}`;
  return `${base} ${styles.statePillSuccess ?? ""}`;
}

function humanizeState(state: string): string {
  return state
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

function workflowTitle(w: Workflow): string {
  const meta = w.metadata as Readonly<Record<string, unknown>>;
  const summary = meta["summary"];
  if (typeof summary === "string" && summary.length > 0) {
    return summary;
  }
  const spec = LIFECYCLE_SPECS[w.type];
  return spec?.typeLabel ?? w.type;
}

export function WorkflowDetail(props: WorkflowDetailProps): ReactNode {
  const w = props.workflow;
  const spec = LIFECYCLE_SPECS[w.type];
  const typeLabel = spec?.typeLabel ?? w.type;
  const subtitle = spec?.subtitle;
  const title = workflowTitle(w);
  const isClosed = FINAL_STATES.has(w.state);

  // Resolve the current step on either the sequence OR the branches
  // so that "next action / waiting on" still works after a branch hit.
  const allSteps =
    spec === undefined ? [] : [...spec.sequence, ...spec.branches];
  const currentStep = allSteps.find((s) => s.state === w.state);
  const showNext =
    !isClosed &&
    currentStep !== undefined &&
    (currentStep.nextAction !== undefined ||
      currentStep.waitingOn !== undefined);

  return (
    <article
      data-component="workflow-detail"
      data-workflow-id={w.id}
      data-workflow-type={w.type}
      data-workflow-state={w.state}
      className={styles.root}
    >
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.typeLabel}>{typeLabel}</span>
          <a
            href={`/matters/${w.matterId}/workflows/${w.id}`}
            className={styles.titleLink}
          >
            {title}
          </a>
          {subtitle !== undefined && (
            <span className={styles.subtitle}>{subtitle}</span>
          )}
        </div>
        <span className={statePillClass(w.state, isClosed)}>
          {humanizeState(w.state)}
        </span>
      </header>

      <div className={styles.ribbon}>
        <WorkflowLifecycleRibbon workflow={w} />
      </div>

      {showNext && currentStep !== undefined && (
        <div className={styles.nextLine}>
          <div className={styles.nextLineHeadline}>
            <span className={styles.nextLineEyebrow}>Next</span>
            <span className={styles.nextLineLabel}>
              {currentStep.nextAction}
            </span>
          </div>
          {currentStep.waitingOn !== undefined && (
            <span
              className={`${styles.nextLineWaiting ?? ""} ${
                waitingMatchesViewer(currentStep.waitingOn, props.viewerKind)
                  ? styles.nextLineWaitingViewer ?? ""
                  : ""
              }`}
            >
              Waiting on: {labelForRole(currentStep.waitingOn)}
              {waitingMatchesViewer(currentStep.waitingOn, props.viewerKind)
                ? " — that's you"
                : ""}
            </span>
          )}
        </div>
      )}

      <hr aria-hidden className={styles.divider} />

      <div className={styles.timeline}>
        <WorkflowEventTimeline workflow={w} maxRows={6} />
      </div>
    </article>
  );
}

function waitingMatchesViewer(
  waitingOn: string,
  viewerKind: string | null | undefined,
): boolean {
  if (viewerKind === null || viewerKind === undefined) return false;
  if (waitingOn === viewerKind) return true;
  // "team" matches any team member (sped teacher, case manager,
  // evaluator, administrator).
  if (waitingOn === "team") {
    return (
      viewerKind === "case_manager" ||
      viewerKind === "special_ed_teacher" ||
      viewerKind === "gen_ed_teacher" ||
      viewerKind === "evaluator" ||
      viewerKind === "administrator" ||
      viewerKind === "related_service_provider"
    );
  }
  return false;
}

export function WorkflowDetailClosed(props: WorkflowDetailProps): ReactNode {
  const w = props.workflow;
  const spec = LIFECYCLE_SPECS[w.type];
  const typeLabel = spec?.typeLabel ?? w.type;
  const title = workflowTitle(w);
  return (
    <a
      data-component="workflow-detail-closed"
      data-workflow-id={w.id}
      data-workflow-type={w.type}
      data-workflow-state={w.state}
      href={`/matters/${w.matterId}/workflows/${w.id}`}
      className={styles.closedRoot}
    >
      <div className={styles.closedLeft}>
        <span className={styles.closedTitle}>{title}</span>
        <span className={styles.closedSubtitle}>
          {typeLabel} · closed {w.updatedAt.slice(0, 10)}
        </span>
      </div>
      <span className={statePillClass(w.state, true)}>
        {humanizeState(w.state)}
      </span>
    </a>
  );
}
