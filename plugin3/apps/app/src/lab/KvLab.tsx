/**
 * TEMP — key/value display comparison. Six ways to render a key→value list, all
 * composed from shadcn/Kibo primitives + our tokens so they're consistent with
 * the app. Pick one (or two: a dense inline + a stacked), delete the rest.
 * /lab/kv, under Experiments. Throwaway.
 */
import { type ReactNode } from "react";
import {
  PageLayout,
  PageHeader,
  Heading,
  Text,
  SectionLabel,
  Separator,
  Badge,
  StatusPill,
  Card,
  Pill,
  type StatusTone,
} from "@keystone/ui";

const FIELDS: readonly { readonly k: string; readonly v: string }[] = [
  { k: "Student", v: "Theo Nguyen" },
  { k: "Date of birth", v: "Aug 14, 2014" },
  { k: "Grade", v: "5" },
  { k: "Disability", v: "Specific learning disability" },
  { k: "Case manager", v: "Casey Rivera" },
  { k: "Placement", v: "Resource room" },
  { k: "Annual review", v: "May 30, 2026" },
];

const STATUS_FIELDS: readonly { readonly k: string; readonly v: string; readonly tone: StatusTone }[] = [
  { k: "IEP status", v: "Active", tone: "success" },
  { k: "Parent consent", v: "On file", tone: "success" },
  { k: "Re-evaluation", v: "Overdue", tone: "danger" },
];

/**
 * KvRow — one inline key/value row that keeps a CONSISTENT rhythm whether the
 * value is text or a chip: a fixed row height + items-center, so a taller chip
 * doesn't make its row taller than a text row. Hairline between rows.
 */
function KvRow(props: { readonly k: string; readonly children: ReactNode }) {
  return (
    <div data-kvrow className="flex min-h-9 items-center justify-between gap-6 border-border [&:not(:last-child)]:border-b">
      <span className="text-body font-medium text-foreground">{props.k}</span>
      <span className="text-right text-body text-muted-foreground">{props.children}</span>
    </div>
  );
}

function Variant(props: { readonly n: number; readonly title: string; readonly note: string; readonly children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="grid gap-0.5">
        <Heading level={3}>{props.n}. {props.title}</Heading>
        <Text tone="muted">{props.note}</Text>
      </div>
      <Card className="max-w-md p-5">{props.children}</Card>
    </section>
  );
}

export function KvLab() {
  return (
    <PageLayout variant="wide" header={<PageHeader eyebrow="Experiments" title="Key / value — display options" />}>
      <div className="grid gap-8 lg:grid-cols-2">
        {/* 1 — inline, a hairline rule between each row */}
        <Variant n={1} title="Inline · rule between rows" note="Key (medium) left, value right; a hairline separates each row.">
          <div>
            {FIELDS.map((f, i) => (
              <div key={f.k} className={`flex items-baseline justify-between gap-6 py-2 ${i > 0 ? "border-t border-border" : ""}`}>
                <span className="text-body font-medium text-foreground">{f.k}</span>
                <span className="text-body text-muted-foreground">{f.v}</span>
              </div>
            ))}
          </div>
        </Variant>

        {/* 2 — inline, a dotted leader rule fills the gap key ···· value */}
        <Variant n={2} title="Inline · leader rule" note="Key and value on one row, a dotted leader rule bridging them.">
          <div className="grid gap-3">
            {FIELDS.map((f) => (
              <div key={f.k} className="flex items-baseline gap-2">
                <span className="text-body font-medium text-foreground">{f.k}</span>
                <span aria-hidden className="mb-[3px] flex-1 border-b border-dashed border-border" />
                <span className="text-body text-muted-foreground">{f.v}</span>
              </div>
            ))}
          </div>
        </Variant>

        {/* 3 — stacked, uppercase eyebrow key above the value */}
        <Variant n={3} title="Stacked · eyebrow key" note="Lighter uppercase key above the value, left-aligned (the SectionLabel idiom).">
          <div className="grid gap-4">
            {FIELDS.map((f) => (
              <div key={f.k} className="grid gap-0.5">
                <SectionLabel>{f.k}</SectionLabel>
                <span className="text-body text-foreground">{f.v}</span>
              </div>
            ))}
          </div>
        </Variant>

        {/* 4 — stacked cells in a two-column grid */}
        <Variant n={4} title="Stacked · two-column grid" note="The eyebrow+value cell, tiled two-up — compact for many fields.">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {FIELDS.map((f) => (
              <div key={f.k} className="grid gap-0.5">
                <SectionLabel>{f.k}</SectionLabel>
                <span className="text-body text-foreground">{f.v}</span>
              </div>
            ))}
          </div>
        </Variant>

        {/* 5 — aligned definition-list columns */}
        <Variant n={5} title="Aligned columns (dl)" note="Muted key in a fixed left column, values aligned; rows divided.">
          <div className="grid grid-cols-[9rem_1fr]">
            {FIELDS.map((f, i) => (
              <div key={f.k} className="contents">
                <div className={`py-2 pr-4 text-body text-muted-foreground ${i > 0 ? "border-t border-border" : ""}`}>{f.k}</div>
                <div className={`py-2 text-body text-foreground ${i > 0 ? "border-t border-border" : ""}`}>{f.v}</div>
              </div>
            ))}
          </div>
        </Variant>

        {/* 6 — value as a status chip (shadcn Badge / Kibo Pill) */}
        <Variant n={6} title="Inline · chip value" note="For status-like values: key left, a StatusPill (or Kibo Pill / shadcn Badge) right.">
          <div>
            {STATUS_FIELDS.map((f, i) => (
              <div key={f.k} className={`flex items-center justify-between gap-6 py-2.5 ${i > 0 ? "border-t border-border" : ""}`}>
                <span className="text-body font-medium text-foreground">{f.k}</span>
                <StatusPill tone={f.tone}>{f.v}</StatusPill>
              </div>
            ))}
            <Separator className="my-2" />
            <div className="flex items-center justify-between gap-6 py-1">
              <span className="text-body font-medium text-foreground">Tags</span>
              <span className="flex gap-1.5">
                <Badge variant="secondary">504</Badge>
                <Pill>SLD</Pill>
              </span>
            </div>
          </div>
        </Variant>

        {/* 7 — inline mixing text + chip values, with a consistent row rhythm */}
        <Variant n={7} title="Inline · text + chip (consistent rows)" note="One list mixing plain text and chip values; every row is the same height (items-center + min-h), so the vertical rhythm stays even.">
          <div data-kvgroup>
            <KvRow k="Student">Theo Nguyen</KvRow>
            <KvRow k="IEP status"><StatusPill tone="success">Active</StatusPill></KvRow>
            <KvRow k="Grade">5</KvRow>
            <KvRow k="Parent consent"><StatusPill tone="success">On file</StatusPill></KvRow>
            <KvRow k="Placement">Resource room</KvRow>
            <KvRow k="Re-evaluation"><StatusPill tone="danger">Overdue</StatusPill></KvRow>
            <KvRow k="Tags">
              <span className="flex justify-end gap-1.5">
                <Badge variant="secondary">504</Badge>
                <Pill>SLD</Pill>
              </span>
            </KvRow>
          </div>
        </Variant>
      </div>
    </PageLayout>
  );
}
