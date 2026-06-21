import * as React from "react";
import { cn } from "../../lib/cn";

// PrCreationShell — GitHub PR-creation pattern. Two-column layout: form
// on the left, sticky rail on the right with checks panel + required-
// reviewer card. Optional sticky bottom status box names the next
// action. Lifted from
// prototypes/iep-case-management/src/components/primitives.
//
// Use for "draft a structured artifact with required reviewers" flows
// (PWN draft, IEP amendment proposal, surrogate appointment write).

export interface PrCreationShellProps {
  /** Page title — entity language ("Draft a Prior Written Notice for Maya"). */
  title: React.ReactNode;
  /** Subtitle below the title (1 short line). */
  subtitle?: React.ReactNode;
  /** Form fields. The wide left column. */
  children: React.ReactNode;
  /**
   * The right rail. Should contain the checks panel, required-reviewer
   * card, and any flags (language routing, consent gates).
   */
  sidebar: React.ReactNode;
  /** Sticky bottom status box: "Awaiting your draft", "All checks passing", etc. */
  statusBox?: React.ReactNode;
  className?: string;
}

export function PrCreationShell({
  title,
  subtitle,
  children,
  sidebar,
  statusBox,
  className,
}: PrCreationShellProps) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[80rem] px-6 py-6", className)}
    >
      <header className="mb-6 space-y-1">
        <h1 className="text-title font-heading text-fg-default">{title}</h1>
        {subtitle ? (
          <p className="text-body text-fg-muted">{subtitle}</p>
        ) : null}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">{children}</div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {sidebar}
        </aside>
      </div>
      {statusBox ? (
        <div className="sticky bottom-0 mt-8 rounded-t-lg border border-border-hairline bg-bg-surface/95 px-4 py-3 backdrop-blur">
          {statusBox}
        </div>
      ) : null}
    </div>
  );
}

export interface ReviewerCardProps {
  name?: React.ReactNode;
  roleLabel: React.ReactNode;
  status: "awaiting" | "approved" | "changes_requested";
}

const REVIEWER_STATUS: Record<
  ReviewerCardProps["status"],
  { label: string; tone: string }
> = {
  awaiting: { label: "Awaiting submission", tone: "text-fg-muted" },
  approved: { label: "Approved", tone: "text-status-ok-fg" },
  changes_requested: {
    label: "Changes requested",
    tone: "text-status-warning-fg",
  },
};

export function ReviewerCard({ name, roleLabel, status }: ReviewerCardProps) {
  return (
    <section
      aria-label="Required reviewer"
      className="rounded-md border border-border-hairline bg-bg-surface px-3 py-3"
    >
      <p className="text-label uppercase tracking-wide text-fg-subtle">
        Required reviewer
      </p>
      <p className="mt-1 text-body font-medium text-fg-default">
        {name ?? "—"}
      </p>
      <p className="text-label text-fg-muted">{roleLabel}</p>
      <p
        className={cn(
          "mt-2 text-label font-medium",
          REVIEWER_STATUS[status].tone,
        )}
      >
        {REVIEWER_STATUS[status].label}
      </p>
    </section>
  );
}
