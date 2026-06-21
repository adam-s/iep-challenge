"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Timestamp } from "@/components/ui/timestamp";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

// The consequential card. The body of the notice is rendered ABOVE the Issue
// affordance, and Issue stays disabled until the reader confirms they've read
// it in the language the family reads — the read+commit surface gates the
// commit, so no one can issue a notice they never saw.
const noticeFields: { label: string; value: string }[] = [
  { label: "Action proposed", value: "Raise the reading-fluency aim and add a co-teach reading block." },
  { label: "Why", value: "Weekly probe data has held above the current aim for six weeks." },
  { label: "Options considered", value: "Keep the current aim; add minutes only. The team chose the combined change." },
  { label: "Evaluation basis", value: "AIMSweb Plus weekly probes, Feb–May 2026." },
  { label: "Effective date", value: "First instructional day after consent is received." },
];

export function IssueNotice() {
  const [acknowledged, setAcknowledged] = React.useState(false);

  return (
    <div className="flex flex-col rounded-xl border border-status-overdue-border bg-card p-6 shadow-sm">
      <span className="inline-flex size-9 items-center justify-center rounded-full bg-status-overdue-surface text-status-overdue-fg">
        <ShieldAlert className="size-4" strokeWidth={1.75} />
      </span>
      <div className="mt-3 text-micro font-medium uppercase tracking-[0.12em] text-status-overdue-fg">
        Consequential
      </div>
      <Heading variant="section" className="mt-1">
        Issue prior written notice to the Rivera family?
      </Heading>
      <p className="mt-2 text-body leading-relaxed text-muted-foreground">
        Sending starts the family&apos;s response window. They will receive this in
        their preferred channel — English by email, Spanish by phone for Marco.
        Edits after this point are visible to them.
      </p>

      {/* The body being bound — shown on this surface, above the verb. */}
      <div className="mt-4 rounded-lg border border-border bg-background p-4">
        <SectionLabel>
          Notice to be sent
        </SectionLabel>
        <dl className="mt-3 space-y-2">
          {noticeFields.map((f) => (
            <div key={f.label}>
              <dt className="text-label font-medium text-foreground">
                {f.label}
              </dt>
              <dd className="text-label leading-relaxed text-muted-foreground">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
        <Separator className="my-3" />
        <ul className="space-y-1 text-label text-muted-foreground">
          <li>Recipients · Elena Rivera, Marco Rivera</li>
          <li>Subject · Annual review — Alex Rivera</li>
          <li>Date sent · <Timestamp variant="inline">today, 4:02 pm</Timestamp></li>
        </ul>
      </div>

      <label className="mt-4 flex items-start gap-2">
        <Checkbox
          checked={acknowledged}
          onCheckedChange={(c) => setAcknowledged(c === true)}
          aria-label="I have read the notice text above in the language the family reads."
          className="mt-0.5"
        />
        <span className="text-label leading-relaxed text-foreground">
          I have read the notice text above in the language the family reads.
        </span>
      </label>

      <div className="mt-4 flex items-center justify-between">
        <Button variant="ghost" size="sm">
          Cancel
        </Button>
        <Button
          variant="destructive"
          size="sm"
          disabled={!acknowledged}
          data-act="notice.issue"
        >
          Issue notice
        </Button>
      </div>
    </div>
  );
}
