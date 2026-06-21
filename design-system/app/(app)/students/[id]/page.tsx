import {
  CalendarPlus,
  FileText,
  MessageSquare,
  ShieldCheck,
  SquarePen,
  Users,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { MeterBar } from "@/components/ui/meter-bar";
import { Sparkline } from "@/components/ui/sparkline";
import { EmptyState } from "@/components/ui/empty-state";
import { ActivityFeed } from "@/components/ui/activity-feed";
import { ViewTabs } from "@/components/ui/view-tabs";
import { cn } from "@/lib/utils";
import { getPerson } from "@/lib/sample/people";
import { getStudentActivity } from "@/lib/sample/activity";
import {
  getStudentRecord,
  studentTabs,
  type StudentRecord,
  type StudentTab,
} from "@/lib/sample/records";
import { RecordHeader } from "@/components/ui/record-header";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const record = getStudentRecord(id);
  const person = getPerson(record.personId);
  const tab: StudentTab = studentTabs.find((t) => t === sp.tab) ?? "Plan";

  return (
    <Page>
      {/* Hero header */}
      <RecordHeader
        avatar={<InitialsAvatar name={person.name} size="lg" />}
        backHref="/people"
        backLabel="← Caseload"
        title={person.name}
        meta={
          <>
            <span>{person.org}</span>
            <span aria-hidden>·</span>
            <span className="text-foreground">{record.planType}</span>
            {person.pronouns ? (
              <span className="text-label">· {person.pronouns}</span>
            ) : null}
          </>
        }
        actions={
          <>
            <DeadlinePill
              label={record.nextDeadline.label}
              due={record.nextDeadline.due}
              tone={record.nextDeadline.tone}
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm">
                <MessageSquare /> Message family
              </Button>
              <Button variant="outline" size="sm">
                <CalendarPlus /> Schedule
              </Button>
              <Button variant="outline" size="sm">
                <SquarePen /> Edit plan
              </Button>
            </div>
          </>
        }
      />

      {/* Tabs — server-rendered via ?tab=, keeping the surface SSR-clean. */}
      <ViewTabs
        activeId={tab}
        tabs={studentTabs.map((t) => ({
          id: t,
          label: t,
          href: `/students/${id}?tab=${t}`,
        }))}
      />

      <PageBody>
        <Columns preset="main-rail" className="[--rail-w:18rem]">
          <div className="min-w-0">
            {tab === "Plan" ? <PlanTab record={record} /> : null}
            {tab === "Evaluations" ? <EvaluationsTab record={record} /> : null}
            {tab === "Services" ? <ServicesTab record={record} /> : null}
            {tab === "History" ? <HistoryTab studentId={id} /> : null}
          </div>

          <Rail>
            <MetaCard
              icon={FileText}
              title="Plan status"
              rows={[
                { k: "Type", v: record.planType },
                { k: "Status", v: record.planStatus },
                { k: "Services / week", v: record.servicesPerWeek },
              ]}
            />
            <MetaCard
              icon={Users}
              title="Team"
              rows={[
                { k: "Case manager", v: record.caseManager },
                { k: "School", v: person.org },
              ]}
            />
            {/* "Why can I see this?" — the access-justification affordance. */}
            <Callout tone="neutral" icon={ShieldCheck}>
              You can see this plan because you are{" "}
              <span className="font-medium">{person.name.split(" ")[0]}</span>’s case manager.
            </Callout>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function PlanTab({ record }: { record: StudentRecord }) {
  return (
    <div className="space-y-8">
      <Section title="Plan summary">
        <p className="max-w-prose text-body leading-relaxed text-foreground">
          {record.planSummary}
        </p>
      </Section>

      <Section title="Goals">
        {record.goals.length ? (
          <ul className="space-y-3">
            {record.goals.map((g) => (
              <li key={g.domain}>
                <Card size="sm" className="gap-3 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <SectionLabel tone="accent">
                        {g.domain}
                      </SectionLabel>
                      <p className="mt-1.5 max-w-prose text-body leading-relaxed text-foreground">
                        {g.statement}
                      </p>
                    </div>
                    <Sparkline data={g.trend} width={72} height={28} className="shrink-0 text-primary" />
                  </div>
                  <div className="flex items-center gap-3">
                    <MeterBar value={g.progress} max={100} status="ok" className="max-w-xs" />
                    <Num variant="meta">
                      {g.progress}%
                    </Num>
                  </div>
                  <div className="text-label text-muted-foreground">{g.latest}</div>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={FileText}
            title="No goals yet"
            description="Goals are set once the team confirms eligibility and the plan is drafted."
          />
        )}
      </Section>

      <Section title="Accommodations">
        <Card size="sm" className="gap-0 overflow-hidden p-0">
          {record.accommodations.map((a, i) => (
            <div
              key={a.label}
              className={cn(
                "grid grid-cols-[200px_1fr] gap-4 px-4 py-3 text-body",
                i < record.accommodations.length - 1 && "border-b border-border",
              )}
            >
              <span className="font-medium text-foreground">{a.label}</span>
              <span className="text-muted-foreground">{a.detail}</span>
            </div>
          ))}
        </Card>
      </Section>
    </div>
  );
}

function EvaluationsTab({ record }: { record: StudentRecord }) {
  return (
    <Section title="Evaluations">
      {record.evaluations.length ? (
        <ul className="space-y-3">
          {record.evaluations.map((e) => (
            <li key={e.id}>
              <Card size="sm" className="gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-body font-medium text-foreground">{e.name}</div>
                    <div className="mt-0.5 text-label text-muted-foreground">{e.area}</div>
                  </div>
                  <Badge variant="outline" tone={e.tone} className="shrink-0">
                    {e.status}
                  </Badge>
                </div>
                {e.summary ? (
                  <p className="max-w-prose text-label leading-relaxed text-muted-foreground">
                    {e.summary}
                  </p>
                ) : null}
                <Separator />
                <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
                  <span>{e.examiner}</span>
                  <span className="font-mono text-micro">{e.date}</span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={FileText}
          title="No evaluations on file"
          description="Evaluations appear here once an examiner records or schedules one."
        />
      )}
    </Section>
  );
}

function ServicesTab({ record }: { record: StudentRecord }) {
  return (
    <Section title="Services this week">
      {record.services.length ? (
        <Card size="sm" className="gap-0 overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Service</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Setting</TableHead>
                <TableHead className="w-44">Minutes</TableHead>
                <TableHead className="pr-4 text-right">Frequency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {record.services.map((s) => {
                const status = s.deliveredMin < s.plannedMin ? "warning" : "ok";
                return (
                  <TableRow key={s.id}>
                    <TableCell className="pl-4 font-medium text-foreground">{s.service}</TableCell>
                    <TableCell className="text-muted-foreground">{s.provider}</TableCell>
                    <TableCell className="text-muted-foreground">{s.setting}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <MeterBar value={s.deliveredMin} max={s.plannedMin} status={status} className="w-20" />
                        <Num className="text-micro text-muted-foreground">
                          {s.deliveredMin}/{s.plannedMin}
                        </Num>
                      </div>
                    </TableCell>
                    <TableCell className="pr-4 text-right text-muted-foreground">{s.frequency}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title="No services scheduled yet"
          description="Service minutes are set after the team agrees on the plan."
        />
      )}
    </Section>
  );
}

function HistoryTab({ studentId }: { studentId: string }) {
  const activity = getStudentActivity(studentId);
  return (
    <Section title="Activity">
      {activity.length ? (
        <ActivityFeed entries={activity} />
      ) : (
        <EmptyState title="Nothing recorded yet" description="Plan events appear here as the team works." />
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <SectionLabel className="mb-3">
        {title}
      </SectionLabel>
      {children}
    </section>
  );
}

function MetaCard({
  icon: Icon,
  title,
  rows,
}: {
  icon: typeof FileText;
  title: string;
  rows: { k: string; v: string }[];
}) {
  return (
    <Card size="sm" className="gap-3 p-4">
      <SectionLabel className="inline-flex items-center gap-1.5">
        <Icon className="size-3.5" strokeWidth={1.75} />
        {title}
      </SectionLabel>
      <dl className="space-y-2">
        {rows.map((r) => (
          <div key={r.k} className="flex justify-between gap-3 text-label">
            <dt className="text-muted-foreground">{r.k}</dt>
            <dd className="text-right text-foreground">{r.v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
