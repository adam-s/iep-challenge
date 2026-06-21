import { ShieldCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface JustificationTrailProps {
  /** The acting persona's display name. */
  actorName: string;
  /**
   * Plain-language predicate ("case manager", "providing speech services", "parent").
   * Maps from the rights-graph predicate via the vocabulary layer.
   */
  predicateLabel: string;
  /** The student / entity in scope. */
  subjectName: string;
  /**
   * Optional concrete edge basis — e.g. "Assigned Aug 14, 2024 by district admin".
   * Shown as the second sentence when present.
   */
  basis?: string;
  /** Optional href to view the full edit-permissions / team page. */
  manageHref?: string;
  className?: string;
}

/**
 * Justification trail — "Why can I see this?" affordance.
 *
 * Renders the rights-graph reason in entity language, never graph language.
 * Lives in the right rail of every protected view. The text is the load-
 * bearing element; styling is quiet so it doesn't compete with the body.
 */
export function JustificationTrail({
  actorName,
  predicateLabel,
  subjectName,
  basis,
  manageHref,
  className,
}: JustificationTrailProps) {
  return (
    <aside
      className={cn(
        "rounded-md border border-border-hairline bg-bg-surface-sunk p-3",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <ShieldCheckIcon
          className="mt-0.5 size-4 shrink-0 text-fg-subtle"
          aria-hidden
        />
        <div className="space-y-1 text-label">
          <p className="text-fg-default">
            <span className="text-fg-muted">You can see this because </span>
            you&apos;re {actorName === "you" ? "" : `${actorName}, `}
            {predicateLabel} for{" "}
            <span className="font-medium text-fg-default">{subjectName}</span>.
          </p>
          {basis ? <p className="text-fg-subtle">{basis}</p> : null}
          {manageHref ? (
            <a
              href={manageHref}
              className="inline-block text-status-info-fg hover:underline"
            >
              Edit permissions →
            </a>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
