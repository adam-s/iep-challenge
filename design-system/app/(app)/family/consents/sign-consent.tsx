"use client";

// The signing surface for one consent. The binding verb (Sign) lives here, on
// the same surface that renders the FULL body of what's being signed ABOVE it —
// never a Send/Sign button on a row that doesn't show the body. The CommitBar
// gates the verb behind an "I have read this" Checkbox; until it's checked the
// verb is disabled and the bar explains exactly what's missing, so the guard
// never dead-ends. Plain-language throughout; the verbatim regulation text is
// tucked inside the expand-to-read Accordion only.

import { useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CommitBar } from "@/components/ui/commit-bar";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { FamilyConsent } from "@/lib/sample/family";
import { SectionLabel } from "@/components/ui/section";

export function SignConsent({ consent }: { consent: FamilyConsent }) {
  const [read, setRead] = useState(false);
  const [signed, setSigned] = useState(false);

  if (signed) {
    return (
      <Card tone="ok">
        <div className="flex items-start gap-3 px-6">
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-status-ok-fg"
            strokeWidth={1.75}
          />
          <div>
            <div className="text-body font-medium text-status-ok-fg">
              Thank you — “{consent.title}” is signed.
            </div>
            <p className="mt-1 text-label leading-relaxed text-status-ok-fg/80">
              We’ve let {consent.title.toLowerCase().includes("doctor") ? "the office" : "the team"} know.
              You can change your mind later — just reply to any message and
              we’ll walk you through it.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const checkboxId = `read-${consent.id}`;

  return (
    <Card tone="accent" className="overflow-hidden py-0">
      <div className="space-y-4 px-6 py-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Heading variant="section" as="h3">
              {consent.title}
            </Heading>
            <p className="mt-1 text-body leading-relaxed text-foreground">
              {consent.what}
            </p>
          </div>
          {consent.deadline ? (
            <DeadlinePill
              label={consent.deadline}
              tone={consent.deadlineTone ?? "neutral"}
            />
          ) : null}
        </div>

        {/* The BODY of what's being signed — rendered above the commit. */}
        <div className="space-y-3 rounded-md border border-border bg-card px-4 py-4">
          <SectionLabel>
            What you’re saying yes to
          </SectionLabel>
          <p className="text-body leading-relaxed text-foreground">{consent.why}</p>
          <p className="text-body leading-relaxed text-foreground">{consent.body}</p>
        </div>

        {consent.citation ? (
          <Accordion type="single" collapsible>
            <AccordionItem value="law" className="border-b-0">
              <AccordionTrigger className="text-label text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ChevronRight className="size-3.5" strokeWidth={1.75} />
                  What does the law actually say?
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <div className="rounded-md border border-border bg-surface-sunk px-4 py-3">
                  <div className="font-mono text-micro text-muted-foreground">
                    {consent.citation.title}
                  </div>
                  <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
                    {consent.citation.body}
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ) : null}

        <Label htmlFor={checkboxId} className="items-start gap-2">
          <Checkbox
            id={checkboxId}
            checked={read}
            onCheckedChange={(v) => setRead(v === true)}
            aria-label="I've read this and I understand what I'm agreeing to."
            className="mt-0.5"
          />
          <span className="text-body font-normal leading-relaxed text-foreground">
            I’ve read this and I understand what I’m agreeing to.
          </span>
        </Label>
      </div>

      <CommitBar
        ready={read}
        blockedReason="Check the box above once you've read this."
        note="You can take back this permission at any time."
        className="bg-surface-accent"
      >
        <Button variant="outline" size="sm" type="button">
          Not now
        </Button>
        <Button
          size="sm"
          type="button"
          disabled={!read}
          onClick={() => setSigned(true)}
        >
          <CheckCircle2 className="size-3.5" strokeWidth={2} />
          Sign permission
        </Button>
      </CommitBar>
    </Card>
  );
}
