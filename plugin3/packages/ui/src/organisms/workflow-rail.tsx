/**
 * WorkflowRail — a DOMAIN organism (ours), composed from our atoms (Callout +
 * SectionLabel) + lucide Check/CornerDownRight + our tokens. The IEP-as-PR
 * lifecycle made visible: the happy path as a horizontal stepper, off-path
 * terminals as branch chips below the rail, and the single "your next action"
 * block (accent when it's on the viewer, neutral "waiting on …" when it isn't).
 *
 * Recreated from plugin2/design-system's StateRibbon in OUR tokens — neither shadcn
 * nor Kibo ships a domain workflow stepper. The current state is highlighted;
 * earlier steps read as complete (a Check); later steps are hollow. The GATING
 * (does the viewer own the next step?) is the caller's decision via `nextAction.mine`
 * — this stays a pure presentation component.
 */
import { type ReactNode } from "react";
import { Check, CornerDownRight } from "lucide-react";
import { cn } from "../lib/cn.js";
import { Callout } from "../atoms/callout.js";
import { SectionLabel } from "../atoms/section.js";

export type WorkflowStepKind = "linear" | "terminal-success" | "terminal-neutral" | "terminal-danger";
export type WorkflowStep = { readonly state: string; readonly label: string; readonly kind?: WorkflowStepKind };
export type WorkflowBranch = {
  readonly state?: string;
  readonly label: string;
  readonly kind?: "success" | "neutral" | "danger";
  readonly detail?: string;
};
export type WorkflowNextAction = {
  readonly title: ReactNode;
  /** Who owns the next step — shown in the "waiting on" line when not the viewer. */
  readonly owner?: ReactNode;
  /** True when the VIEWER owns the next step (drives accent + offers the action). */
  readonly mine?: boolean;
  /** The affordance (a Button/Link), supplied by the caller when `mine`. */
  readonly action?: ReactNode;
  readonly detail?: ReactNode;
};

// The ACTIVE step's solid tone, by kind — a terminal end lights green/grey/red.
const ACTIVE_TONE: Record<WorkflowStepKind, string> = {
  linear: "border-primary bg-primary text-primary-foreground",
  "terminal-success": "border-success bg-success text-primary-foreground",
  "terminal-neutral": "border-muted-foreground bg-muted-foreground text-primary-foreground",
  "terminal-danger": "border-danger bg-danger text-primary-foreground",
};
// Resting branch-chip tone (soft tint; the dot + ring inherit via currentColor).
const BRANCH_TONE: Record<NonNullable<WorkflowBranch["kind"]>, string> = {
  success: "bg-success-bg text-success",
  neutral: "bg-muted text-muted-foreground",
  danger: "bg-danger-bg text-danger",
};

export function WorkflowRail(props: {
  readonly steps: readonly WorkflowStep[];
  readonly current: string;
  readonly branches?: readonly WorkflowBranch[];
  readonly nextAction?: WorkflowNextAction;
  readonly className?: string;
}) {
  const { steps, current, branches, nextAction } = props;
  const currentIdx = steps.findIndex((s) => s.state === current);
  const onLinearPath = currentIdx > -1;

  return (
    <div data-component="workflow-rail" className={props.className}>
      <ol className="flex flex-wrap items-center gap-y-3">
        {steps.map((s, i) => {
          // Once diverted to a branch, every linear step reads as passed (it happened).
          const done = onLinearPath ? i < currentIdx : true;
          const active = s.state === current;
          const kind = s.kind ?? "linear";
          return (
            <li key={s.state} className="flex items-center">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                    active
                      ? ACTIVE_TONE[kind]
                      : done
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {!active && done ? <Check className="size-3" strokeWidth={2.5} /> : i + 1}
                </span>
                <span
                  className={cn(
                    "text-sm",
                    active ? "font-medium text-foreground" : done ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {s.label}
                </span>
              </div>
              {i < steps.length - 1 ? (
                <span aria-hidden className={cn("mx-3 h-px w-8", done ? "bg-primary" : "bg-border")} />
              ) : null}
            </li>
          );
        })}
      </ol>

      {branches?.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-t pt-3">
          <SectionLabel className="flex items-center gap-1.5">
            <CornerDownRight className="size-3.5" /> Or it can end at
          </SectionLabel>
          {branches.map((b, i) => {
            const active = b.state != null && b.state === current;
            return (
              <span
                key={b.state ?? b.label ?? i}
                title={b.detail}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                  BRANCH_TONE[b.kind ?? "neutral"],
                  active && "ring-1 ring-inset ring-current",
                )}
              >
                <span aria-hidden className="size-1.5 rounded-full bg-current" />
                {b.label}
              </span>
            );
          })}
        </div>
      ) : null}

      {nextAction ? (
        <Callout
          tone={nextAction.mine ? "accent" : "neutral"}
          className="mt-4"
          action={nextAction.mine ? nextAction.action : undefined}
        >
          <SectionLabel>Your next action</SectionLabel>
          <p className="mt-1 text-sm font-medium text-foreground">{nextAction.title}</p>
          {nextAction.detail != null ? (
            <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{nextAction.detail}</p>
          ) : null}
          {!nextAction.mine && nextAction.owner != null ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Waiting on <span className="font-medium text-foreground">{nextAction.owner}</span>
            </p>
          ) : null}
        </Callout>
      ) : null}
    </div>
  );
}
