import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type DisclosureAudience = "family" | "staff" | "admin";

export interface DisclosureCardProps {
  /** Plain-language headline. Always visible. */
  headline: string;
  /** Optional summary paragraph below the headline; always visible. */
  summary?: React.ReactNode;
  /**
   * Layer 2 — context. Hidden behind a disclosure expander. Use for "what
   * does this mean / why does this matter / how is it used."
   */
  context?: React.ReactNode;
  /**
   * Layer 3 — verbatim citation. Reachable through the small § button.
   * Renders inline below the context once opened. For administrators who
   * want the exact regulation text.
   */
  citation?: { ref: string; text: string };
  /**
   * Audience tone: family voice is gentle and reassuring, staff voice is
   * direct, admin voice surfaces the citation eagerly.
   */
  audience?: DisclosureAudience;
  /** When true, the context disclosure starts open. */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * Disclosure card — three-layer progressive-disclosure pattern. Used on
 * family surfaces (notice / consent / IEP family-voice rendering) and on
 * audit views (compliance section drill-downs). Layer 1 + 2 + 3 are always
 * representable; Layer 2 collapses by default; Layer 3 is reachable but
 * never the dominant affordance.
 */
export function DisclosureCard({
  headline,
  summary,
  context,
  citation,
  audience = "staff",
  defaultOpen = false,
  className,
}: DisclosureCardProps) {
  return (
    <article
      className={cn(
        "rounded-lg border border-border-hairline bg-bg-surface",
        audience === "family" ? "p-5" : "p-4",
        className,
      )}
    >
      <h3
        className={cn(
          "text-fg-default",
          audience === "family"
            ? "text-title font-heading"
            : "text-body font-medium",
        )}
      >
        {headline}
      </h3>
      {summary ? (
        <div
          className={cn(
            "mt-2 text-body text-fg-default",
            audience === "family" ? "leading-relaxed" : "",
          )}
        >
          {summary}
        </div>
      ) : null}
      {context ? (
        <details
          className="group mt-3 border-t border-border-hairline pt-3"
          open={defaultOpen}
        >
          <summary
            className="flex cursor-pointer list-none items-center gap-1 text-label font-medium text-status-info-fg hover:underline [&::-webkit-details-marker]:hidden"
          >
            <ChevronRightIcon
              className="size-3.5 transition-transform group-open:rotate-90"
              aria-hidden
            />
            {audience === "family" ? "More about this" : "Show context"}
          </summary>
          <div className="mt-2 space-y-2 text-body text-fg-default">
            {context}
          </div>
        </details>
      ) : null}
      {citation ? (
        <details className="mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-label text-fg-subtle hover:underline [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden
              className="rounded border border-border-hairline px-1 font-numeric text-micro"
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
