import {
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Plus,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/datetime";
import { Heading } from "@/components/ui/heading";
import {
  assignees,
  columns,
  tasks,
  type Task,
  type TaskColumn,
  type TaskPriority,
} from "@/lib/sample/tasks";

// Column accent dot — one token per stage, no raw color.
const columnDot: Record<TaskColumn, string> = {
  Backlog: "bg-muted-foreground",
  "In progress": "bg-primary",
  "In review": "bg-status-warning",
  Done: "bg-status-ok",
};

// Priority dot — red overdue / amber warning / muted, mapped from the prototype.
const priorityDot: Record<TaskPriority, string> = {
  High: "bg-status-overdue",
  Medium: "bg-status-warning",
  Low: "bg-muted-foreground",
};

export default function KanbanPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Workspace · Tasks"
        title="Case-management board"
        description="The week's work, by stage. Drag is mocked — this is a motif demo, not a working board."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm">
              Mine
            </Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              High priority
            </Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              This week
            </Button>
            <Button size="sm">
              <Plus strokeWidth={2} />
              New task
            </Button>
          </div>
        }
      />
      <PageBody>
        {/* px-0.5: the Card hairline is a 1px ring (box-shadow), which an
            overflow-x container clips on the first/last column's outer edge.
            The small inline padding gives the ring room so the left border shows. */}
        <div className="flex gap-4 overflow-x-auto px-0.5 pb-2">
          {columns.map((col) => {
            const items = tasks.filter((t) => t.column === col);
            return (
              <section key={col} className="flex w-80 shrink-0 flex-col">
                <header className="flex items-center justify-between gap-2 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className={cn("size-2 rounded-full", columnDot[col])}
                    />
                    <span className="text-body font-medium text-foreground">
                      {col}
                    </span>
                    <Num className="rounded bg-muted px-1.5 text-micro text-muted-foreground">
                      {items.length}
                    </Num>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      aria-label={`Add task to ${col}`}
                    >
                      <Plus strokeWidth={1.75} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      aria-label={`More options for ${col}`}
                    >
                      <MoreHorizontal strokeWidth={1.75} />
                    </Button>
                  </div>
                </header>
                <ul className="flex flex-col gap-2">
                  {items.map((task) => (
                    <li key={task.id}>
                      <TaskCard task={task} />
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
  const assignee = assignees[task.assigneeId];
  return (
    <Card
      size="sm"
      className="gap-0 p-3 transition-shadow hover:ring-foreground/20"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {task.tags.map((t) => (
          <Badge
            key={t}
            variant="secondary"
            className="rounded px-1.5 text-micro font-medium text-muted-foreground"
          >
            {t}
          </Badge>
        ))}
      </div>
      <Heading variant="card" className="mt-2 leading-snug">
        {task.title}
      </Heading>
      <p className="mt-1 line-clamp-2 text-label leading-relaxed text-muted-foreground">
        {task.description}
      </p>
      <footer className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
        <div className="flex items-center gap-2">
          <span
            className="flex size-6 items-center justify-center rounded-full bg-primary text-micro font-medium text-primary-foreground"
            title={assignee?.name}
          >
            {assignee?.initials}
          </span>
          {task.due ? (
            <DeadlinePill variant="inline" due={formatDate(task.due)} />
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-micro text-muted-foreground">
          {task.comments > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <MessageSquare className="size-3" strokeWidth={1.75} />
              {task.comments}
            </span>
          ) : null}
          {task.attachments > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <Paperclip className="size-3" strokeWidth={1.75} />
              {task.attachments}
            </span>
          ) : null}
          <span
            aria-hidden
            className={cn("ml-1 size-1.5 rounded-full", priorityDot[task.priority])}
            title={`${task.priority} priority`}
          />
        </div>
      </footer>
    </Card>
  );
}
