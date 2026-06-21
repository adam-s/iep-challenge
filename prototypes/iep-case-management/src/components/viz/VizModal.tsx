"use client";

import { useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOpenViz, useVizSubjects } from "./VizProvider";
import type { VizSubject, VizSubjectKind } from "./types";
import { StateChartView } from "./StateChartView";
import { RightsGraphView } from "./RightsGraphView";

/**
 * The contextual viz modal. Wide variant of the base Dialog primitive — pulls
 * subjects from the registry, exposes a state-chart / rights-graph tab switch,
 * and selects a subject in the left rail.
 */
export function VizModal() {
  const { open, closeViz } = useOpenViz();
  const subjects = useVizSubjects();

  const isOpen = open != null;
  const stateCharts = useMemo(
    () => subjects.filter((s): s is Extract<VizSubject, { kind: "state-chart" }> => s.kind === "state-chart"),
    [subjects],
  );
  const rightsGraphs = useMemo(
    () => subjects.filter((s): s is Extract<VizSubject, { kind: "rights-graph" }> => s.kind === "rights-graph"),
    [subjects],
  );

  // Track user clicks separately so the open-request defaults don't fight
  // explicit choices the user made after opening.
  const [manualTab, setManualTab] = useState<VizSubjectKind | null>(null);
  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);

  // Reset manual overrides whenever a new open request arrives. The "store
  // previous prop in state and compare during render" pattern is the React
  // docs' recommended way to do this without an effect.
  const openKey = open ? `${open.subjectId ?? ""}|${open.kind ?? ""}` : null;
  const [prevOpenKey, setPrevOpenKey] = useState<string | null>(null);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    setManualTab(null);
    setManualSelectedId(null);
  }

  // Derive the active tab from (manual override → open request → registered subjects).
  let activeTab: VizSubjectKind;
  if (manualTab) {
    activeTab = manualTab;
  } else if (open?.subjectId) {
    activeTab =
      subjects.find((s) => s.id === open.subjectId)?.kind ??
      (stateCharts.length > 0 ? "state-chart" : "rights-graph");
  } else if (open?.kind) {
    activeTab = open.kind;
  } else {
    activeTab = stateCharts.length > 0 ? "state-chart" : "rights-graph";
  }

  const pool = activeTab === "state-chart" ? stateCharts : rightsGraphs;
  const selectedId =
    manualSelectedId && pool.some((s) => s.id === manualSelectedId)
      ? manualSelectedId
      : open?.subjectId && pool.some((s) => s.id === open.subjectId)
        ? open.subjectId
        : pool[0]?.id ?? null;

  const selected = subjects.find((s) => s.id === selectedId);
  const handleOpenChange = (next: boolean) => {
    if (!next) closeViz();
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className="fixed inset-0 z-50 bg-black/20 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        />
        <DialogPrimitive.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex h-[82vh] w-[calc(100vw-2rem)] max-w-6xl -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden rounded-xl bg-bg-surface text-sm text-fg-default shadow-lg ring-1 ring-foreground/10 outline-none",
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          )}
        >
          <Header onClose={closeViz} />
          <Tabs
            activeTab={activeTab}
            onChange={setManualTab}
            stateChartCount={stateCharts.length}
            rightsCount={rightsGraphs.length}
          />
          <div className="flex min-h-0 flex-1 gap-3 p-3">
            <SubjectList
              subjects={pool}
              selectedId={selectedId}
              onSelect={setManualSelectedId}
            />
            <div className="flex min-h-0 flex-1 flex-col">
              {selected ? (
                selected.kind === "state-chart" ? (
                  <StateChartView subject={selected} />
                ) : (
                  <RightsGraphView subject={selected} />
                )
              ) : (
                <EmptyState kind={activeTab} />
              )}
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Header({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border-hairline bg-bg-surface-muted px-4 py-3">
      <div>
        <DialogPrimitive.Title className="font-heading text-base font-medium text-fg-default">
          Visualize this page
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="text-microtext text-fg-muted">
          State charts and rights edges that produced the data you&apos;re looking at.
        </DialogPrimitive.Description>
      </div>
      <DialogPrimitive.Close
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close visualization"
            onClick={onClose}
          />
        }
      >
        <XIcon />
      </DialogPrimitive.Close>
    </div>
  );
}

function Tabs({
  activeTab,
  onChange,
  stateChartCount,
  rightsCount,
}: {
  activeTab: VizSubjectKind;
  onChange: (k: VizSubjectKind) => void;
  stateChartCount: number;
  rightsCount: number;
}) {
  return (
    <div
      role="tablist"
      aria-label="Visualization type"
      className="flex gap-1 border-b border-border-hairline px-3 pt-2"
    >
      <TabButton
        active={activeTab === "state-chart"}
        onClick={() => onChange("state-chart")}
        disabled={stateChartCount === 0}
        label="State charts"
        count={stateChartCount}
      />
      <TabButton
        active={activeTab === "rights-graph"}
        onClick={() => onChange("rights-graph")}
        disabled={rightsCount === 0}
        label="Rights graph"
        count={rightsCount}
      />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  disabled,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  label: string;
  count: number;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      aria-disabled={disabled || undefined}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-2 rounded-t-md border border-b-0 px-3 py-1.5 text-label transition-colors",
        active
          ? "border-border-default bg-bg-surface text-fg-default"
          : "border-transparent text-fg-muted hover:text-fg-default",
        disabled && "cursor-not-allowed opacity-50 hover:text-fg-muted",
      )}
    >
      {label}
      <span
        className={cn(
          "inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 text-microtext",
          active
            ? "bg-status-info-surface text-status-info-fg"
            : "bg-bg-surface-sunk text-fg-muted",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function SubjectList({
  subjects,
  selectedId,
  onSelect,
}: {
  subjects: VizSubject[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (subjects.length === 0) return null;
  return (
    <ul
      role="listbox"
      aria-label="Visualization subjects"
      className="w-48 flex-none space-y-1 overflow-y-auto rounded-md border border-border-hairline bg-bg-surface-muted p-2"
    >
      {subjects.map((s) => (
        <li key={s.id}>
          <button
            role="option"
            aria-selected={s.id === selectedId}
            onClick={() => onSelect(s.id)}
            className={cn(
              "w-full rounded-sm px-2 py-1.5 text-left text-label transition-colors",
              s.id === selectedId
                ? "bg-status-info-surface text-status-info-fg"
                : "text-fg-default hover:bg-bg-surface",
            )}
          >
            {s.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

function EmptyState({ kind }: { kind: VizSubjectKind }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-hairline text-fg-muted">
      <p className="text-label">
        Nothing to {kind === "state-chart" ? "chart" : "graph"} on this page.
      </p>
      <p className="text-microtext text-fg-subtle">
        Pages with relevant data will populate this view automatically.
      </p>
    </div>
  );
}
