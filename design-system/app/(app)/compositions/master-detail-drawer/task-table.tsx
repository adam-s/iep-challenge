"use client";

import * as React from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SectionLabel } from "@/components/ui/section";

type Stage = "Intake" | "Drafting" | "Awaiting signature" | "Review";

type Task = {
  id: string;
  title: string;
  student: string;
  assignee: string;
  stage: Stage;
  priority: "High" | "Normal" | "Low";
  due: { label: string; tone: "neutral" | "warning" | "alarm" };
  description: string;
};

const tasks: Task[] = [
  {
    id: "t1",
    title: "Draft annual review goals",
    student: "Alex Rivera",
    assignee: "Aisha Rahman",
    stage: "Drafting",
    priority: "High",
    due: { label: "Due", tone: "warning" },
    description:
      "Reading-fluency and written-expression goals for the May 14 annual review. Pull the latest progress data and propose updated aim lines for team comment before the meeting.",
  },
  {
    id: "t2",
    title: "Collect signed consent for evaluation",
    student: "Noah Carter",
    assignee: "Aisha Rahman",
    stage: "Awaiting signature",
    priority: "High",
    due: { label: "Overdue", tone: "alarm" },
    description:
      "Initial evaluation is on hold until signed consent is on file. The packet was re-sent in the family's preferred channel; follow up by phone if not returned by Friday.",
  },
  {
    id: "t3",
    title: "Schedule speech-language re-evaluation",
    student: "Maya Singh",
    assignee: "Lena Torres",
    stage: "Intake",
    priority: "Normal",
    due: { label: "Jun 02", tone: "neutral" },
    description:
      "Three-year re-evaluation window opens next month. Confirm assessor availability and propose two meeting dates that work for the family.",
  },
  {
    id: "t4",
    title: "Finalize accommodations review",
    student: "Lena Torres",
    assignee: "Marcus Bell",
    stage: "Review",
    priority: "Low",
    due: { label: "Sep 09", tone: "neutral" },
    description:
      "Periodic 504 review. Accommodations are steady; confirm with the general-education teacher and close the cycle once the team signs off.",
  },
];

const STAGE_TONE: Record<Stage, BadgeTone> = {
  Intake: "neutral",
  Drafting: "info",
  "Awaiting signature": "warning",
  Review: "ok",
};

export function TaskTable() {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = tasks.find((t) => t.id === openId) ?? null;

  return (
    <Sheet open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4">
                Task
              </TableHead>
              <TableHead>
                Student
              </TableHead>
              <TableHead>
                Stage
              </TableHead>
              <TableHead className="px-4 text-right">
                Due
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((t) => (
              <TableRow
                key={t.id}
                onClick={() => setOpenId(t.id)}
                aria-expanded={t.id === openId}
                className="cursor-pointer"
              >
                <TableCell className="px-4 py-3">
                  <div className="text-body font-medium text-foreground">
                    {t.title}
                  </div>
                  <div className="text-label text-muted-foreground">
                    {t.priority} priority
                  </div>
                </TableCell>
                <TableCell className="text-body text-muted-foreground">
                  {t.student}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" tone={STAGE_TONE[t.stage]}>
                    {t.stage}
                  </Badge>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  <DeadlinePill
                    label={t.due.label}
                    tone={t.due.tone}
                    className="ml-auto"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <SheetContent className="w-full gap-0 p-0 sm:max-w-md">
        {open ? (
          <>
            <SheetHeader className="gap-2 border-b border-border p-6">
              <SectionLabel>
                Task
              </SectionLabel>
              <SheetTitle className="text-title font-semibold tracking-tight">
                {open.title}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 text-body">
                <InitialsAvatar name={open.student} size="xs" muted />
                {open.student}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <p className="text-body leading-relaxed text-foreground">
                {open.description}
              </p>
              <Separator />
              <dl className="grid grid-cols-2 gap-4">
                <Field label="Assignee" value={open.assignee} />
                <Field label="Stage" value={open.stage} />
                <Field label="Priority" value={open.priority} />
                <div>
                  <SectionLabel as="dt">
                    Due
                  </SectionLabel>
                  <dd className="mt-1">
                    <DeadlinePill label={open.due.label} tone={open.due.tone} />
                  </dd>
                </div>
              </dl>
            </div>

            <SheetFooter className="flex-row gap-2 border-t border-border p-6">
              <Button className="flex-1">Open full task</Button>
              <SheetClose asChild>
                <Button variant="outline">Close</Button>
              </SheetClose>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <SectionLabel as="dt">
        {label}
      </SectionLabel>
      <dd className="mt-1 text-body text-foreground">{value}</dd>
    </div>
  );
}
