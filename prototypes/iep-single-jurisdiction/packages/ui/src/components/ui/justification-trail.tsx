import { ShieldCheckIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// JustificationTrail — "Why can I see this?" affordance. Renders the
// rights-graph reason in entity language ("you're Maya's case manager"),
// never graph language ("HAS_ROLE → CASE_MANAGES"). Lives in the right
// rail of protected views. The copy is the load-bearing element;
// styling is quiet so it doesn't compete with the body.
// Lifted from prototypes/iep-case-management/src/components/primitives.
//
// A future cycle ships `services.rights.explainAccess(persona, subject)`
// that returns the props for this primitive directly. For now callers
// compose the predicateLabel / subjectName themselves.

export interface JustificationTrailProps {
  /** The acting persona's display name. */
  actorName: React.ReactNode;
  /**
   * Plain-language predicate ("case manager", "providing speech services",
   * "parent"). Maps from the rights-graph predicate via vocabulary layer.
   */
  predicateLabel: React.ReactNode;
  /** The student / entity in scope. */
  subjectName: React.ReactNode;
  /** Concrete edge basis — e.g. "Assigned Aug 14, 2024 by district admin". */
  basis?: React.ReactNode;
  /** Optional href to view full edit-permissions / team page. */
  manageHref?: string;
  className?: string;
}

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
        "rounded-md border border-border-hairline bg-bg-surface-muted p-3",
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
            you&apos;re {actorName === "you" ? "" : (<>{actorName}, </>)}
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
