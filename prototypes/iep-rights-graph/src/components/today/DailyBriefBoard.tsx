"use client";

import Link from "next/link";
import { useState } from "react";
import { Clock, ChevronDown, ChevronRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { SupportStateChip } from "@/components/today/SupportStateChip";
import { MeasurementQuickCard } from "@/components/today/MeasurementQuickCard";
import type {
  LessonCard as LessonCardType,
  StudentInLesson,
  TodayBrief,
} from "@/db/queries/today";

const DEMAND_LABEL: Record<string, string> = {
  text_heavy: "Text-heavy",
  multi_step: "Multi-step",
  novel_content: "Novel content",
  fast_paced: "Fast-paced",
  group_work: "Group work",
  fine_motor: "Fine motor",
  sustained_attention: "Sustained attention",
  abstract_reasoning: "Abstract reasoning",
  oral_response: "Oral response",
  written_response: "Written response",
};

export function DailyBriefBoard({ brief }: { brief: TodayBrief }) {
  return (
    <div className="space-y-4">
      {brief.lessons.map((lesson) => (
        <LessonRow key={lesson.lessonId} lesson={lesson} />
      ))}
    </div>
  );
}

function LessonRow({ lesson }: { lesson: LessonCardType }) {
  const [expanded, setExpanded] = useState(true);
  const time = new Date(lesson.scheduledAt).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardDescription className="font-mono text-[10px] uppercase tracking-wide">
              {lesson.sectionCourseCode} · {lesson.sectionTitle}
            </CardDescription>
            <CardTitle className="text-base font-semibold">
              {lesson.title}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" />
              <span>{time}</span>
              {lesson.durationMinutes && (
                <span>· {lesson.durationMinutes} min</span>
              )}
            </div>
          </div>
          <button
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse lesson" : "Expand lesson"}
            className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs hover:bg-accent"
          >
            {expanded ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
            {lesson.students.length} student{lesson.students.length === 1 ? "" : "s"}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {lesson.demands.length === 0 ? (
            <span className="text-xs text-muted-foreground">No demand tags</span>
          ) : (
            lesson.demands.map((d) => (
              <Badge key={d} variant="outline" className="text-[10px] font-medium">
                {DEMAND_LABEL[d] ?? d}
              </Badge>
            ))
          )}
        </div>
      </CardHeader>
      {expanded && lesson.students.length > 0 && (
        <CardContent className="space-y-4">
          <Separator />
          {lesson.students.map((s) => (
            <StudentRow
              key={s.studentId}
              lesson={lesson}
              student={s}
            />
          ))}
        </CardContent>
      )}
    </Card>
  );
}

function StudentRow({
  lesson,
  student,
}: {
  lesson: LessonCardType;
  student: StudentInLesson;
}) {
  const noSupports = student.groupedMatches.length === 0;
  return (
    <div className="space-y-2 rounded-md border bg-card/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <Link
            href={`/students/${student.studentId}`}
            className="text-sm font-medium underline-offset-2 hover:underline"
          >
            {student.studentName}
          </Link>
          {student.iepVersionId && (
            <Link
              href={`/ieps/${student.iepVersionId}`}
              className="ml-2 text-xs text-muted-foreground underline-offset-2 hover:underline"
            >
              Active IEP →
            </Link>
          )}
        </div>
      </div>

      <div className={cn("space-y-2 text-xs")}>
        {noSupports ? (
          <p className="text-muted-foreground">
            No supports surfaced for the demands tagged on this lesson.
          </p>
        ) : (
          <div className="space-y-2">
            {student.groupedMatches.map((g) => {
              const lastDelivery = student.recentDeliveries.find(
                (d) => d.supportId === g.support.id,
              );
              return (
                <div
                  key={g.support.id}
                  className="rounded-md border bg-background p-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {g.support.supportType?.replace(/_/g, " ")}
                      </p>
                      <p className="text-sm font-medium leading-snug">
                        {g.support.description}
                      </p>
                    </div>
                    <SupportStateChip
                      supportId={g.support.id}
                      studentId={student.studentId}
                      lessonId={lesson.lessonId}
                      currentState={lastDelivery?.state}
                    />
                  </div>
                  <ul className="ml-4 mt-1.5 list-disc space-y-0.5 text-[11px] text-muted-foreground">
                    {g.triggers.map((t, i) => (
                      <li key={i}>
                        <span className="font-mono uppercase">
                          {t.demand}
                        </span>
                        {" · "}
                        {t.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {student.goals.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Goal-progress quick capture
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {student.goals.map((g) => (
              <MeasurementQuickCard
                key={g.goalId}
                goalId={g.goalId}
                goalDomain={g.domain}
                goalStatement={g.statement}
              />
            ))}
          </div>
        </div>
      )}

      {student.servicesForToday.length > 0 && (
        <div className="space-y-1 pt-1">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Services
          </p>
          {student.servicesForToday.map((s) => (
            <div
              key={s.serviceId}
              className="flex items-center justify-between rounded border bg-background px-2 py-1 text-[11px]"
            >
              <span className="font-medium">
                {s.serviceType.replace(/_/g, " ")}
              </span>
              <span className="text-muted-foreground">
                {s.alreadyLoggedToday}
                {s.minutesPlanned != null && ` / ${s.minutesPlanned}`} min today
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
