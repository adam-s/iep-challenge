import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { liveProbe } from "@/lib/sample/progress";
import { ProbeWorkspace } from "./probe-workspace";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

export default function ProbeWorkspacePage() {
  return (
    <Page>
      <header className="border-b border-border py-8">
        <nav className="flex items-center justify-between gap-3 text-label text-muted-foreground">
          <Link
            href={`/monitoring/${liveProbe.studentId}`}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Back to wired probes
          </Link>
          <span className="font-mono">
            {liveProbe.caseNumber} · {liveProbe.shortName} · {liveProbe.boundGoalLabel}
          </span>
        </nav>
        <div className="mt-4">
          <SectionLabel tone="accent">
            Live probe · {liveProbe.vendor}
          </SectionLabel>
          <Heading variant="page" className="mt-1">
            {liveProbe.probeName}
          </Heading>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {liveProbe.passage}
            </Badge>
            <Badge variant="outline" className="font-mono font-normal text-muted-foreground">
              {Math.floor(liveProbe.durationSeconds / 60)}:
              {String(liveProbe.durationSeconds % 60).padStart(2, "0")} window
            </Badge>
          </div>
        </div>
      </header>

      <PageBody>
        <Card className="p-6 lg:p-8">
          <ProbeWorkspace
            durationSeconds={liveProbe.durationSeconds}
            targetWcpm={liveProbe.targetWcpm}
            initialWords={liveProbe.initialWords}
            initialErrors={liveProbe.initialErrors}
          />
          <p className="mt-2 text-label leading-relaxed text-muted-foreground">{liveProbe.aimNote}</p>
        </Card>

        <Card size="sm" className="flex-row items-center gap-3 p-4">
          <Sparkles className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} />
          <span className="text-label text-muted-foreground">
            <span className="text-foreground">Up next:</span> {liveProbe.upNext}
          </span>
          <Link
            href={`/monitoring/${liveProbe.studentId}`}
            className="ml-auto inline-flex shrink-0 items-center gap-1 text-label font-medium text-primary"
          >
            Skip to detail <ArrowRight className="size-3" strokeWidth={2} />
          </Link>
        </Card>
      </PageBody>
    </Page>
  );
}
