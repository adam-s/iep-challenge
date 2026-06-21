import * as React from "react";
import { cn } from "../lib/cn";
import type { ThreadAudience } from "./types";

// AudiencePill — the six-value rights-graph-derived audience indicator
// that appears on every feed row and reading-pane header.
//
// Lifted from prototypes/iep-messaging/src/components/feed/AudiencePill.tsx
// and relabelled per docs/messaging-spec.md §4.7 — the prototype's five
// privacy-tier values (policy_public / district_internal / ...) are
// replaced by the six audience labels resolved against the rights graph.
// Colors are pinned to the design-system status tokens so the audience
// signal stays harmonized with every other status surface on the page.

type PillConfig = {
  label: string;
  classes: string;
  title: string;
};

const PILL_CONFIG: Record<ThreadAudience, PillConfig> = {
  family_plus_team: {
    label: "Family + team",
    classes: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    title: "Family + team — visible to the family and the plan team.",
  },
  plan_team: {
    label: "Plan team",
    classes: "border-status-info-border bg-status-info-surface text-status-info-fg",
    title: "Plan team — district-internal, plan-scoped.",
  },
  eval_team: {
    label: "Eval team",
    classes: "border-status-info-border bg-status-info-surface text-status-info-fg",
    title: "Eval team — visible to the evaluation team.",
  },
  discipline_review: {
    label: "Discipline review",
    classes:
      "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    title: "Discipline review — visible to the discipline-review team.",
  },
  district: {
    label: "District",
    classes: "border-border-default bg-bg-surface-muted text-fg-default",
    title: "District — district-wide announcement.",
  },
  formal_record: {
    label: "Formal record",
    classes: "border-border-default bg-bg-surface-sunk text-fg-default",
    title: "Formal record — locked for the FERPA education record.",
  },
};

export interface AudiencePillProps {
  audience: ThreadAudience;
  className?: string;
}

export function AudiencePill({ audience, className }: AudiencePillProps) {
  const cfg = PILL_CONFIG[audience];
  return (
    <span
      data-audience={audience}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-micro font-medium uppercase tracking-wide",
        cfg.classes,
        className,
      )}
      title={cfg.title}
    >
      {cfg.label}
    </span>
  );
}
