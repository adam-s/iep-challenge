import { ChevronRightIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// Three-layer progressive-disclosure card — headline (always
// visible), summary (always visible), context (collapsed
// `<details>`), citation (verbatim regulation text, separate
// `<details>`). Lifted from
// prototypes/iep-case-management/src/components/primitives/DisclosureCard.tsx.
//
// Audience tone:
//   - family — gentle, bigger text on the headline
//   - staff  — direct, dense
//   - admin  — surfaces the citation eagerly
export type DisclosureAudience = "family" | "staff" | "admin";

export interface DisclosureCardProps {
  headline: string;
  summary?: React.ReactNode;
  context?: React.ReactNode;
  citation?: { ref: string; text: string };
  audience?: DisclosureAudience;
  defaultOpen?: boolean;
  className?: string;
}

export function DisclosureCard({
  headline,
  summary,
  context,
  citation,
  audience = "staff",
  defaultOpen = false,
  className,
}: DisclosureCardProps): React.ReactNode {
  return (
    <article
      className={cn(
        "rounded-lg border border-border-hairline bg-bg-surface",
        audience === "family" ? "p-6" : "p-4",
        className,
      )}
    >
      <h3
        className={cn(
          "text-fg-default",
          audience === "family"
            ? "text-title font-heading font-semibold tracking-tight"
            : "text-body font-medium",
        )}
      >
        {headline}
      </h3>
      {summary ? (
        <div className="mt-2 text-body text-fg-default">{summary}</div>
      ) : null}
      {context ? (
        <details className="group mt-3 border-t border-border-hairline pt-3" open={defaultOpen}>
          <summary className="flex cursor-pointer list-none items-center gap-1 text-label font-medium text-status-info-fg hover:underline [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              className="size-3 transition-transform group-open:rotate-90"
              aria-hidden
            />
            {audience === "family" ? "More about this" : "Show context"}
          </summary>
          <div className="mt-2 text-body text-fg-default">{context}</div>
        </details>
      ) : null}
      {citation ? (
        <details className="mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-label text-fg-muted hover:underline [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden
              className="rounded border border-border-hairline px-1 text-micro"
            >
              §
            </span>
            {citation.ref}
          </summary>
          <blockquote className="mt-2 border-l-2 border-border-default pl-3 text-label text-fg-muted">
            {citation.text}
          </blockquote>
        </details>
      ) : null}
    </article>
  );
}
