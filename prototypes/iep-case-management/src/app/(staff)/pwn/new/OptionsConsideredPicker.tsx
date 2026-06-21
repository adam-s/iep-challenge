"use client";

import { PlusIcon } from "lucide-react";
import { OPTIONS_CONSIDERED_PICKS } from "@/lib/pwn/vocabulary";

export function OptionsConsideredPicker({
  selectedOptions,
  onAdd,
}: {
  selectedOptions: string[];
  onAdd: (pick: { option: string; reasonRejected: string }) => void;
}) {
  const used = new Set(selectedOptions);
  return (
    <div className="flex flex-wrap gap-1.5 rounded-md border border-dashed border-border-hairline bg-bg-surface-muted px-3 py-2">
      <span className="text-micro uppercase tracking-wide text-fg-subtle">
        Quick add:
      </span>
      {OPTIONS_CONSIDERED_PICKS.map((p) => {
        const disabled = used.has(p.option);
        return (
          <button
            key={p.option}
            type="button"
            disabled={disabled}
            onClick={() =>
              onAdd({ option: p.option, reasonRejected: p.reasonRejected })
            }
            className="inline-flex items-center gap-1 rounded-md border border-border-hairline bg-bg-surface px-2 py-0.5 text-micro text-fg-default hover:bg-bg-canvas disabled:opacity-40"
            title={p.reasonRejected}
          >
            <PlusIcon className="size-3" aria-hidden />
            {p.option}
          </button>
        );
      })}
    </div>
  );
}
