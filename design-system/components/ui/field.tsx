"use client";

import * as React from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Label } from "@/components/ui/label";

// Field — the ONE label+control wrapper. An eyebrow-style label (optionally
// icon-prefixed), the control, and an optional hint or source line below. The
// composer, forms, people-composer, and logs each rolled their own "Field" with
// slightly different label casing/spacing; this is the shared one.
//
// Accessibility: Field auto-associates the label with its (single) control —
// it generates a stable id (SSR-safe via useId) and wires `htmlFor` + injects
// `id` into the child, so every Field-wrapped input has an accessible name with
// no per-call-site wiring. Pass `htmlFor` to opt out (when the caller manages ids).
export function Field({
  label,
  icon: Icon,
  hint,
  htmlFor,
  action,
  children,
  className,
}: {
  label: string;
  icon?: LucideIcon;
  hint?: ReactNode;
  htmlFor?: string;
  // A trailing affordance on the label baseline (e.g. "Pull from probes").
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const autoId = React.useId();
  const child = React.isValidElement(children)
    ? (children as React.ReactElement<{ id?: string }>)
    : null;
  // Resolve the control id: caller-provided htmlFor → child's own id → generated.
  const controlId = htmlFor ?? child?.props.id ?? autoId;
  // Inject the id into the control unless the caller wired association manually.
  const control =
    child && !htmlFor && child.props.id == null
      ? React.cloneElement(child, { id: controlId })
      : children;

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <Label
          htmlFor={controlId}
          className="flex items-center gap-1.5 text-micro font-medium uppercase tracking-[0.12em] text-muted-foreground"
        >
          {Icon ? <Icon className="size-3.5" strokeWidth={1.75} /> : null}
          {label}
        </Label>
        {action}
      </div>
      {control}
      {hint ? (
        <div className="mt-1.5 text-label leading-relaxed text-muted-foreground">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
