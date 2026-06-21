import { Page, PageBody, PageHeader } from "@/components/page";
import { cn } from "@/lib/utils";
import { Specimen } from "../gallery-kit";

// A swatch — a color block over the canvas + its token name. Border so light
// fills (card/background) stay visible on the near-white page.
function Swatch({ cls, token, note }: { cls: string; token: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className={cn("h-14 w-full rounded-md border border-border", cls)} />
      <div className="font-mono text-micro text-foreground">{token}</div>
      {note ? <div className="text-micro text-muted-foreground">{note}</div> : null}
    </div>
  );
}

function SwatchGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">{children}</div>;
}

// A status triad row: solid + surface + fg + border for one tone.
function TriadRow({ tone, label }: { tone: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-24 shrink-0 text-label text-foreground">{label}</span>
      <span className={cn("size-6 rounded-md", `bg-status-${tone}`)} title={`bg-status-${tone}`} />
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-label",
          `border-status-${tone}-border bg-status-${tone}-surface text-status-${tone}-fg`,
        )}
      >
        surface · fg · border
      </span>
      <code className="font-mono text-micro text-muted-foreground">status-{tone}-*</code>
    </div>
  );
}

export default function FoundationsColorPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Foundations"
        title="Color & surfaces"
        description="Color is the only styling knob, and it comes only from tokens. A raw hex on a surface is a drift bug; in app/globals.css it is canon."
      />
      <PageBody>
        <Specimen
          title="Semantic"
          note="Roles, not hues. Components reference the role; the role's value can change without touching a surface."
          api="bg-* / text-*"
        >
          <SwatchGrid>
            <Swatch cls="bg-background" token="background" note="near-white canvas" />
            <Swatch cls="bg-card" token="card" note="white panel" />
            <Swatch cls="bg-foreground" token="foreground" note="ink" />
            <Swatch cls="bg-muted" token="muted" note="sunk" />
            <Swatch cls="bg-primary" token="primary" note="the one accent" />
            <Swatch cls="bg-secondary" token="secondary" />
            <Swatch cls="bg-border" token="border" note="hairline" />
            <Swatch cls="bg-destructive" token="destructive" />
          </SwatchGrid>
        </Specimen>

        <Specimen
          title="Status scale"
          note="Four tones, each a solid (dots, meter fills) plus a surface / fg / border triad (badges, callouts, banners). Reserved for STATE — never for taxonomy."
          api='tone="ok|warning|overdue|info"'
        >
          <div className="space-y-3">
            <TriadRow tone="ok" label="ok" />
            <TriadRow tone="info" label="info" />
            <TriadRow tone="warning" label="warning" />
            <TriadRow tone="overdue" label="overdue" />
          </div>
        </Specimen>

        <Specimen
          title="Surfaces"
          note="The canonical tinted panels. One value each — these replaced ad-hoc opacity guesses (the accent tint hand-rolled at 5%, 10%, and 4% across surfaces). The no-adhoc-surface gate enforces it."
          api="bg-surface-accent / bg-surface-sunk"
        >
          <SwatchGrid>
            <Swatch cls="bg-surface-accent" token="surface-accent" note="the one highlight tint" />
            <Swatch cls="bg-surface-accent border-surface-accent-border" token="surface-accent-border" note="its border" />
            <Swatch cls="bg-surface-sunk" token="surface-sunk" note="the one sunk panel" />
          </SwatchGrid>
        </Specimen>

        <Specimen title="Radius" note="One base radius; the rest derive from it." api="rounded-*">
          <div className="flex flex-wrap items-end gap-4">
            {[
              ["rounded-sm", "sm"],
              ["rounded-md", "md"],
              ["rounded-lg", "lg"],
              ["rounded-xl", "xl"],
            ].map(([cls, label]) => (
              <div key={label} className="flex flex-col items-center gap-1.5">
                <div className={cn("size-14 border border-border bg-surface-sunk", cls)} />
                <code className="font-mono text-micro text-muted-foreground">{label}</code>
              </div>
            ))}
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}
