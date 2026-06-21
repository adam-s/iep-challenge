import Link from "next/link";
import { Flag, MessageSquare } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Num } from "@/components/ui/num";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PRIORITY, TASK_STATUS, personList, tasks } from "@/lib/sample/views";
import { cn } from "@/lib/utils";

// Table view — the dense, every-column lens of the same tasks. The registry Table
// primitive; cells render through Badge tones, the priority Flag, the AvatarStack,
// and DeadlinePill so nothing is hand-rolled. Server Component.
export default function TableView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Table"
        title="Workflow table"
        description="Every task, every column — the spreadsheet lens of the board."
      />
      <PageBody>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Task</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assignees</TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="px-4 text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((t) => {
                const status = TASK_STATUS[t.status];
                const p = PRIORITY[t.priority];
                return (
                  <TableRow key={t.id}>
                    <TableCell className="px-4">
                      <Link href="/views/task" className="flex items-center gap-2 font-medium text-foreground hover:text-primary">
                        {t.name}
                        {t.comments ? (
                          <span className="inline-flex items-center gap-0.5 text-label font-normal text-muted-foreground">
                            <MessageSquare className="size-3" strokeWidth={1.75} />
                            <Num variant="meta">{t.comments}</Num>
                          </span>
                        ) : null}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.stage ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" tone={status.tone}>{status.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className={cn("inline-flex items-center gap-1.5", p.flag)}>
                        <Flag className="size-3.5" strokeWidth={2} />
                        <span className="text-label">{p.label}</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <AvatarStack people={personList(t.assigneeIds)} max={3} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.team}</TableCell>
                    <TableCell className="px-4 text-right">
                      {t.due ? <DeadlinePill variant="inline" due={t.due} className="justify-end" /> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </PageBody>
    </Page>
  );
}
