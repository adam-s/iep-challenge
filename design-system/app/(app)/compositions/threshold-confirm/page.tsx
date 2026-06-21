import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IssueNotice } from "./issue-notice";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

// Threshold confirm — a consequential action wrapped in ceremony, shown beside
// a casual one so the contrast is legible. The moon gate before the courtyard:
// a casual action wrapped in ceremony reads as anxious; a consequential action
// without ceremony reads as careless. Match the gate to the moment.
//
// The binding verb (Issue notice) lives ON the surface that renders the body
// of what is being bound — the notice text is above the affordance, and the
// commit is gated behind a read-acknowledgment. That gating is interactive, so
// the consequential card is a "use client" child.
export default function ThresholdConfirmPage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Threshold confirm"
        title="A gate that earns its ceremony."
        description="The weight of the confirmation should match the weight of what it commits. Sending a notice starts a clock and binds a family — so the gate shows the body and asks you to read it first."
      />
      <PageBody>
        <Columns preset="split" className="max-w-4xl">
          {/* Casual confirm — quiet */}
          <Card className="gap-0 p-6">
            <SectionLabel>
              Casual · low stakes
            </SectionLabel>
            <Heading variant="card" as="h2" className="mt-2">
              Save this view as a filter?
            </Heading>
            <p className="mt-1 text-label leading-relaxed text-muted-foreground">
              You can rename or delete it anytime. Nothing leaves your account.
            </p>
            <div className="mt-auto flex justify-end gap-2 pt-6">
              <Button variant="ghost" size="sm">
                Cancel
              </Button>
              <Button size="sm">Save</Button>
            </div>
          </Card>

          {/* Consequential confirm — ceremony, body shown, read-gated */}
          <IssueNotice />
        </Columns>
      </PageBody>
    </Page>
  );
}
