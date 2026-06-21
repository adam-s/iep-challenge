"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

// Lightweight stand-in for the JustificationTrail primitive in
// prototypes/iep-case-management/src/components/primitives/. Phase B replaces this
// with the real component once shared package wiring lands.
export function ThreadJustification({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("text-xs", className)}>
      <button
        type="button"
        className="text-zinc-500 underline-offset-2 hover:underline"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        ↳ Why am I seeing this?
      </button>
      {open && (
        <div className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-zinc-700">
          {text}
        </div>
      )}
    </div>
  );
}
