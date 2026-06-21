import { AlertCircleIcon, GlobeIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// StudentHeaderBar — persistent inpatient-EHR-style identity strip.
// Sticks across every sub-route under `/students/[id]/*` (or
// `/ieps/[id]/*`) so the student is never "lost" while the body
// changes. Compact: one row of identity, one row of plan status +
// alerts, one optional row of tabs.
//
// First cut intentionally keeps the alerts + planStatus props optional —
// callers that don't have eligibility / active-version data on hand
// render a slimmer bar without them. Lifted from
// prototypes/iep-case-management/src/components/primitives.

export interface StudentHeaderBarProps {
  /** Preferred or legal name. */
  name: string;
  /** Persistent identifier line at the far right (local id, etc.). */
  subtitle?: React.ReactNode;
  gradeLevel?: string | null;
  schoolName?: string | null;
  /** ISO 639-1 (e.g. "en", "es"). Non-English values render the locale chip. */
  primaryLanguage?: string;
  /** Plan status pill text (e.g. "Active · v2 · effective Apr 2025"). */
  planStatus?: React.ReactNode;
  /** Short plain-language alerts: "Annual review overdue", "504 only". */
  alerts?: Array<{ kind: "overdue" | "warning" | "info"; label: string }>;
  /**
   * Sub-route tabs. Server-renderable; pass a pre-composed React node
   * (e.g. `<HeaderTabs tabs={...} pathname={pathname} />` from a
   * `usePathname`-aware client wrapper) so this component stays
   * framework-agnostic.
   */
  tabsNode?: React.ReactNode;
  className?: string;
}

const LANG_LABEL: Record<string, string> = {
  en: "English",
  es: "Spanish",
  vi: "Vietnamese",
  zh: "Chinese",
  ar: "Arabic",
};

const ALERT_FG: Record<"overdue" | "warning" | "info", string> = {
  overdue: "text-status-overdue-fg",
  warning: "text-status-warning-fg",
  info: "text-status-info-fg",
};
const ALERT_BG: Record<"overdue" | "warning" | "info", string> = {
  overdue: "bg-status-overdue-surface border-status-overdue-border",
  warning: "bg-status-warning-surface border-status-warning-border",
  info: "bg-status-info-surface border-status-info-border",
};

export function StudentHeaderBar({
  name,
  subtitle,
  gradeLevel,
  schoolName,
  primaryLanguage,
  planStatus,
  alerts = [],
  tabsNode,
  className,
}: StudentHeaderBarProps) {
  const langLabel = primaryLanguage
    ? (LANG_LABEL[primaryLanguage] ?? primaryLanguage.toUpperCase())
    : null;

  return (
    <header
      className={cn(
        "sticky top-0 z-10 border-b border-border-hairline bg-bg-surface/95 backdrop-blur",
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-2 px-6 pt-5 pb-3">
        <div className="flex items-end gap-4">
          <h1 className="text-title font-heading text-fg-default">{name}</h1>
          <div className="hidden items-baseline gap-3 text-label text-fg-muted md:flex">
            {gradeLevel ? <span>Grade {gradeLevel}</span> : null}
            {schoolName ? <span>· {schoolName}</span> : null}
            {langLabel && primaryLanguage !== "en" ? (
              <span className="inline-flex items-center gap-1">
                <GlobeIcon className="size-3.5" aria-hidden /> {langLabel}
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <span className="ml-auto text-label text-fg-subtle">
              {subtitle}
            </span>
          ) : null}
        </div>
        {(planStatus || alerts.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-label">
            {planStatus ? (
              <span className="rounded-md border border-border-hairline bg-bg-surface-muted px-2 py-0.5 text-fg-muted">
                {planStatus}
              </span>
            ) : null}
            {alerts.map((a, i) => (
              <span
                key={`${a.label}-${i}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium",
                  ALERT_BG[a.kind],
                  ALERT_FG[a.kind],
                )}
              >
                <AlertCircleIcon className="size-3.5" aria-hidden /> {a.label}
              </span>
            ))}
          </div>
        )}
        {tabsNode ? tabsNode : null}
      </div>
    </header>
  );
}
