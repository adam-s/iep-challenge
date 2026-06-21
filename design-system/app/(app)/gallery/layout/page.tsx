import type { ReactNode } from "react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, type ColumnsPreset } from "@/components/layout";
import { cn } from "@/lib/utils";
import { Specimen } from "../gallery-kit";

export default function LayoutPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Foundations"
        title="Layout & spacing"
        description="Pages are always full-width — there are no centered width tiers, because centering is what produced the dead side-margins we rejected. Structure comes from column presets within the full canvas."
      />
      <PageBody>
        <Specimen
          title="Column presets"
          note="Each preset stacks to one column below lg. Widths are token-driven (--nav-w / --rail-w) so a surface can tune them inline without a new preset."
          api="<Columns preset>"
        >
          <div className="space-y-6">
            <PresetDemo preset="main-rail" label='preset="main-rail"' note="flexible main + fixed rail">
              <Slab label="main" grow />
              <Slab label="rail" />
            </PresetDemo>
            <PresetDemo preset="rail-main" label='preset="rail-main"' note="fixed nav/list + flexible main">
              <Slab label="nav" />
              <Slab label="main" grow />
            </PresetDemo>
            <PresetDemo preset="split" label='preset="split"' note="two equal columns">
              <Slab label="A" grow />
              <Slab label="B" grow />
            </PresetDemo>
            <PresetDemo preset="nav-main-rail" label='preset="nav-main-rail"' note="nav + main + context rail">
              <Slab label="nav" />
              <Slab label="main" grow />
              <Slab label="rail" />
            </PresetDemo>
          </div>
        </Specimen>

        <Specimen
          title="Archetypes"
          note="Two surface shapes: Page (a scrolling document) and Panes (a full-height app surface — mail, calendar, the directory — that fills below the topbar with independently-scrolling columns)."
          api="<Page> · <Panes>"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-body font-medium text-foreground">Page</div>
              <p className="mt-1 text-label text-muted-foreground">
                Header + body, full width, scrolls as a document. Most surfaces.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-body font-medium text-foreground">Panes</div>
              <p className="mt-1 text-label text-muted-foreground">
                Full-height columns that fill below the topbar and scroll independently.
              </p>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Spacing"
          note="A 4px grid with 2px half-steps (the Tailwind scale). No arbitrary values — the geometry gate fails any margin/padding/gap off the grid."
          api="gap-* / p-* / m-*"
        >
          <div className="flex flex-wrap items-end gap-4">
            {[
              ["1", "4px"],
              ["2", "8px"],
              ["3", "12px"],
              ["4", "16px"],
              ["6", "24px"],
              ["8", "32px"],
            ].map(([step, px]) => (
              <div key={step} className="flex flex-col items-center gap-1.5">
                <div
                  className="bg-surface-accent"
                  style={{ width: `${Number(step) * 4}px`, height: `${Number(step) * 4}px` }}
                />
                <code className="font-mono text-micro text-muted-foreground">{px}</code>
              </div>
            ))}
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}

function PresetDemo({
  preset,
  label,
  note,
  children,
}: {
  preset: ColumnsPreset;
  label: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3 font-mono text-micro text-muted-foreground">
        <span className="text-foreground">{label}</span>
        <span>{note}</span>
      </div>
      <Columns preset={preset}>{children}</Columns>
    </div>
  );
}

function Slab({ label, grow }: { label: string; grow?: boolean }) {
  return (
    <div
      className={cn(
        "flex min-h-20 items-center justify-center rounded-md border text-label",
        grow
          ? "border-border bg-surface-sunk text-foreground"
          : "border-dashed border-border bg-card text-muted-foreground",
      )}
    >
      {label}
    </div>
  );
}
