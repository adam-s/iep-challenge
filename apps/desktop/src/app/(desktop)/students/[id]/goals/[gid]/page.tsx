import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown, Play, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { StatusChip } from "@/components/ui/status-chip";
import {
  addPhaseAction,
  deleteGoalAction,
  deletePhaseAction,
} from "@/lib/actions";
import {
  getGoal,
  getStudent,
  getTemplate,
  listPhases,
  listResults,
  type CriterionType,
} from "@/lib/db/queries";
import { scoreResult } from "@/lib/score";
import { TEXAS_SUPPORTED_KINDS } from "@/app/api/texas/[goalId]/route";
import { GoalDetailClient } from "./goal-detail-client";

export const dynamic = "force-dynamic";

export default async function GoalDetailPage({
  params,
}: {
  params: Promise<{ id: string; gid: string }>;
}) {
  const { id, gid } = await params;
  const student = getStudent(id);
  const goal = getGoal(gid);
  if (!student || !goal || goal.studentId !== id) notFound();
  const template = getTemplate(goal.templateId);
  if (!template) notFound();
  const phases = listPhases(gid);
  const results = listResults({ goalId: gid });
  const criterionType = goal.criterionType as CriterionType;

  const points = results
    .map((r) => {
      const score = scoreResult(r.values, template.items, criterionType);
      return score === null
        ? null
        : {
            capturedAt: r.capturedAt,
            score,
            id: r.id,
            values: r.values,
            capturedBy: r.capturedBy,
          };
    })
    .filter(
      (
        p,
      ): p is {
        capturedAt: number;
        score: number;
        id: string;
        values: Record<string, unknown>;
        capturedBy: string | null;
      } => p !== null,
    )
    .sort((a, b) => a.capturedAt - b.capturedAt);

  const nickname = goal.nickname?.trim() || goal.name.slice(0, 60);
  const baselineMs = goal.baselineMean;
  const isReduction = baselineMs !== null && baselineMs > goal.criterionTarget;
  const templateItemKind = template.items[0]?.kind ?? "";

  // For widget-specific deep views (trial-grid / interval-heatmap):
  // extract per-session raw data from values, key by template instance id.
  const itemInstanceId = template.items[0]?.instanceId;
  type TrialSession = {
    capturedAt: number;
    trials: Array<{ response: "+" | "-" | "NR"; promptLevel?: string }>;
  };
  type IntervalSession = { capturedAt: number; cells: boolean[] };
  const trialSessions: TrialSession[] = [];
  const intervalSessions: IntervalSession[] = [];
  if (itemInstanceId) {
    for (const r of results) {
      const v = r.values[itemInstanceId] as Record<string, unknown> | undefined;
      if (!v) continue;
      if (templateItemKind === "trial-by-trial" && Array.isArray(v.trials)) {
        trialSessions.push({
          capturedAt: r.capturedAt,
          trials: v.trials as Array<{
            response: "+" | "-" | "NR";
            promptLevel?: string;
          }>,
        });
      }
      if (templateItemKind === "interval" && Array.isArray(v.cells)) {
        intervalSessions.push({
          capturedAt: r.capturedAt,
          cells: v.cells as boolean[],
        });
      }
    }
  }

  const captures = points.map((p) => ({
    id: p.id,
    capturedAt: p.capturedAt,
    score: p.score,
    capturedBy: p.capturedBy,
  }));

  const notes = results
    .map((r) => {
      const v = (r.values[itemInstanceId ?? ""] ?? null) as
        | { notes?: string }
        | null;
      const text = v && typeof v.notes === "string" ? v.notes : null;
      return text ? { capturedAt: r.capturedAt, text, by: r.capturedBy } : null;
    })
    .filter(
      (
        n,
      ): n is { capturedAt: number; text: string; by: string | null } =>
        n !== null,
    )
    .sort((a, b) => b.capturedAt - a.capturedAt);

  return (
    <div>
      <PageHeader
        eyebrow={
          <Link
            href={`/students/${id}`}
            className="inline-flex items-center gap-1 normal-case tracking-normal"
            style={{ color: "var(--color-muted)" }}
          >
            <ArrowLeft size={11} /> {student.firstName} {student.lastName}
          </Link>
        }
        title={nickname}
        description={
          <span style={{ display: "block" }}>
            <span style={{ display: "block", color: "var(--color-muted)" }}>
              {goal.name}
            </span>
            <span
              className="tabular-nums"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                marginTop: 6,
                fontSize: 12,
                color: "var(--color-muted)",
              }}
            >
              {template.name}
              <Dot />
              target {formatCriterion(criterionType, goal.criterionTarget)}
              <Dot />
              IEP {goal.iepStartDate} → {goal.iepEndDate}
              <Dot />
              <StatusChip status={goal.status} />
            </span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <ConfirmButton
              action={deleteGoalAction.bind(null, id, gid)}
              confirmLabel="Delete goal + captures?"
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{
                borderColor: "var(--color-hairline)",
                color: "var(--color-warn)",
              }}
            >
              <Trash2 size={13} strokeWidth={1.75} />
              Delete goal
            </ConfirmButton>
            {template && TEXAS_SUPPORTED_KINDS.has(template.items[0]?.kind ?? "") ? (
              <a
                href={`/api/texas/${gid}`}
                download
                className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
                style={{
                  borderColor: "var(--color-hairline)",
                  color: "var(--color-ink)",
                }}
                title="Download the captures filled into the official TEA data-collection PDF"
              >
                <FileDown size={13} strokeWidth={1.75} />
                Texas form
              </a>
            ) : null}
            <Link
              href={`/run/${gid}`}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--color-data)" }}
            >
              <Play size={13} strokeWidth={2} />
              Run
            </Link>
          </div>
        }
      />

      <GoalDetailClient
        studentId={id}
        goal={{
          id: goal.id,
          nickname,
          name: goal.name,
          criterionType,
          criterionTarget: goal.criterionTarget,
          baselineMean: goal.baselineMean,
          chartFloor: goal.chartFloor,
          chartCeiling: goal.chartCeiling,
          iepStartDate: goal.iepStartDate,
          iepEndDate: goal.iepEndDate,
          isReduction,
        }}
        points={points.map((p) => ({
          id: p.id,
          capturedAt: p.capturedAt,
          score: p.score,
        }))}
        phases={phases.map((p) => ({
          id: p.id,
          name: p.name,
          startedOn: p.startedOn,
          startedAt: Date.parse(p.startedOn + "T00:00:00"),
        }))}
        templateItemKind={templateItemKind}
        trialSessions={trialSessions}
        intervalSessions={intervalSessions}
        captures={captures}
        notes={notes}
        addPhaseAction={addPhaseAction.bind(null, id, gid)}
        deletePhaseFor={deletePhaseAction.bind(null, id, gid)}
      />
    </div>
  );
}

function Dot() {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: 3,
        height: 3,
        borderRadius: 999,
        background: "var(--color-hairline)",
      }}
    />
  );
}

function formatCriterion(type: string, target: number): string {
  switch (type) {
    case "percent":
      return `${Math.round(target * 100)}%`;
    case "count":
      return String(target);
    case "minutes":
      return `${target} min`;
    case "rate":
      return `${target}/min`;
    case "steps_independent":
      return `${target} steps I`;
    default:
      return String(target);
  }
}
