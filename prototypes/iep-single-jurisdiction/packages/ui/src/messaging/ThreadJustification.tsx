"use client";

import * as React from "react";
import { cn } from "../lib/cn";

// ThreadJustification — "Why am I seeing this row?" affordance. Disclosed
// inline below a feed row; tap to reveal the plain-language reason the
// row exists in this persona's inbox.
//
// Lifted from prototypes/iep-messaging/src/components/feed/ThreadJustification.tsx.
// The prototype noted this was a placeholder for the (then-unbuilt)
// JustificationTrail primitive — the production JustificationTrail in
// @iep/ui covers the rights-graph "why can I see this" question.
// ThreadJustification is the smaller row-level cousin: it explains why
// THIS particular feed row landed in THIS bucket, not why the persona
// has read access at all.

export interface ThreadJustificationProps {
  /** Plain-language reason — e.g. "You're a required reviewer." */
  text: string;
  className?: string;
}

export function ThreadJustification({
  text,
  className,
}: ThreadJustificationProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className={cn("text-label", className)}>
      <button
        type="button"
        className="text-fg-muted underline-offset-2 hover:underline"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        Why am I seeing this?
      </button>
      {open ? (
        <div className="mt-1 rounded-md border border-border-hairline bg-bg-surface-muted px-2 py-1.5 text-fg-default">
          {text}
        </div>
      ) : null}
    </div>
  );
}
