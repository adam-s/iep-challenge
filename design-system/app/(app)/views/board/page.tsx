import Link from "next/link";
import { Flag, MessageSquare, MoreHorizontal, Plus } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Num } from "@/components/ui/num";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";
import {
  PRIORITY,
  STATUS_ORDER,
  TASK_STATUS,
  personList,
  tasksByStatus,
  type Task,
} from "@/lib/sample/views";

// Board view — a kanban of the same tasks, by stage. Columns scroll horizontally;
// drag is mocked (a motif demo). Mirrors the existing /kanban shape so the two
// boards read as one family. Server Component.
export default function BoardView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Board"
        title="Marketing board"
        description="The same work, by stage. Drag is mocked — this is a layout demo, not a working board."
        actions={
          <SegmentedControl
            aria-label="View"
            activeId="board"
            segments={[
              { id: "list", label: "List", href: "/views/list" },
              { id: "board", label: "Board", href: "/views/board" },
            ]}
          />
        }
      />
      <PageBody>
        <div className="flex gap-4 overflow-x-auto px-0.5 pb-2">
          {STATUS_ORDER.map((status) => {
            const items = tasksByStatus(status);
            const meta = TASK_STATUS[status];
            return (
              <section key={status} className="flex w-80 shrink-0 flex-col">
                <header className="flex items-center justify-between gap-2 pb-3">
                  <div className="flex items-center gap-2">
                    <span aria-hidden className={cn("size-2 rounded-full", meta.dot)} />
                    <span className="text-body font-medium text-foreground">{meta.label}</span>
                    <Num className="rounded bg-muted px-1.5 text-micro text-muted-foreground">
                      {items.length}
                    </Num>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Add to ${meta.label}`}>
                      <Plus strokeWidth={1.75} />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`More for ${meta.label}`}>
                      <MoreHorizontal strokeWidth={1.75} />
                    </Button>
                  </div>
                </header>
                <ul className="flex flex-col gap-2">
                  {items.map((t) => (
                    <li key={t.id}>
                      <TaskCard task={t} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </PageBody>
    </Page>
  );
}

function TaskCard({ task }: { task: Task }) {
  const p = PRIORITY[task.priority];
  const assignees = personList(task.assigneeIds);
  return (
    <Card asChild size="sm" className="gap-0 p-3 transition-shadow hover:ring-1 hover:ring-foreground/20">
      <Link href="/views/task">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="rounded px-1.5 text-micro font-normal text-muted-foreground">
            {task.team}
          </Badge>
          {task.subtasks ? (
            <Badge variant="secondary" className="rounded px-1.5 text-micro font-normal text-muted-foreground">
              {task.subtasks} subtasks
            </Badge>
          ) : null}
        </div>
        <Heading variant="card" className="mt-2 leading-snug">{task.name}</Heading>
        <footer className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
          <div className="flex items-center gap-2">
            {assignees.length ? <AvatarStack people={assignees} max={3} /> : null}
            {task.due ? <DeadlinePill variant="inline" due={task.due} /> : null}
          </div>
          <div className="flex items-center gap-2 text-micro text-muted-foreground">
            {task.comments ? (
              <span className="inline-flex items-center gap-0.5">
                <MessageSquare className="size-3" strokeWidth={1.75} />
                <Num variant="meta">{task.comments}</Num>
              </span>
            ) : null}
            <Flag className={cn("size-3", p.flag)} strokeWidth={2} aria-label={`${p.label} priority`} />
          </div>
        </footer>
      </Link>
    </Card>
  );
}
