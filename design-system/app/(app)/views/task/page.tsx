import { CircleCheck, Circle, Flag } from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { RecordHeader } from "@/components/ui/record-header";
import { Row } from "@/components/ui/row";
import { SectionLabel } from "@/components/ui/section";
import { Timeline } from "@/components/ui/timeline";
import { PRIORITY, TASK_STATUS, people, taskDetail } from "@/lib/sample/views";
import { cn } from "@/lib/utils";

// Task detail — a single task as a record: the crown (RecordHeader), then a main
// column (description · subtasks checklist · activity Timeline) beside a property
// Rail. The same record shape as a matter/student, so a task reads in the app's
// one detail language. Server Component.
export default function TaskDetailView() {
  const t = taskDetail;
  const owner = people[t.ownerId];
  const status = TASK_STATUS[t.status];
  const priority = PRIORITY[t.priority];
  const doneCount = t.subtasks.filter((s) => s.done).length;

  return (
    <div className="flex min-h-0 w-full flex-col px-6 lg:px-8">
      <RecordHeader
        avatar={<InitialsAvatar initials={owner.initials} size="lg" muted />}
        backHref="/views/list"
        backLabel="← List"
        title={t.name}
        status={<Badge variant="outline" tone={status.tone}>{status.label}</Badge>}
        meta={
          <span>
            {t.team} · <PersonName tone="secondary">{owner.name}</PersonName>
          </span>
        }
        actions={<DeadlinePill label="Due" due={t.due} tone="warning" />}
      />

      <div className="py-6">
        <Columns preset="main-rail" className="[--rail-w:16rem]">
          <div className="min-w-0 space-y-8">
            <section className="space-y-2">
              <SectionLabel>Description</SectionLabel>
              <p className="max-w-prose text-body leading-relaxed text-foreground">{t.description}</p>
            </section>

            <section className="space-y-3">
              <SectionLabel>
                Subtasks · {doneCount} of {t.subtasks.length}
              </SectionLabel>
              <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
                {t.subtasks.map((s) => {
                  const sOwner = people[s.ownerId];
                  return (
                    <Row key={s.id} interactive={false} className="last:border-b-0">
                      {s.done ? (
                        <CircleCheck className="size-4 shrink-0 text-status-ok-fg" strokeWidth={2} />
                      ) : (
                        <Circle className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                      )}
                      <span className={cn("flex-1 text-body", s.done ? "text-muted-foreground line-through" : "text-foreground")}>
                        {s.name}
                      </span>
                      <InitialsAvatar initials={sOwner.initials} size="xs" muted />
                    </Row>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3">
              <SectionLabel>Activity</SectionLabel>
              <Timeline
                entries={t.activity.map((a) => ({
                  id: a.id,
                  title: (
                    <>
                      <PersonName>{a.actor}</PersonName>{" "}
                      <span className="text-muted-foreground">{a.verb}</span>{" "}
                      <span className="text-foreground">{a.object}</span>
                    </>
                  ),
                  when: a.when,
                  tone: a.tone,
                }))}
              />
            </section>
          </div>

          <Rail>
            <section>
              <SectionLabel className="mb-2">Properties</SectionLabel>
              <dl className="space-y-2 text-label">
                <Prop term="Status">
                  <Badge variant="outline" tone={status.tone}>{status.label}</Badge>
                </Prop>
                <Prop term="Priority">
                  <span className={cn("inline-flex items-center gap-1.5", priority.flag)}>
                    <Flag className="size-3.5" strokeWidth={2} /> {priority.label}
                  </span>
                </Prop>
                <Prop term="Assignee">
                  <span className="inline-flex items-center gap-1.5">
                    <InitialsAvatar initials={owner.initials} size="xs" muted />
                    <PersonName className="text-label">{owner.name}</PersonName>
                  </span>
                </Prop>
                <Prop term="Team">
                  <span className="text-foreground">{t.team}</span>
                </Prop>
                <Prop term="Due">
                  <DeadlinePill variant="inline" due={t.due} />
                </Prop>
              </dl>
            </section>
          </Rail>
        </Columns>
      </div>
    </div>
  );
}

function Prop({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt>
        <SectionLabel as="span">{term}</SectionLabel>
      </dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
