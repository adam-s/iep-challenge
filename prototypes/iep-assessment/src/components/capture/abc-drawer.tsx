"use client";

// Vaul-based bottom-sheet drawer for the Texas A-B-C Recording form's five
// fields plus the optional behaviorFunction. Slides up from the bottom with
// drag-to-dismiss; on desktop renders as a centered modal sheet.
//
// Texas A-B-C form sub-prompts are quoted verbatim — they're load-bearing
// for the "follows Texas SPED Support" claim and are part of the form's
// instructional intent.

import { useState } from "react";
import { Drawer } from "vaul";
import { cn } from "@/lib/utils";
import { ABC_FIELD_DEFINITIONS } from "@/lib/definitions";

export type AbcValue = {
  antecedent: string;
  behavior: string;
  consequence: string;
  effect: string;
};

const EMPTY: AbcValue = {
  antecedent: "",
  behavior: "",
  consequence: "",
  effect: "",
};

export function AbcDrawer({
  value,
  behaviorFunction,
  onChange,
  onBehaviorFunctionChange,
}: {
  value: AbcValue | null;
  behaviorFunction: string;
  onChange: (next: AbcValue | null) => void;
  onBehaviorFunctionChange: (next: string) => void;
}) {
  const populated = value !== null;
  const current = value ?? EMPTY;

  const ready =
    !!current.antecedent &&
    !!current.behavior &&
    !!current.consequence &&
    !!current.effect;

  return (
    <Drawer.Root>
      <Drawer.Trigger
        className={cn(
          "rounded-lg border px-3 py-2 text-left text-sm transition",
          populated
            ? "border-primary bg-primary/5"
            : "border-dashed border-border bg-card hover:bg-muted",
        )}
      >
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          ABC details {populated ? "· populated" : "· optional"}
        </div>
        <div className="mt-0.5">
          {populated
            ? `${current.behavior.slice(0, 60)}…`
            : "Open to record antecedent, behavior, consequence, and effect"}
        </div>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Drawer.Content className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex max-h-[90vh] w-full max-w-[480px] flex-col rounded-t-2xl border border-border bg-background shadow-xl outline-none">
          <Drawer.Title className="sr-only">A-B-C Recording</Drawer.Title>
          <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-muted" />
          <div className="overflow-y-auto px-4 py-4">
            <header className="mb-3">
              <h3 className="text-base font-semibold">A-B-C Recording</h3>
              <p className="text-xs text-muted-foreground">
                Texas A-B-C form (Feb 2025). All four columns are required;
                behavior function is optional.
              </p>
            </header>

            <AbcField
              field="antecedent"
              value={current.antecedent}
              onChange={(v) => onChange({ ...current, antecedent: v })}
            />
            <AbcField
              field="behavior"
              value={current.behavior}
              onChange={(v) => onChange({ ...current, behavior: v })}
            />
            <AbcField
              field="consequence"
              value={current.consequence}
              onChange={(v) => onChange({ ...current, consequence: v })}
            />
            <AbcField
              field="effect"
              value={current.effect}
              onChange={(v) => onChange({ ...current, effect: v })}
            />

            <label className="mt-4 block">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Behavior function (optional)
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Hypothesized function (e.g., escape, attention, sensory,
                tangible). Texas Competing Pathways tool requires a
                hypothesized function but does not publish a controlled
                vocabulary.
              </p>
              <input
                type="text"
                value={behaviorFunction}
                onChange={(e) => onBehaviorFunctionChange(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
              />
            </label>

            <ClearWithConfirm
              hasContent={populated}
              onConfirm={() => onChange(null)}
            />

            <div className="mt-4 flex gap-2">
              <Drawer.Close
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                title="Close without saving — partial state stays in the form"
              >
                Cancel
              </Drawer.Close>
              <Drawer.Close
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition",
                  // Always enabled — partial work is preserved in state and
                  // only validated at save-time. Disabling Done would trap
                  // users with half-filled drawers.
                  ready
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/90",
                )}
              >
                {ready ? "Done" : "Save partial"}
              </Drawer.Close>
            </div>
            {!ready && populated ? (
              <p className="mt-1 text-[0.65rem] text-muted-foreground">
                ABC will be omitted from the saved interaction until all four
                columns are filled.
              </p>
            ) : null}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

// Two-tap clear: first tap arms the confirm; second tap within the
// hasContent window actually clears. Avoids accidental misfires on the
// iPad-in-a-noisy-classroom population.
function ClearWithConfirm({
  hasContent,
  onConfirm,
}: {
  hasContent: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  if (!hasContent) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (armed) {
          onConfirm();
          setArmed(false);
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 4000);
        }
      }}
      className={cn(
        "mt-3 w-full rounded-lg border px-3 py-2 text-xs transition",
        armed
          ? "border-destructive bg-destructive/10 text-destructive hover:bg-destructive/20"
          : "border-border text-muted-foreground hover:bg-muted",
      )}
    >
      {armed
        ? "Tap again to clear all four ABC fields"
        : "Clear ABC"}
    </button>
  );
}

function AbcField({
  field,
  value,
  onChange,
}: {
  field: keyof typeof ABC_FIELD_DEFINITIONS;
  value: string;
  onChange: (v: string) => void;
}) {
  const def = ABC_FIELD_DEFINITIONS[field];
  return (
    <label className="mt-3 block">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {def.term}
      </div>
      <p className="mt-0.5 text-xs italic text-muted-foreground">
        {def.short}
      </p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
      />
    </label>
  );
}
