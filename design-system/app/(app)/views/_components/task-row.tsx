import Link from "next/link";
import { CircleCheck, Circle, Flag, ListTree, MessageSquare } from "lucide-react";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Num } from "@/components/ui/num";
import { Row } from "@/components/ui/row";
import { PRIORITY, TASK_STATUS, personList, type Task } from "@/lib/sample/views";
import { cn } from "@/lib/utils";

// TaskRow — the shared list-row for the workspace "list" views. Built on the Row
// primitive (so it carries the one list-row treatment), it lays out: a complete /
// open check, the task name, an optional subtask count, an optional status chip
// (when the list isn't already grouped by status), the team, a priority flag, the
// assignee stack, the due date, and a comment count. One row, three list pages.
export function TaskRow({ task, showStatus = false }: { task: Task; showStatus?: boolean }) {
  const done = task.status === "done";
  const p = PRIORITY[task.priority];
  const assignees = personList(task.assigneeIds);
  return (
    <Row asChild className="last:border-b-0">
      <Link href="/views/task">
        {done ? (
          <CircleCheck className="size-4 shrink-0 text-status-ok-fg" strokeWidth={2} />
        ) : (
          <Circle className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        )}
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-body",
            done ? "text-muted-foreground line-through" : "font-medium text-foreground",
          )}
        >
          {task.name}
        </span>
        {task.subtasks ? (
          <span className="hidden items-center gap-1 text-label text-muted-foreground sm:inline-flex">
            <ListTree className="size-3.5" strokeWidth={1.75} />
            <Num variant="meta">{task.subtasks}</Num>
          </span>
        ) : null}
        {showStatus ? (
          <Badge variant="outline" tone={TASK_STATUS[task.status].tone}>
            {TASK_STATUS[task.status].label}
          </Badge>
        ) : null}
        <Badge variant="secondary" className="hidden font-normal sm:inline-flex">
          {task.team}
        </Badge>
        <Flag
          className={cn("size-3.5 shrink-0", p.flag)}
          strokeWidth={2}
          aria-label={`${p.label} priority`}
        />
        {assignees.length ? <AvatarStack people={assignees} max={3} /> : null}
        {task.due ? (
          <DeadlinePill variant="inline" due={task.due} className="hidden md:inline-flex" />
        ) : null}
        {task.comments ? (
          <span className="hidden items-center gap-1 text-label text-muted-foreground md:inline-flex">
            <MessageSquare className="size-3.5" strokeWidth={1.75} />
            <Num variant="meta">{task.comments}</Num>
          </span>
        ) : null}
      </Link>
    </Row>
  );
}
