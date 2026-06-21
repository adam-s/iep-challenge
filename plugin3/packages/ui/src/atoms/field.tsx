/**
 * Field — the ONE label+control wrapper, the unit every form composes from (the
 * forms harness's core). An eyebrow label (optional leading icon + a trailing
 * action on its baseline), the control, and an optional hint OR error below.
 *
 * Accessibility, with no per-call wiring: Field auto-associates the label with
 * its single child control (SSR-safe `useId`), and wires `aria-describedby` to
 * the hint/error + `aria-invalid` when an error is present. Pass `htmlFor` to opt
 * out (the caller manages ids and association itself).
 *
 * Improve Field once → every form gets it. New control types still render INSIDE
 * a Field, so the label/spacing/a11y stay uniform across the whole app.
 */
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { cn } from "../lib/cn.js";
import type { IconComponent } from "../lib/icon.js";
import { Label } from "../components/ui/label.js";

export function Field(props: {
  readonly label: ReactNode;
  /** A leading glyph on the label (any lucide icon satisfies IconComponent). */
  readonly icon?: IconComponent;
  /** Helper text below the control. Hidden when `error` is set (error wins). */
  readonly hint?: ReactNode;
  /** An invalid message below the control; also flags the control aria-invalid. */
  readonly error?: ReactNode;
  /** Show a required marker after the label. */
  readonly required?: boolean;
  /** Opt out of auto-association — the caller wires the control id itself. */
  readonly htmlFor?: string;
  /** A trailing affordance on the label baseline (e.g. a "reset" link). */
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  const autoId = useId();
  const descId = useId();
  const Icon = props.icon;
  const child = isValidElement(props.children) ? (props.children as ReactElement<Record<string, unknown>>) : null;
  const childId = typeof child?.props["id"] === "string" ? (child.props["id"] as string) : undefined;
  const controlId = props.htmlFor ?? childId ?? autoId;
  const describedBy = props.hint != null || props.error != null ? descId : undefined;

  // Inject id + a11y wiring into the single control, unless the caller opted out.
  let control: ReactNode = props.children;
  if (child !== null && props.htmlFor === undefined) {
    const overrides: Record<string, unknown> = { id: childId ?? controlId };
    if (describedBy !== undefined) overrides["aria-describedby"] = describedBy;
    if (props.error != null) overrides["aria-invalid"] = true;
    control = cloneElement(child, overrides);
  }

  return (
    <div className={cn("grid gap-1.5", props.className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={controlId} className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
          {props.label}
          {props.required ? <span className="text-destructive" aria-hidden> *</span> : null}
        </Label>
        {props.action}
      </div>
      {control}
      {props.error != null ? (
        <p id={descId} className="text-xs text-destructive">{props.error}</p>
      ) : props.hint != null ? (
        <p id={descId} className="text-xs text-muted-foreground">{props.hint}</p>
      ) : null}
    </div>
  );
}
