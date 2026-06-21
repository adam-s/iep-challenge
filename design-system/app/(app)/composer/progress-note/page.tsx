import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  Eye,
  Info,
  RefreshCcw,
  ScrollText,
  Send,
  Sparkles,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Timestamp } from "@/components/ui/timestamp";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Sparkline } from "@/components/ui/sparkline";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  composerStudent,
  progressNoteCitation,
  progressNoteDrafts,
  type ProgressNoteDraft,
  type ProgressNoteStatus,
} from "@/lib/sample/composer";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

const STATUS: Record<ProgressNoteStatus, { label: string; tone: "warning" | "info" | "ok" }> = {
  "ai-draft": { label: "Draft", tone: "warning" },
  edited: { label: "Edited", tone: "info" },
  confirmed: { label: "Confirmed", tone: "ok" },
};

export default function ProgressNotePage() {
  const confirmed = progressNoteDrafts.filter((n) => n.status === "confirmed").length;
  const total = progressNoteDrafts.length;

  return (
    <Page>
      <PageBody>
        <Breadcrumb />
        <NoteHeader confirmed={confirmed} total={total} />

        <Columns preset="main-rail" className="[--rail-w:18rem]">
          <main className="min-w-0 space-y-4">
            {progressNoteDrafts.map((n) => (
              <NoteCard key={n.id} note={n} />
            ))}
            <CitationDisclosure />
          </main>
          <Rail>
            <SendCard confirmed={confirmed} total={total} />
            <FamilyPreviewCard />
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function Breadcrumb() {
  return (
    <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
      <Link href="/composer" className="inline-flex items-center gap-1 hover:underline">
        <ArrowLeft className="size-3" strokeWidth={1.75} />
        Plan composer
      </Link>
      <span>·</span>
      <span className="text-foreground">Progress notes</span>
    </nav>
  );
}

function NoteHeader({ confirmed, total }: { confirmed: number; total: number }) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3" strokeWidth={1.75} />
          Trimester 3 · progress notes
        </SectionLabel>
        <Heading variant="page" className="mt-1">
          {composerStudent.shortName}&apos;s notes for the family
        </Heading>
        <p className="mt-1 max-w-2xl text-body text-muted-foreground">
          Each draft below was built from this trimester&apos;s probe data — about thirty seconds
          each to confirm. The family sees the confirmed versions, never the drafts.
        </p>
      </div>
      <Card size="sm" className="shrink-0 gap-1 p-4">
        <SectionLabel>
          Confirmed
        </SectionLabel>
        <Num variant="stat">
          {confirmed} <span className="text-label text-muted-foreground">/ {total}</span>
        </Num>
      </Card>
    </header>
  );
}

function NoteCard({ note }: { note: ProgressNoteDraft }) {
  const tone = STATUS[note.status];
  const confirmed = note.status === "confirmed";
  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <SectionLabel>
            Goal area · {note.goalArea}
          </SectionLabel>
          <Heading variant="card" className="mt-1">{note.oneLine}</Heading>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {note.trend ? (
            <Sparkline data={note.trend} width={72} height={26} className="text-primary" />
          ) : null}
          <Badge variant="outline" tone={tone.tone} className="shrink-0 font-normal">
            {tone.label}
          </Badge>
        </div>
      </header>

      <div className="px-6 py-4">
        <Field
          label="Note to the family"
          hint={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3 text-primary" strokeWidth={1.75} />
                Draft built <Timestamp variant="inline">{note.generatedAt}</Timestamp>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Info className="size-3" strokeWidth={1.75} />
                Evidence: <span className="text-foreground">{note.evidence}</span>
              </span>
            </span>
          }
        >
          <Textarea
            rows={3}
            defaultValue={note.bodyDraft}
            className="resize-none text-body leading-relaxed"
          />
        </Field>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-sunk px-6 py-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <RefreshCcw strokeWidth={1.75} />
            Re-draft this one
          </Button>
          {!confirmed ? (
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              Skip for now
            </Button>
          ) : null}
        </div>
        <Button
          size="sm"
          disabled={confirmed}
          variant={confirmed ? "outline" : "default"}
          className={cn(
            confirmed && "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
          )}
        >
          {confirmed ? (
            <>
              <CircleCheck strokeWidth={1.75} />
              Confirmed
            </>
          ) : (
            <>
              Confirm note
              <ArrowRight strokeWidth={2} />
            </>
          )}
        </Button>
      </footer>
    </Card>
  );
}

// The notice/report body is rendered above (the four note cards). This rail
// card carries the binding verb — it sits on the same surface that shows the
// body, and the verb is gated until every note is confirmed.
function SendCard({ confirmed, total }: { confirmed: number; total: number }) {
  const ready = confirmed === total;
  const pct = Math.round((confirmed / total) * 100);
  return (
    <Card size="sm" tone="accent" className="gap-0 p-4">
      <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
        <Sparkles className="size-3.5" strokeWidth={1.75} />
        Ready to send
      </SectionLabel>
      <Heading variant="card" className="mt-1">Send the trimester report</Heading>
      <p className="mt-1 text-label leading-relaxed text-muted-foreground">
        Confirm every note, then send all four to the family portal in one packet.
      </p>

      <div className="mt-3">
        <div className="flex items-baseline justify-between text-label">
          <span className="text-muted-foreground">Notes confirmed</span>
          <Num className="text-foreground">
            {confirmed} / {total}
          </Num>
        </div>
        <Progress value={pct} className="mt-1.5" />
      </div>

      <Button size="sm" className="mt-4 w-full" disabled={!ready}>
        <Send strokeWidth={1.75} />
        Confirm and send all
      </Button>
      <p
        className={cn(
          "mt-2 text-center text-label",
          ready ? "text-muted-foreground" : "text-status-warning-fg",
        )}
      >
        {ready
          ? "All notes confirmed — ready to send."
          : `${total - confirmed} note${total - confirmed === 1 ? "" : "s"} left to confirm first.`}
      </p>
    </Card>
  );
}

function FamilyPreviewCard() {
  return (
    <Card size="sm" className="gap-0 p-4">
      <SectionLabel className="inline-flex items-center gap-1.5">
        <ScrollText className="size-3.5" strokeWidth={1.75} />
        How the family sees it
      </SectionLabel>
      <p className="mt-2 text-label leading-relaxed text-foreground">
        Notes land on the family portal as plain-language updates — one per goal, with a small
        progress chart. No probe scores, no jargon.
      </p>
      <Button variant="outline" size="sm" className="mt-3 w-fit" asChild>
        <Link href="/composer">
          <Eye strokeWidth={1.75} />
          Open the family view
        </Link>
      </Button>
    </Card>
  );
}

function CitationDisclosure() {
  return (
    <Accordion type="single" collapsible className="rounded-lg border border-border bg-surface-sunk">
      <AccordionItem value="cite" className="border-b-0">
        <AccordionTrigger className="px-3 py-2 text-label font-normal text-muted-foreground hover:no-underline">
          <span className="inline-flex items-center gap-2">
            <Info className="size-3.5" strokeWidth={1.75} />
            Why is this report required?
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3">
          <div className="border-t border-border pt-2">
            <div className="font-mono text-micro text-muted-foreground">
              {progressNoteCitation.title}
            </div>
            <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
              {progressNoteCitation.body}
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
