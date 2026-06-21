"use client";

import { Handle, Position } from "@xyflow/react";
import {
  Building2,
  GraduationCap,
  Layers,
  ListChecks,
  ScrollText,
  Target,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NodeKind } from "@/types/graph";

const KIND_META: Record<
  NodeKind,
  { tone: string; icon: React.ComponentType<{ className?: string }> }
> = {
  person: { tone: "border-l-[var(--chart-2)]", icon: User },
  student: { tone: "border-l-[var(--chart-1)]", icon: GraduationCap },
  section: { tone: "border-l-[var(--chart-3)]", icon: Users },
  org_unit: { tone: "border-l-[var(--chart-4)]", icon: Building2 },
  iep_version: { tone: "border-l-[var(--chart-5)]", icon: ScrollText },
  goal: { tone: "border-l-[var(--chart-3)]", icon: Target },
  support: { tone: "border-l-[var(--chart-2)]", icon: Layers },
  service_plan: { tone: "border-l-[var(--chart-4)]", icon: ListChecks },
  student_group: { tone: "border-l-[var(--chart-5)]", icon: Users },
  task: { tone: "border-l-[var(--chart-3)]", icon: ListChecks },
  evidence: { tone: "border-l-[var(--chart-2)]", icon: ScrollText },
  communication_thread: { tone: "border-l-[var(--chart-1)]", icon: User },
  consent_record: { tone: "border-l-[var(--chart-2)]", icon: ScrollText },
  meeting: { tone: "border-l-[var(--chart-3)]", icon: Users },
};

export interface EntityNodeData extends Record<string, unknown> {
  kind: NodeKind;
  label: string;
  attributes?: Record<string, unknown>;
  isFocal?: boolean;
}

export function EntityNode({ data }: { data: EntityNodeData }) {
  const meta = KIND_META[data.kind];
  const Icon = meta.icon;
  return (
    <div
      className={cn(
        "w-[220px] rounded-md border bg-card text-card-foreground shadow-sm",
        "border-l-4 transition-colors",
        meta.tone,
        data.isFocal && "ring-2 ring-ring",
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-muted-foreground" />
      <div className="flex items-start gap-2 px-3 py-2">
        <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
            {data.kind.replace(/_/g, " ")}
          </p>
          <p className="truncate text-sm font-medium leading-tight">
            {data.label}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-muted-foreground"
      />
    </div>
  );
}
