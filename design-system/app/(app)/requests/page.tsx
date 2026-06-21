import {
  CircleCheck,
  CircleDot,
  GitPullRequest,
  GraduationCap,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { SectionHeader } from "@/components/ui/section";
import { StateRibbon } from "@/components/ui/state-ribbon";
import { Timestamp } from "@/components/ui/timestamp";
import {
  REQUESTS,
  REQUEST_FLOW,
  isResolved,
  type IepRequest,
} from "@/lib/sample/changes";

// Requests — the statutory processes, as GitHub's "Issues" list. A request is a
// process that may open a Change: consent (§300.300), evaluation, eligibility
// (§300.306), amendment (§300.324), manifestation (§300.530(e)), meeting
// (§300.322). Each card carries the § floor, whether it spawns a Change, and its
// stage progress rendered through the registry's StateRibbon (the same stepper the
// eligibility/manifestation lifecycles use) — so the request reads as a real
// state machine, not a one-off tracker. Server Component.
export default function RequestsPage() {
  const open = REQUESTS.filter((r) => !isResolved(r));
  const resolved = REQUESTS.filter((r) => isResolved(r));

  return (
    <Page>
      <PageHeader
        eyebrow="Caseload"
        title="Requests"
        description="A request is a statutory process — an issue that may open a Change. Its stage tracker mirrors the backend state machine."
        actions={
          <Button>
            <CircleDot /> New request
          </Button>
        }
      />
      <PageBody>
        <Group title="Open" items={open} />
        <Group title="Resolved" items={resolved} />
      </PageBody>
    </Page>
  );
}

function Group({ title, items }: { title: string; items: IepRequest[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-3">
      <SectionHeader title={title} count={items.length} />
      {items.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
    </section>
  );
}

function RequestCard({ request: r }: { request: IepRequest }) {
  const flow = REQUEST_FLOW[r.kind];
  const resolved = isResolved(r);
  const steps = flow.stages.map((label, i) => ({
    state: String(i),
    label,
    ...(i === flow.stages.length - 1 ? { kind: "terminal-success" as const } : {}),
  }));

  return (
    <Card className="gap-4 p-4">
      <div className="flex items-start gap-3">
        {resolved ? (
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-ok-fg" strokeWidth={1.75} aria-label="Resolved" />
        ) : (
          <CircleDot className="mt-0.5 size-4 shrink-0 text-status-warning-fg" strokeWidth={1.75} aria-label="Open" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Heading variant="card" as="h3">{r.title}</Heading>
            <Badge variant="outline" tone={flow.tone}>
              {r.kind} · {flow.cite}
            </Badge>
            {r.spawnsChange ? (
              <Badge variant="secondary" className="font-normal">
                <GitPullRequest /> opens a change
              </Badge>
            ) : null}
          </div>
          <div className="mt-1 text-label text-muted-foreground">
            <Num variant="meta">#{r.id}</Num> · opened{" "}
            <Timestamp variant="inline">{r.ago}</Timestamp> by{" "}
            <PersonName tone="secondary">{r.openedBy}</PersonName>
            <span className="inline-flex items-center gap-1">
              {" · "}
              <GraduationCap className="size-3.5" strokeWidth={1.75} /> {r.student}
            </span>
          </div>
          <p className="mt-1 text-label leading-relaxed text-muted-foreground">{r.note}</p>
        </div>
        <InitialsAvatar initials={r.openedByInitials} size="sm" muted className="mt-0.5" />
      </div>
      <StateRibbon
        steps={steps}
        current={String(r.stage)}
        className="border-t border-border pt-4"
      />
    </Card>
  );
}
