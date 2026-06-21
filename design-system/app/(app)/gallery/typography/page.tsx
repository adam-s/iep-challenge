import type { ReactNode } from "react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Specimen } from "../gallery-kit";
import { SectionLabel } from "@/components/ui/section";

export default function TypographyPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Foundations"
        title="Typography"
        description="Geist Sans for everything, Geist Mono for numerals and code. One base size for body and controls — 13 and 14 differ by ~7%, below the threshold the eye reads as hierarchy, so two near sizes read as drift, not a scale."
      />
      <PageBody>
        <Specimen
          title="Type scale"
          note="Five sizes, each with a paired line-height. Every font-size on a surface is one of these."
          api="text-micro | text-label | text-body | text-title | text-hero"
        >
          <div className="space-y-3">
            <TypeRow token="text-hero" px="28 / 34">
              <span className="text-hero font-semibold tracking-tight">Balance the load</span>
            </TypeRow>
            <TypeRow token="text-title" px="20 / 26">
              <span className="text-title font-semibold tracking-tight">Section heading</span>
            </TypeRow>
            <TypeRow token="text-body" px="14 / 24">
              <span className="text-body">Body copy — the default reading size, and all controls.</span>
            </TypeRow>
            <TypeRow token="text-label" px="12 / 18">
              <span className="text-label text-muted-foreground">Metadata and captions</span>
            </TypeRow>
            <TypeRow token="text-micro" px="10 / 16">
              <SectionLabel>
                Eyebrow / footnote
              </SectionLabel>
            </TypeRow>
          </div>
        </Specimen>

        <Specimen title="Monospace" note="Numerals, case numbers, time, and code. Tabular figures keep columns aligned." api="font-mono">
          <div className="space-y-2 font-mono text-body text-foreground">
            <div className="tabular-nums">CM-26-0114 · 62 wpm · 8:42 am</div>
            <div className="tabular-nums">240 / 1200 min · 89%</div>
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}

function TypeRow({ token, px, children }: { token: string; px: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-border pb-3">
      <div className="min-w-0">{children}</div>
      <div className="flex shrink-0 items-baseline gap-3 font-mono text-micro text-muted-foreground">
        <span>{token}</span>
        <span>{px}px</span>
      </div>
    </div>
  );
}
