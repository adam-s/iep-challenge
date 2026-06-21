import { cn } from "@/lib/utils";

/**
 * Casefile UI — single card primitive.
 *
 * One canonical card shape used for every framed surface in the app:
 * obligation cards, evidence panels, decision blocks, contact logs, etc.
 * Composes via slot subcomponents (header, title, description, content,
 * footer) so every page reads with the same internal rhythm — eyebrow on
 * top, content below, actions at the bottom.
 *
 * The naming mirrors shadcn's compound API so future contributors have
 * familiar ergonomics, but the visual treatment (radius, border weight,
 * shadow) is defined here once and only here.
 */
export function Card({
  children,
  className,
  /** Use `interactive` when the entire card is clickable (e.g. an
   *  obligation row that navigates on click). Adds a hover treatment. */
  interactive = false,
  /** Visual emphasis. `default` is neutral; `tone` lifts the border
   *  to one of the status tones (overdue, warning, ready, passing). */
  tone,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  tone?: "critical" | "warning" | "ready" | "passing";
}) {
  return (
    <div
      data-card
      data-tone={tone}
      className={cn(
        // overflow-hidden so any inner content (e.g. a bare RowList whose
        // first/last rows draw a hover background) clips cleanly to the
        // rounded corners. Without this, square row backgrounds extend into
        // the corner area and Card's bottom looks square while a Panel-wrapped
        // list looks rounded — the inconsistency the user keeps catching.
        "overflow-hidden rounded-lg border bg-bg-surface",
        tone === "critical"
          ? "border-status-overdue-border"
          : tone === "warning"
            ? "border-status-warning-border"
            : tone === "ready"
              ? "border-status-info-border"
              : tone === "passing"
                ? "border-status-ok-border"
                : "border-border-hairline",
        interactive &&
          "transition-colors hover:bg-bg-surface-muted focus-within:ring-2 focus-within:ring-ring-focus",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-card-header
      className={cn(
        "flex flex-col gap-1 border-b border-border-hairline px-4 py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardEyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      data-card-eyebrow
      className={cn(
        "text-label uppercase tracking-wide text-fg-subtle",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function CardTitle({
  children,
  className,
  as: As = "h3",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "h2" | "h3" | "h4";
}) {
  return (
    <As
      data-card-title
      className={cn("text-title font-heading text-fg-default", className)}
    >
      {children}
    </As>
  );
}

export function CardDescription({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      data-card-description
      className={cn("text-label text-fg-muted", className)}
    >
      {children}
    </p>
  );
}

export function CardContent({
  children,
  className,
  /** Drop the default padding when content is its own table/list with
   *  its own internal padding (e.g. a divided <ul> of rows). */
  flush = false,
}: {
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <div
      data-card-content
      className={cn(flush ? "" : "px-4 py-3", className)}
    >
      {children}
    </div>
  );
}

export function CardFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-card-footer
      className={cn(
        "flex items-center justify-end gap-2 border-t border-border-hairline px-4 py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
