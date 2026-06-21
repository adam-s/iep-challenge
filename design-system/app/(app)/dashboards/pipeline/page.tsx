import { ArrowRight } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Num } from "@/components/ui/num";
import { MeterBar } from "@/components/ui/meter-bar";
import { pipeline } from "@/lib/sample/analytics";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

export default function PipelinePage() {
  const total = pipeline.reduce((s, p) => s + p.count, 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Dashboard · Pipeline"
        title="From referral to plan, end to end."
        description="One column per stage. The numeral is the count; the meter is its share of the pipeline; the pill is the next statutory clock the team is racing in that stage."
      />
      <PageBody>
        <Card className="gap-0 overflow-hidden p-0">
          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
            {pipeline.map((stage, i) => (
              <section key={stage.id} className="flex flex-col px-4 py-4">
                <div className="flex items-center gap-2">
                  <SectionLabel>
                    Stage {i + 1}
                  </SectionLabel>
                  {i < pipeline.length - 1 ? (
                    <ArrowRight className="size-3 text-muted-foreground" strokeWidth={1.75} />
                  ) : null}
                </div>
                <Heading variant="card" as="h2" className="mt-1">{stage.label}</Heading>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <Num variant="hero">{stage.count}</Num>
                  <span className="text-label text-muted-foreground">students</span>
                </div>

                <MeterBar value={stage.count} max={total} status="ok" className="mt-3 h-1" />
                <div className="mt-1.5 text-right font-mono text-micro text-muted-foreground">
                  {Math.round((stage.count / total) * 100)}% of all
                </div>

                <p className="mt-3 text-label leading-relaxed text-muted-foreground">
                  {stage.description}
                </p>

                <div className="mt-auto pt-4">
                  {stage.sla ? (
                    <DeadlinePill label={stage.sla.label} due={stage.sla.due} tone={stage.sla.tone} />
                  ) : (
                    <Badge variant="outline" tone="ok">
                      <span className="size-1.5 rounded-full bg-status-ok" />
                      In service
                    </Badge>
                  )}
                </div>
              </section>
            ))}
          </div>
        </Card>
      </PageBody>
    </Page>
  );
}
