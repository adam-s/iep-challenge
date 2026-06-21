import { GlobeIcon, AlertCircleIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { HeaderTabs } from "./HeaderTabs";

export interface StudentHeaderBarProps {
  /** Preferred or legal name. */
  name: string;
  /** Persistent identifier line below the name (e.g. local id or eligibility). */
  subtitle?: string;
  gradeLevel?: string | null;
  schoolName?: string | null;
  /** ISO 639-1 (e.g. "en", "es", "vi"). Spanish triggers Texas language routing. */
  primaryLanguage?: string;
  /** Currently effective IEP version, if any. */
  iepVersionId?: string | null;
  /** Plan status pill text (e.g. "Active · v2 · effective Apr 2025"). */
  planStatus?: string;
  /** Short plain-language alerts: "Annual review overdue", "Section 504 only". */
  alerts?: Array<{ kind: "overdue" | "warning" | "info"; label: string }>;
  /** Sub-route tabs. Active state derives from the live pathname. */
  tabs?: Array<{ href: string; label: string }>;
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

/**
 * Persistent student header bar — inpatient EHR pattern. Sticks across every
 * sub-route under `/students/[id]/*` and `/ieps/[id]/*` so the student is
 * never "lost" while the body changes. Compact: one row of identity, one
 * row of plan status + alerts, one optional row of tabs.
 */
export function StudentHeaderBar({
  name,
  subtitle,
  gradeLevel,
  schoolName,
  primaryLanguage,
  planStatus,
  alerts = [],
  tabs,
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
            <span className="ml-auto text-label text-fg-subtle">{subtitle}</span>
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
        {tabs && tabs.length > 0 ? <HeaderTabs tabs={tabs} /> : null}
      </div>
    </header>
  );
}
