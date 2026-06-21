"use client";

import type { Interaction } from "@/components/capture/types";
import { TexasFormDownload } from "@/components/exports/texas-form-download";

export function RecentInteractions({
  interactions,
  loading,
}: {
  interactions: Interaction[];
  loading: boolean;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Recent interactions ({interactions.length})
      </header>
      {loading && interactions.length === 0 ? (
        <div className="px-3 py-4 text-xs text-muted-foreground">Loading…</div>
      ) : interactions.length === 0 ? (
        <div className="px-3 py-4 text-xs text-muted-foreground">
          No interactions yet for the current selection.
        </div>
      ) : (
        <ul className="max-h-96 divide-y divide-border overflow-auto text-xs">
          {interactions.map((iv) => (
            <li key={iv.id} className="px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[0.7rem] text-muted-foreground">
                  {new Date(iv.capturedAt).toISOString().slice(0, 19)}Z
                </span>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[0.65rem] uppercase tracking-wide">
                    {iv.promptLevel}
                  </span>
                  <TexasFormDownload scope="interaction" id={iv.id} />
                </div>
              </div>
              <div className="mt-0.5 text-[0.7rem] text-muted-foreground">
                value: {iv.resultValue ?? "—"} · trials:{" "}
                {iv.resultTrialsCorrect ?? "—"}/{iv.resultTrialsTotal ?? "—"}
                {iv.setting ? ` · ${iv.setting}` : ""}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
