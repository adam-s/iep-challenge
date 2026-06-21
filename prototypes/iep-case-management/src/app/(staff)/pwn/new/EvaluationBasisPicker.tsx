"use client";

import { PlusIcon } from "lucide-react";
import { EVALUATION_BASIS_PICKS } from "@/lib/pwn/vocabulary";

export function EvaluationBasisPicker({
  selectedKinds,
  onAdd,
}: {
  selectedKinds: string[];
  onAdd: (pick: { kind: string; reference: string }) => void;
}) {
  const used = new Set(selectedKinds);
  return (
    <div className="flex flex-wrap gap-1.5 rounded-md border border-dashed border-border-hairline bg-bg-surface-muted px-3 py-2">
      <span className="text-micro uppercase tracking-wide text-fg-subtle">
        Quick add:
      </span>
      {EVALUATION_BASIS_PICKS.map((p) => {
        const disabled = used.has(p.kind);
        return (
          <button
            key={p.kind}
            type="button"
            disabled={disabled}
            onClick={() =>
              onAdd({ kind: p.kind, reference: p.exampleReference })
            }
            className="inline-flex items-center gap-1 rounded-md border border-border-hairline bg-bg-surface px-2 py-0.5 text-micro text-fg-default hover:bg-bg-canvas disabled:opacity-40"
          >
            <PlusIcon className="size-3" aria-hidden />
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
