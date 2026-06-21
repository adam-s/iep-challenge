/**
 * StageProgress — horizontal workflow stage indicator (iter 78b).
 *
 * Modeled on Salesforce Health Cloud's Case-Detail stage bar:
 * a chevron-shaped sequence of stages, with the active stage
 * filled in the accent color, completed stages in success-soft
 * (green check), and upcoming stages in muted-soft (grayed).
 *
 *   ┌─[✓ Referral]───[✓ Eval consent]───[● Drafting]───[Meeting]───[…]
 *
 * IEP application: the IDEA workflow has a deterministic
 * sequence of stages (Referral → Eval Consent → Evaluation →
 * Eligibility → IEP Drafting → IEP Meeting → Implementation →
 * Active → Annual Review). This primitive lets the workspace
 * page render the student's current position at a glance.
 *
 * Pure visual primitive — caller computes the stages + which is
 * active. Server-component compatible.
 */
import type { ReactNode } from "react";

export type StageStatus = "complete" | "active" | "upcoming";

export interface Stage {
  readonly id: string;
  readonly label: string;
  readonly status: StageStatus;
  /** Optional sub-label below the stage name (e.g. date). */
  readonly meta?: string;
}

export interface StageProgressProps {
  readonly stages: readonly Stage[];
  /** Optional CTA rendered after the last stage. Salesforce shows
   *  "Mark Stage as Complete" here. */
  readonly cta?: ReactNode;
}

export function StageProgress(props: StageProgressProps): ReactNode {
  return (
    <div
      className="flex items-center gap-0"
      style={{
        background: "var(--ui-surface)",
        padding: "var(--ui-space-2) var(--ui-space-4)",
        border: "1px solid var(--ui-hairline)",
        borderRadius: "var(--ui-radius-md)",
      }}
      data-stage-progress
    >
      <div className="flex flex-1 items-stretch overflow-x-auto">
        {props.stages.map((stage, idx) => (
          <StageChevron
            key={stage.id}
            stage={stage}
            isFirst={idx === 0}
            isLast={idx === props.stages.length - 1}
          />
        ))}
      </div>
      {props.cta !== undefined && (
        <div className="ml-3 shrink-0">{props.cta}</div>
      )}
    </div>
  );
}

function StageChevron({
  stage,
  isFirst,
  isLast,
}: {
  stage: Stage;
  isFirst: boolean;
  isLast: boolean;
}): ReactNode {
  const palette =
    stage.status === "complete"
      ? {
          bg: "var(--ui-success-soft)",
          fg: "var(--ui-success-strong)",
          border: "var(--ui-success-soft-border)",
          weight: 500,
        }
      : stage.status === "active"
        ? {
            bg: "var(--ui-accent-soft)",
            fg: "var(--ui-accent-strong)",
            border: "var(--ui-accent-soft-border)",
            weight: 600,
          }
        : {
            bg: "var(--ui-canvas-soft-2)",
            fg: "var(--ui-muted)",
            border: "var(--ui-hairline-soft)",
            weight: 500,
          };

  // Each chevron uses clip-path to form an arrow-right shape, with
  // a slight overlap so they tessellate. First has flat left edge,
  // last has flat right edge.
  const clipPath = isLast
    ? "polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%)"
    : isFirst
      ? "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)"
      : "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%)";

  return (
    <div
      className="relative flex items-center"
      style={{
        background: palette.bg,
        color: palette.fg,
        clipPath,
        paddingLeft: isFirst ? 12 : 20,
        paddingRight: isLast ? 12 : 20,
        paddingTop: 8,
        paddingBottom: 8,
        marginRight: -10,
        fontSize: "var(--ui-text-meta)",
        fontWeight: palette.weight,
        whiteSpace: "nowrap",
        flexShrink: 0,
        boxShadow: `inset 0 0 0 1px ${palette.border}`,
      }}
      data-stage-id={stage.id}
      data-stage-status={stage.status}
    >
      <span className="flex items-center gap-1.5">
        <StatusGlyph status={stage.status} />
        <span>{stage.label}</span>
        {stage.meta !== undefined && (
          <span
            style={{
              color: "var(--ui-muted)",
              fontWeight: 400,
            }}
          >
            · {stage.meta}
          </span>
        )}
      </span>
    </div>
  );
}

function StatusGlyph({ status }: { status: StageStatus }): ReactNode {
  if (status === "complete") {
    return (
      <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
        <path
          d="M2.5 6.5l2.5 2.5 4.5-5"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    );
  }
  if (status === "active") {
    return (
      <svg width={10} height={10} viewBox="0 0 10 10" aria-hidden>
        <circle cx={5} cy={5} r={4} fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width={10} height={10} viewBox="0 0 10 10" aria-hidden>
      <circle
        cx={5}
        cy={5}
        r={3.5}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </svg>
  );
}
