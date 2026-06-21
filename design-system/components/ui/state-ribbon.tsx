import type { ReactNode } from "react";
import { Check, CornerDownRight } from "lucide-react";
import { Callout } from "@/components/ui/callout";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section";

export type StepKind =
  | "linear"
  | "terminal-success"
  | "terminal-neutral"
  | "terminal-alarm";

export type RibbonStep = {
  state: string;
  label: string;
  kind?: StepKind;
};

// A branch is an off-path terminal the lifecycle can divert to (withdrawn,
// consent_refused, not_eligible, recess …). It reads as part of the lifecycle —
// a fork off the linear rail — not an afterthought. `kind` chooses the terminal
// tone; `detail` is an optional one-line gloss. A plain string is shorthand for
// a neutral branch, so existing `branches={["…"]}` callers keep working.
export type RibbonBranch = {
  state?: string;
  label: string;
  kind?: "terminal-success" | "terminal-neutral" | "terminal-alarm";
  detail?: string;
};

// "Your next action" — the single next step and who owns it. The ribbon renders
// the treatment; the *gating* (does the viewer own this step?) is decided by the
// caller via canPerform, which is server-only. When the viewer owns it, the
// caller passes `action` (a Link/button) and the Callout offers it; otherwise it
// reads "Waiting on <owner>". Keeping `action` as a passed-in node leaves the
// ribbon a pure, SSR-clean presentation component importable anywhere.
export type RibbonNextAction = {
  // The one thing that needs to happen next, in plain language.
  title: string;
  // Who owns it — a role or name. Rendered in the "waiting on" line.
  owner?: string;
  // True when the *viewer* owns the next step. Drives copy (you vs. waiting).
  mine?: boolean;
  // The affordance, supplied by the caller when `mine` (a Link or client button).
  action?: ReactNode;
  // Optional supporting line under the title.
  detail?: ReactNode;
};

const ACTIVE_TONE: Record<StepKind, string> = {
  linear: "border-primary bg-primary text-primary-foreground",
  "terminal-success": "border-status-ok bg-status-ok text-primary-foreground",
  "terminal-neutral": "border-muted-foreground bg-muted-foreground text-primary-foreground",
  "terminal-alarm": "border-status-overdue bg-status-overdue text-primary-foreground",
};

// Resting chip tone for a branch node — tinted surface + matching border/fg, so
// an off-path terminal reads as success/neutral/alarm at a glance. When a branch
// is the *current* state it switches to the solid ACTIVE_TONE above.
const BRANCH_TONE: Record<NonNullable<RibbonBranch["kind"]>, string> = {
  "terminal-success": "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
  "terminal-neutral": "border-border bg-surface-sunk text-muted-foreground",
  "terminal-alarm": "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
};

function normalizeBranches(
  branches: StateRibbonProps["branches"],
): RibbonBranch[] {
  if (!branches) return [];
  return branches.map((b) =>
    typeof b === "string" ? { label: b, kind: "terminal-neutral" as const } : b,
  );
}

type StateRibbonProps = {
  steps: RibbonStep[];
  current: string;
  branches?: (RibbonBranch | string)[];
  // The prominent next-action treatment. Preferred over `waitingOn`.
  nextAction?: RibbonNextAction;
  // Legacy single-line caption ("Waiting on <x>"). Kept for back-compat; if both
  // are set, `nextAction` wins and this is ignored.
  waitingOn?: string;
  className?: string;
};

// StateRibbon — a workflow lifecycle as a horizontal stepper with first-class
// branches and a "your next action" block. The happy path is `steps`; the
// current state is highlighted and earlier steps read as complete. Off-path
// terminals (`branches`) fork below the rail as toned chips so the user sees the
// whole lifecycle, including where it can divert. `nextAction` renders the single
// next step and its owner — as an actionable Callout when the viewer owns it, or
// as a "waiting on <role>" line when they don't.
export function StateRibbon({
  steps,
  current,
  branches,
  nextAction,
  waitingOn,
  className,
}: StateRibbonProps) {
  const currentIdx = steps.findIndex((s) => s.state === current);
  const onLinearPath = currentIdx > -1;
  const branchList = normalizeBranches(branches);

  return (
    <div className={className}>
      <ol className="flex flex-wrap items-center gap-y-3">
        {steps.map((s, i) => {
          // When the lifecycle has diverted to a branch, the linear path is over:
          // every step reads as "passed" (it happened) rather than half-done.
          const done = onLinearPath ? i < currentIdx : true;
          const active = s.state === current;
          const kind = s.kind ?? "linear";
          return (
            <li key={s.state} className="flex items-center">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-micro font-medium tabular-nums",
                    active
                      ? ACTIVE_TONE[kind]
                      : done
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {!active && done ? (
                    <Check className="size-3" strokeWidth={2.5} />
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-label",
                    active
                      ? "font-medium text-foreground"
                      : done
                        ? "text-foreground"
                        : "text-muted-foreground",
                  )}
                >
                  {s.label}
                </span>
              </div>
              {i < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "mx-3 h-px w-8",
                    done ? "bg-primary" : "bg-border",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {branchList.length ? (
        <BranchRail branches={branchList} current={current} />
      ) : null}

      {nextAction ? (
        <NextAction action={nextAction} className="mt-4" />
      ) : waitingOn ? (
        <p className="mt-3 text-label text-muted-foreground">
          Waiting on <span className="text-foreground">{waitingOn}</span>
        </p>
      ) : null}
    </div>
  );
}

// The branch rail — off-path terminals forking from the linear lifecycle. A
// corner connector + an "Or it can end at" eyebrow ties it visually to the rail
// above; each branch is a toned chip carrying its terminal tone, lit solid when
// it's the state we're actually in.
function BranchRail({
  branches,
  current,
}: {
  branches: RibbonBranch[];
  current: string;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-border/60 pt-3">
      <SectionLabel className="flex items-center gap-1.5">
        <CornerDownRight className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        Or it can end at
      </SectionLabel>
      {branches.map((b, i) => {
        const kind = b.kind ?? "terminal-neutral";
        const active = !!b.state && b.state === current;
        return (
          <span
            key={b.state ?? b.label ?? i}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-label",
              active
                ? cn(ACTIVE_TONE[kind], "font-medium")
                : BRANCH_TONE[kind],
            )}
            title={b.detail}
          >
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                active
                  ? "bg-primary-foreground"
                  : kind === "terminal-success"
                    ? "bg-status-ok"
                    : kind === "terminal-alarm"
                      ? "bg-status-overdue"
                      : "bg-muted-foreground",
              )}
            />
            {b.label}
          </span>
        );
      })}
    </div>
  );
}

// The next-action treatment. When the viewer owns the step (`mine`), it's an
// accent Callout offering the action; otherwise a neutral Callout that reads as
// "waiting on <owner>" — the same block, so the surface always answers "what
// happens next, and is it on me?".
function NextAction({
  action,
  className,
}: {
  action: RibbonNextAction;
  className?: string;
}) {
  const { title, owner, mine, action: affordance, detail } = action;
  return (
    <Callout
      tone={mine ? "accent" : "neutral"}
      className={className}
      action={mine ? affordance : undefined}
    >
      <SectionLabel>
        Your next action
      </SectionLabel>
      <p className="mt-1 text-body font-medium text-foreground">{title}</p>
      {detail ? (
        <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
          {detail}
        </p>
      ) : null}
      {!mine && owner ? (
        <p className="mt-1 text-label text-muted-foreground">
          Waiting on <span className="text-foreground">{owner}</span>
        </p>
      ) : null}
    </Callout>
  );
}
