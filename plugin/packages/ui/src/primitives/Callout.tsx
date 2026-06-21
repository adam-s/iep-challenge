/**
 * Callout — tone-soft notice box (iter 80aa.2).
 *
 * Absorbs the ~22 inline `style={{ background: var(--ui-{tone}-soft),
 * borderColor: var(--ui-{tone}-soft-border), color: var(--ui-{tone}) }}`
 * blocks across PageHeader.stories, HelpDrawer, RealtimeToast,
 * meeting workflow pages (annual-due banner, signatures-complete
 * banner, all-signed banner, parent-hint blocks, parent-acknowledge
 * blocks).
 *
 *   <Callout tone="warn" title="Annual delivery due">
 *     The last acknowledgement was 412 days ago.
 *   </Callout>
 *
 * Tone resolves to the matching soft/soft-border/strong palette
 * automatically via the @theme classes.
 */
import type { ReactNode } from "react";

export type CalloutTone =
  | "accent"
  | "warn"
  | "success"
  | "danger"
  | "info"
  | "neutral";

export interface CalloutProps {
  readonly tone: CalloutTone;
  readonly children: ReactNode;
  readonly title?: ReactNode;
  /** Optional leading icon (string emoji or <svg>). */
  readonly icon?: ReactNode;
  readonly className?: string;
}

const TONE_CLASS: Record<CalloutTone, string> = {
  accent:
    "bg-accent-soft border-accent-soft-border text-ink",
  warn: "bg-warn-soft border-warn-soft-border text-warn",
  success:
    "bg-success-soft border-success-soft-border text-success",
  danger:
    "bg-danger-soft border-danger-soft-border text-danger",
  info: "bg-data-soft border-data-soft-border text-data",
  neutral: "bg-canvas-soft border-hairline text-ink-soft",
};

export function Callout(props: CalloutProps): ReactNode {
  const cls = [
    "rounded-md border px-3 py-2 text-body",
    TONE_CLASS[props.tone],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls} data-callout-tone={props.tone}>
      <div className="flex items-start gap-2">
        {props.icon !== undefined && (
          <span className="shrink-0">{props.icon}</span>
        )}
        <div className="min-w-0 flex-1">
          {props.title !== undefined && (
            <div className="font-semibold">{props.title}</div>
          )}
          <div className={props.title !== undefined ? "mt-0.5" : ""}>
            {props.children}
          </div>
        </div>
      </div>
    </div>
  );
}
