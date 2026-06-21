import { cn } from "@/lib/utils";

export interface PrCreationShellProps {
  /** Page title — entity language ("Draft a Prior Written Notice for Maya"). */
  title: string;
  /** Subtitle below the title (1 short line). */
  subtitle?: string;
  /** Form fields go here. The wide left column. */
  children: React.ReactNode;
  /**
   * The right-rail rail. Should contain the checks panel, required-reviewer
   * card, and any flags (language routing, consent gates).
   */
  sidebar: React.ReactNode;
  /** Sticky bottom status box: "Awaiting your draft", "All checks passing", etc. */
  statusBox?: React.ReactNode;
  className?: string;
}

/**
 * PR-creation shell — GitHub PR-creation pattern. The one place we lean
 * fully on GitHub instead of healthcare. Two-column layout: form on the
 * left, sticky rail on the right with the checks panel + required
 * reviewer card. Sticky bottom status box names the next action.
 *
 * Used for /pwn/new today; available for any "draft a structured artifact
 * with required reviewers" flow later.
 */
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
      className={cn(
        "mx-auto w-full max-w-[80rem] px-6 py-6",
        className,
      )}
    >
      <header className="mb-6 space-y-1">
        <h1 className="text-hero font-heading text-fg-default">{title}</h1>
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

/* Convenience sub-components: ChecksPanel, ReviewerCard. */

export interface ChecksPanelProps {
  /** Total number of checks. */
  total: number;
  /** Number passing. */
  passing: number;
  /**
   * Optional individual check rows. When provided, listed below the headline
   * with a green check / red dot per item.
   */
  items?: Array<{ label: string; ok: boolean }>;
}

export function ChecksPanel({ total, passing, items }: ChecksPanelProps) {
  const allPass = passing >= total;
  return (
    <section
      aria-label="Checks"
      className="rounded-md border border-border-hairline bg-bg-surface"
    >
      <div className="flex items-baseline justify-between border-b border-border-hairline px-3 py-2">
        <span className="text-label uppercase tracking-wide text-fg-subtle">
          Checks
        </span>
        <span
          className={cn(
            "font-numeric text-label font-medium",
            allPass ? "text-status-ok-fg" : "text-fg-muted",
          )}
        >
          {passing} / {total} {allPass ? "· passing" : ""}
        </span>
      </div>
      {items && items.length > 0 ? (
        <ul className="divide-y divide-border-hairline">
          {items.map((it, i) => (
            <li
              key={`${it.label}-${i}`}
              className="flex items-start gap-2 px-3 py-2"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1 inline-block size-2 shrink-0 rounded-full",
                  it.ok ? "bg-status-ok" : "bg-status-overdue",
                )}
              />
              <span className="text-label text-fg-default">{it.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export interface ReviewerCardProps {
  /** Reviewer's display name. If omitted, shows the role only. */
  name?: string;
  /** Required reviewer role label, e.g. "Administrator signature required". */
  roleLabel: string;
  /** Status: "awaiting", "approved", "changes_requested". */
  status: "awaiting" | "approved" | "changes_requested";
}

export function ReviewerCard({ name, roleLabel, status }: ReviewerCardProps) {
  const STATUS: Record<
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
      <p className={cn("mt-2 text-label font-medium", STATUS[status].tone)}>
        {STATUS[status].label}
      </p>
    </section>
  );
}
