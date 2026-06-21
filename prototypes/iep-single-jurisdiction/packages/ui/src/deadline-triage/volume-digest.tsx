import * as React from "react";

export interface VolumeDigestProps {
  /**
   * One-line inventory digest shown beneath the triage strip. Each entry
   * is rendered verbatim, joined by ` · `. Pure context, not triage.
   *
   * Accepts either the raw string list the call sites already build, or
   * a typed `{ label, count }` shape callers can build inline.
   */
  items: ReadonlyArray<string | { label: string; count: number | string }>;
}

// Volume digest — one-line muted footer carrying the inventory counts the
// prior strip used to surface as primary signal.
export function VolumeDigest({ items }: VolumeDigestProps) {
  const lines = items.map((it) =>
    typeof it === "string" ? it : `${it.count} ${it.label}`,
  );
  return (
    <p
      className="mt-3 font-mono text-[11px] tabular-nums"
      style={{ color: "var(--shell-muted)" }}
    >
      {lines.join(" · ")}
    </p>
  );
}
