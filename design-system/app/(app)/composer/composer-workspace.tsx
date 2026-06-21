"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  Eye,
  Info,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { PersonName } from "@/components/ui/person-name";
import { Timestamp } from "@/components/ui/timestamp";
import { Callout } from "@/components/ui/callout";
import { Field } from "@/components/ui/field";
import { SectionLabel, SectionHeader } from "@/components/ui/section";
import { Textarea } from "@/components/ui/textarea";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Timeline, type TimelineEntry } from "@/components/ui/timeline";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  plaafpComments,
  plaafpFields,
  plaafpRevisions,
  planSections,
  type ComposerSection,
  type PlaafpField,
  type SectionComment,
  type SectionStatus,
} from "@/lib/sample/composer";

const PLAAFP_ID = "where-they-are";

type BadgeTone = "none" | "ok" | "warning" | "overdue" | "info" | "accent";

// Status circle/badge tone per section state. One mapping, four tones — the chip
// is now driven by the Badge `tone` prop, not a hand-rolled triad string.
const STATUS: Record<SectionStatus, { label: string; ring: string; fill: string; tone: BadgeTone }> = {
  complete: { label: "Complete", ring: "border-status-ok", fill: "bg-status-ok", tone: "ok" },
  "in-review": { label: "In review", ring: "border-status-warning", fill: "bg-status-warning", tone: "warning" },
  draft: { label: "Drafting", ring: "border-status-info", fill: "bg-status-info", tone: "info" },
  untouched: { label: "Not yet", ring: "border-border", fill: "bg-muted", tone: "none" },
};

// ComposerWorkspace — the section rail + the editor pane + the context rail.
// Clicking a section in the rail switches the editor pane IN PLACE (it does not
// navigate); sections that have a dedicated builder offer an explicit link.
export function ComposerWorkspace() {
  const [activeId, setActiveId] = useState(PLAAFP_ID);
  const active = planSections.find((s) => s.id === activeId) ?? planSections[0];

  return (
    <Columns preset="nav-main-rail" className="[--nav-w:13rem] [--rail-w:19rem]">
      <SectionNav activeId={activeId} onSelect={setActiveId} />
      <main className="min-w-0">
        <SectionPanel section={active} />
      </main>
      <Rail>
        <RevisionCard />
        <RightsCard />
      </Rail>
    </Columns>
  );
}

function SectionNav({
  activeId,
  onSelect,
}: {
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <SectionLabel className="mb-2">Sections</SectionLabel>
      <ol className="flex flex-col gap-0.5">
        {planSections.map((s, i) => {
          const active = s.id === activeId;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md border-l-2 px-2 py-2 text-left text-body transition-colors",
                  active
                    ? "border-primary bg-muted font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <StatusCircle status={s.status} index={i} />
                <span className="min-w-0 truncate">{s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function StatusCircle({ status, index }: { status: SectionStatus; index: number }) {
  const tone = STATUS[status];
  if (status === "complete") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-status-ok-surface text-status-ok-fg">
        <Check className="size-3" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <Num
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border bg-card text-micro",
        tone.ring,
        status === "untouched" ? "text-muted-foreground" : "text-foreground",
      )}
    >
      {index + 1}
    </Num>
  );
}

function SectionPanel({ section }: { section: ComposerSection }) {
  const tone = STATUS[section.status];
  const open = plaafpComments.filter((c) => !c.resolved).length;
  const isPlaafp = section.id === PLAAFP_ID;
  const dedicated = section.href?.startsWith("/") ? section.href : null;

  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <Heading variant="section">
            {section.label}
          </Heading>
          <p className="mt-1 text-label text-muted-foreground">
            {section.legalAlias ? `Sometimes called the ${section.legalAlias.toLowerCase()} · ` : ""}
            {section.summary}
          </p>
        </div>
        <Badge variant="outline" tone={tone.tone} className="shrink-0 gap-1.5 font-normal">
          <span className={cn("size-1.5 rounded-full", tone.fill)} aria-hidden />
          {tone.label}
        </Badge>
      </header>

      <div className="space-y-6 px-6 py-6">
        {isPlaafp ? (
          plaafpFields.map((f) => <PlaafpFieldBlock key={f.id} field={f} />)
        ) : (
          <Field label="Draft" hint="Pull from the team's notes, or write it here.">
            <Textarea
              rows={6}
              placeholder={`Draft "${section.label.toLowerCase()}"…`}
              className="resize-none text-body leading-relaxed"
            />
          </Field>
        )}

        {section.citation ? <CitationDisclosure citation={section.citation} /> : null}

        {dedicated ? (
          <Callout
            tone="accent"
            icon={ArrowUpRight}
            title="This section has a dedicated builder"
            action={
              <Button variant="outline" size="sm" className="w-fit" asChild>
                <Link href={dedicated}>Open the builder</Link>
              </Button>
            }
          >
            Open it to work with the full set of fields, then come back — your changes
            show up here.
          </Callout>
        ) : null}

        {isPlaafp ? <CommentThread comments={plaafpComments} open={open} /> : null}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-sunk px-6 py-4">
        <Button variant="ghost" size="sm" className="text-primary">
          <Sparkles strokeWidth={1.75} />
          Suggest a tighter draft
        </Button>
        <Button size="sm">
          <CircleCheck strokeWidth={1.75} />
          Mark this section complete
        </Button>
      </footer>
    </Card>
  );
}

function PlaafpFieldBlock({ field }: { field: PlaafpField }) {
  return (
    <Field
      label={field.label}
      action={
        <button className="text-label text-primary hover:underline">Pull from probes</button>
      }
      hint={
        <span className="flex flex-wrap items-center gap-1.5">
          <span>Source</span>
          {field.sources.map((s) => (
            <Badge
              key={s}
              variant="outline"
              className="bg-surface-sunk font-normal text-muted-foreground"
            >
              {s}
            </Badge>
          ))}
        </span>
      }
    >
      <Textarea
        rows={4}
        defaultValue={field.paragraph}
        className="resize-none text-body leading-relaxed"
      />
    </Field>
  );
}

// CFR text lives ONLY inside an expand-to-read disclosure.
function CitationDisclosure({ citation }: { citation: { title: string; body: string } }) {
  return (
    <Accordion type="single" collapsible className="rounded-lg border border-border bg-surface-sunk">
      <AccordionItem value="cite" className="border-b-0">
        <AccordionTrigger className="px-3 py-2 text-label font-normal text-muted-foreground hover:no-underline">
          <span className="inline-flex items-center gap-2">
            <Info className="size-3.5" strokeWidth={1.75} />
            Why is this section required?
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3">
          <div className="border-t border-border pt-2">
            <div className="font-mono text-micro text-muted-foreground">{citation.title}</div>
            <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
              {citation.body}
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function CommentThread({ comments, open }: { comments: SectionComment[]; open: number }) {
  return (
    <div>
      <SectionHeader title="Team comments" count={`${open} open`} />
      <ul className="mt-2 space-y-2">
        {comments.map((c) => (
          <li
            key={c.id}
            className={cn(
              "flex items-start gap-3 rounded-lg border border-border p-3",
              c.resolved ? "bg-surface-sunk" : "bg-card",
            )}
          >
            <InitialsAvatar name={c.author} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-label">
                <PersonName>{c.author}</PersonName>
                <span className="text-muted-foreground">{c.role}</span>
                {c.resolved ? (
                  <Badge variant="outline" tone="ok" className="font-normal">
                    Resolved
                  </Badge>
                ) : null}
                <span className="ml-auto text-muted-foreground"><Timestamp>{c.at}</Timestamp></span>
              </div>
              <p className="mt-1 text-body leading-relaxed text-foreground">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2">
        <InitialsAvatar name="Aisha R." size="sm" />
        <span className="text-label text-muted-foreground">
          Reply to the team, or drop a note for yourself…
        </span>
      </div>
    </div>
  );
}

function RevisionCard() {
  const entries: TimelineEntry[] = plaafpRevisions.map((r) => ({
    id: r.id,
    title: (
      <span>
        <PersonName>{r.author}</PersonName>{" "}
        <span className="text-muted-foreground">{r.summary}</span>
      </span>
    ),
    when: r.at,
    tone: r.tone,
  }));
  return (
    <Card size="sm" className="gap-0 p-0">
      <header className="border-b border-border px-4 py-3">
        <SectionHeader
          title="Recent changes"
          action={
            <Link href="#" className="text-label text-primary hover:underline">
              All
            </Link>
          }
        />
      </header>
      <div className="px-4 py-4">
        <Timeline entries={entries} />
      </div>
    </Card>
  );
}

function RightsCard() {
  return (
    <Callout
      tone="accent"
      icon={ScrollText}
      title="Reminder"
      action={
        <Button variant="outline" size="sm" className="w-fit" asChild>
          <Link href="/composer/progress-note">
            <Eye strokeWidth={1.75} />
            Preview the family view
          </Link>
        </Button>
      }
    >
      The family sees the family-language version of this plan. Anything written here is
      summarized — not copy-pasted — on their portal.
    </Callout>
  );
}
