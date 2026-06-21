import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  GitBranch,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { composerStudent, planSections } from "@/lib/sample/composer";
import { ComposerWorkspace } from "./composer-workspace";
import { Heading } from "@/components/ui/heading";
import { Timestamp } from "@/components/ui/timestamp";
import { SectionLabel } from "@/components/ui/section";

export default function ComposerPage() {
  const complete = planSections.filter((s) => s.status === "complete").length;
  const inReview = planSections.filter((s) => s.status === "in-review").length;

  return (
    <Page>
      <PageBody>
        <Breadcrumb />
        <ComposerHeader complete={complete} inReview={inReview} />
        <ComposerWorkspace />
      </PageBody>
    </Page>
  );
}

function Breadcrumb() {
  return (
    <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
      <Link href="/people" className="inline-flex items-center gap-1 hover:underline">
        <ArrowLeft className="size-3" strokeWidth={1.75} />
        {composerStudent.shortName}
      </Link>
      <span>·</span>
      <span className="text-foreground">Plan composer</span>
    </nav>
  );
}

function ComposerHeader({ complete, inReview }: { complete: number; inReview: number }) {
  return (
    <Card className="gap-0 p-0">
      <div className="flex flex-col gap-4 px-6 py-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <SectionLabel tone="accent">
            Plan composer
          </SectionLabel>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Heading variant="page">
              {composerStudent.fullName}
            </Heading>
            <span className="font-mono text-label text-muted-foreground">
              {composerStudent.caseNumber}
            </span>
            <Badge variant="outline" tone="warning" className="font-normal">
              {composerStudent.planStatus}
            </Badge>
          </div>
          <p className="mt-1 text-label text-muted-foreground">
            Working from the <Timestamp>{composerStudent.planEffective}</Timestamp> plan · drafting since{" "}
            <Timestamp>{composerStudent.draftSince}</Timestamp> · Aisha R.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="outline" size="sm">
            <GitBranch strokeWidth={1.75} />
            View history
          </Button>
          <Button variant="outline" size="sm">
            Save draft
          </Button>
          <Button size="sm" asChild>
            <Link href="/composer/progress-note">
              Open notice to send
              <ArrowRight strokeWidth={2} />
            </Link>
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-border bg-surface-sunk px-6 py-2 text-label text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CircleCheck className="size-3.5 text-status-ok" strokeWidth={1.75} />
          <Num className="text-foreground">
            {complete} / {planSections.length}
          </Num>
          sections complete
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="size-3.5 text-status-warning" strokeWidth={1.75} />
          {inReview} awaiting team feedback
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-primary" strokeWidth={1.75} />
          Auto-saved · <Timestamp>{composerStudent.autosavedAgo}</Timestamp>
        </span>
      </div>
    </Card>
  );
}
