// WorkflowEventTimeline — vertical chronology of dated events on a
// workflow. Built from the same lifecycle spec as the ribbon: each
// past + current step that has a recorded timestamp becomes one row.
// The current state appears even without a timestamp (so the
// timeline always ends at "here we are now").

import type { ReactNode } from "react";
import type { Workflow } from "@plugin/workflow";
import { LIFECYCLE_SPECS, type StepSpec } from "./specs.js";
import styles from "./WorkflowEventTimeline.module.css";

export interface WorkflowEventTimelineProps {
  readonly workflow: Workflow;
  // Optional caps total rows shown. Default: all known events.
  readonly maxRows?: number;
}

interface Event {
  readonly key: string;
  readonly title: string;
  readonly stamp?: string;
  readonly detail?: string;
  readonly role: "past" | "current" | "terminal-success" | "terminal-alarm" | "terminal-neutral";
}

function shortDate(iso: string | undefined): string | undefined {
  if (iso === undefined) return undefined;
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

function readStamp(workflow: Workflow, step: StepSpec): string | undefined {
  if (step.stampKey === undefined) return undefined;
  const meta = workflow.metadata as Readonly<Record<string, unknown>>;
  const direct = meta[step.stampKey];
  if (typeof direct === "string") return shortDate(direct);
  switch (step.stampKey) {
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

function dotClassFor(role: Event["role"]): string {
  switch (role) {
    case "past":
      return `${styles.dot ?? ""} ${styles.dotPast ?? ""}`;
    case "current":
      return `${styles.dot ?? ""} ${styles.dotCurrent ?? ""}`;
    case "terminal-success":
      return `${styles.dot ?? ""} ${styles.dotTerminalSuccess ?? ""}`;
    case "terminal-alarm":
      return `${styles.dot ?? ""} ${styles.dotTerminalAlarm ?? ""}`;
    case "terminal-neutral":
      return `${styles.dot ?? ""} ${styles.dotTerminalNeutral ?? ""}`;
  }
}

export function WorkflowEventTimeline(
  props: WorkflowEventTimelineProps,
): ReactNode {
  const spec = LIFECYCLE_SPECS[props.workflow.type];
  if (spec === undefined) return null;

  const all = [...spec.sequence, ...spec.branches];
  const events: Event[] = [];

  // Always start with the row created event.
  const createdStamp = shortDate(props.workflow.createdAt);
  events.push({
    key: "_created",
    title: `${spec.typeLabel} opened`,
    role: "past",
    ...(createdStamp !== undefined ? { stamp: createdStamp } : {}),
  });

  const currentState = props.workflow.state;
  const isBranch = spec.branches.some((b) => b.state === currentState);
  const linearIdx = spec.sequence.findIndex((s) => s.state === currentState);

  // Past steps with a recorded timestamp.
  if (isBranch) {
    for (const s of spec.sequence) {
      const stamp = readStamp(props.workflow, s);
      if (stamp !== undefined) {
        events.push({
          key: s.state,
          title: s.label,
          stamp,
          role: "past",
        });
      } else {
        break;
      }
    }
  } else if (linearIdx >= 0) {
    for (let i = 0; i < linearIdx; i += 1) {
      const s = spec.sequence[i]!;
      const stamp = readStamp(props.workflow, s);
      const ev: Event = {
        key: s.state,
        title: s.label,
        role: "past",
        ...(stamp !== undefined ? { stamp } : {}),
      };
      events.push(ev);
    }
  }

  // Current row.
  const currentStep = all.find((s) => s.state === currentState);
  if (currentStep !== undefined) {
    const stamp = readStamp(props.workflow, currentStep);
    const role: Event["role"] =
      currentStep.kind === "terminal-success"
        ? "terminal-success"
        : currentStep.kind === "terminal-alarm"
          ? "terminal-alarm"
          : currentStep.kind === "terminal-neutral"
            ? "terminal-neutral"
            : "current";
    events.push({
      key: `current:${currentStep.state}`,
      title: currentStep.label,
      ...(stamp !== undefined ? { stamp } : {}),
      role,
    });
  }

  const rows =
    props.maxRows !== undefined && events.length > props.maxRows
      ? events.slice(events.length - props.maxRows)
      : events;

  return (
    <ol
      data-component="workflow-event-timeline"
      data-workflow-id={props.workflow.id}
      className={styles.root}
    >
      {rows.map((ev) => (
        <li key={ev.key} className={styles.row}>
          <span aria-hidden className={dotClassFor(ev.role)} />
          <div className={styles.headline}>
            <span className={styles.title}>{ev.title}</span>
            <span className={styles.stamp}>{ev.stamp ?? " "}</span>
          </div>
          {ev.detail !== undefined && (
            <div className={styles.detail}>{ev.detail}</div>
          )}
        </li>
      ))}
    </ol>
  );
}
