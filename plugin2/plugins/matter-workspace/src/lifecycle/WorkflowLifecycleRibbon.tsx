// WorkflowLifecycleRibbon — horizontal stepper showing where a
// workflow is in its canonical lifecycle. Past states get an accent
// dot, current state gets a ringed accent dot, future states get a
// hairline ring. Terminal off-path states (refused, withdrawn,
// forced) take over the rest of the row.
//
// Pure render. Spec comes from ./specs.ts; timestamps come from the
// workflow row's metadata. To add a new workflow type, add a spec
// entry — no changes here.

import type { ReactNode } from "react";
import type { Workflow } from "@plugin/workflow";
import { LIFECYCLE_SPECS, type StepKind, type StepSpec } from "./specs.js";
import styles from "./WorkflowLifecycleRibbon.module.css";

export interface WorkflowLifecycleRibbonProps {
  readonly workflow: Workflow;
}

function shortDate(iso: string | undefined): string | undefined {
  if (iso === undefined) return undefined;
  // Tolerant — accept either full ISO or YYYY-MM-DD; truncate to YYYY-MM-DD.
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

function readStamp(workflow: Workflow, spec: StepSpec): string | undefined {
  if (spec.stampKey === undefined) return undefined;
  const meta = workflow.metadata as Readonly<Record<string, unknown>>;
  const direct = meta[spec.stampKey];
  if (typeof direct === "string") return shortDate(direct);
  // Fallback — a handful of stamps live on the workflow row columns.
  switch (spec.stampKey) {
    case "scheduledFor":
      return shortDate(workflow.scheduledAt);
    case "noticeSentAt":
      return shortDate(workflow.noticeSentAt);
    case "finalizedAt":
      return shortDate(workflow.finalizedAt);
    default:
      return undefined;
  }
}

function dotClassFor(kind: StepKind, role: "past" | "current" | "future"): string {
  // Terminal nodes that the workflow hasn't reached yet render as
  // plain future dots — without this, an ACTIVE step on a workflow
  // sitting at PROPOSE shows a green ✓ as if the IEP is already
  // finalized, which is the opposite of true. Same posture for
  // terminal-alarm / terminal-neutral.
  if (role === "future") return styles.dot ?? "";
  if (role === "current" && !kind.startsWith("terminal-")) {
    return `${styles.dot ?? ""} ${styles.dotCurrent ?? ""}`;
  }
  if (role === "past" && !kind.startsWith("terminal-")) {
    return `${styles.dot ?? ""} ${styles.dotPast ?? ""}`;
  }
  if (kind === "terminal-success") {
    return `${styles.dot ?? ""} ${styles.dotTerminalSuccess ?? ""}`;
  }
  if (kind === "terminal-alarm") {
    return `${styles.dot ?? ""} ${styles.dotTerminalAlarm ?? ""}`;
  }
  return `${styles.dot ?? ""} ${styles.dotTerminalNeutral ?? ""}`;
}

function labelClassFor(kind: StepKind, role: "past" | "current" | "future"): string {
  const base = styles.label ?? "";
  if (kind === "terminal-success") return `${base} ${styles.labelTerminalSuccess ?? ""}`;
  if (kind === "terminal-alarm") return `${base} ${styles.labelTerminalAlarm ?? ""}`;
  if (kind === "terminal-neutral") return `${base} ${styles.labelTerminalNeutral ?? ""}`;
  if (role === "current") return `${base} ${styles.labelCurrent ?? ""}`;
  return base;
}

function dotGlyph(kind: StepKind, role: "past" | "current" | "future"): string {
  // Glyphs only appear for steps the workflow has REACHED. Future
  // terminal steps render as empty circles, same as future linear
  // steps — anything else lies about progress.
  if (role === "future") return "";
  if (kind === "terminal-success") return "✓";
  if (kind === "terminal-alarm") return "!";
  if (kind === "terminal-neutral") return "·";
  if (role === "past") return "✓";
  return "";
}

export function WorkflowLifecycleRibbon(
  props: WorkflowLifecycleRibbonProps,
): ReactNode {
  const spec = LIFECYCLE_SPECS[props.workflow.type];
  if (spec === undefined || spec.sequence.length === 0) return null;

  const currentState = props.workflow.state;

  // Off-path branch? Render the linear sequence up to the branch
  // point (last linear step entered) PLUS a terminal tile for the
  // branch. We approximate "branch point" as the last linear step
  // whose stamp is present; if none, render only the terminal tile
  // alongside the first linear step.
  const branchHit = spec.branches.find((b) => b.state === currentState);

  // Find current index in the linear sequence (if any).
  const currentIdx = spec.sequence.findIndex((s) => s.state === currentState);

  // Build the row of cells.
  interface Cell {
    readonly key: string;
    readonly step: StepSpec;
    readonly role: "past" | "current" | "future";
    readonly stamp?: string;
  }

  const cells: Cell[] = [];
  if (branchHit !== undefined) {
    // Show only past steps from the sequence (the ones we actually
    // entered), then the branch as a terminal tile in place of the
    // remaining future steps. Heuristic: past = any step whose stamp
    // exists or whose ordinal < (sequence length - 1).
    for (let i = 0; i < spec.sequence.length; i += 1) {
      const s = spec.sequence[i]!;
      const stamp = readStamp(props.workflow, s);
      if (stamp !== undefined) {
        cells.push({ key: s.state, step: s, role: "past", stamp });
      } else {
        break;
      }
    }
    cells.push({
      key: branchHit.state,
      step: branchHit,
      role: "current",
      ...(readStamp(props.workflow, branchHit) !== undefined
        ? { stamp: readStamp(props.workflow, branchHit)! }
        : {}),
    });
  } else {
    spec.sequence.forEach((s, i) => {
      const role: "past" | "current" | "future" =
        currentIdx < 0
          ? "future"
          : i < currentIdx
            ? "past"
            : i === currentIdx
              ? "current"
              : "future";
      const stamp =
        role === "past" || role === "current"
          ? readStamp(props.workflow, s)
          : undefined;
      cells.push({
        key: s.state,
        step: s,
        role,
        ...(stamp !== undefined ? { stamp } : {}),
      });
    });
  }

  return (
    <ol
      data-component="workflow-lifecycle-ribbon"
      data-workflow-type={props.workflow.type}
      data-workflow-state={props.workflow.state}
      className={styles.root}
    >
      {cells.map((cell, i) => {
        const isFirst = i === 0;
        const isLast = i === cells.length - 1;
        const leftFilled = !isFirst && cells[i - 1]!.role !== "future";
        const rightFilled = !isLast && cell.role === "past";
        return (
          <li key={cell.key} className={styles.step}>
            <div className={styles.connectorRow}>
              <span
                aria-hidden
                className={`${styles.connector ?? ""} ${
                  isFirst
                    ? styles.connectorHidden ?? ""
                    : leftFilled
                      ? styles.connectorFilled ?? ""
                      : ""
                }`}
              />
              <span
                aria-hidden
                className={dotClassFor(cell.step.kind, cell.role)}
              >
                {dotGlyph(cell.step.kind, cell.role)}
              </span>
              <span
                aria-hidden
                className={`${styles.connector ?? ""} ${
                  isLast
                    ? styles.connectorHidden ?? ""
                    : rightFilled
                      ? styles.connectorFilled ?? ""
                      : ""
                }`}
              />
            </div>
            <span className={labelClassFor(cell.step.kind, cell.role)}>
              {cell.step.label}
            </span>
            <span className={styles.stamp}>{cell.stamp ?? " "}</span>
          </li>
        );
      })}
    </ol>
  );
}
