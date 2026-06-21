import { cn } from "@/lib/utils";

/**
 * Casefile UI — universal page shell.
 *
 * Every staff-facing page wraps its body in PageShell so the outer rhythm
 * (max-width, gutter, vertical spacing, divider grammar) is identical
 * across overviews, lookups, and detail pages. The shell does not own the
 * top nav (that lives in the (staff)/layout.tsx) — it owns the *page body*.
 *
 * Pair with PageHeader + Card + StatusPill + DecisionRail / RightRailSection
 * to compose a page that looks like the rest of the system.
 */
export function PageShell({
  children,
  className,
  /** Reduce vertical rhythm for dense pages (e.g. PWN review) by setting
   *  `density="compact"`. Default is `"comfortable"`. */
  density = "comfortable",
}: {
  children: React.ReactNode;
  className?: string;
  density?: "comfortable" | "compact";
}) {
  return (
    <div
      data-page-shell
      className={cn(
        "mx-auto w-full max-w-[80rem] px-6",
        density === "compact" ? "space-y-6 py-6" : "space-y-8 py-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Casefile UI — page header.
 *
 * Consistent grammar:
 *   • eyebrow      — small uppercase label (persona/role/section context)
 *   • title        — the decision sentence or page subject
 *   • description  — one supporting sentence
 *   • chips        — optional inline status pills / metadata
 *   • actions      — optional right-aligned primary actions
 *
 * Mirrors the existing structure already used across the new overviews
 * but enforces it as one component so future pages can't drift.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  chips,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  chips?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      data-page-header
      className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}
    >
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="max-w-4xl text-hero font-heading text-fg-default">
          {title}
        </h1>
        {description ? (
          <p className="max-w-3xl text-body text-fg-muted">{description}</p>
        ) : null}
        {chips ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">{chips}</div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

/**
 * Casefile UI — two-column body. Main column on the left, optional
 * right rail. On mobile the rail stacks below.
 */
export function PageLayout({
  children,
  rail,
  className,
}: {
  children: React.ReactNode;
  rail?: React.ReactNode;
  className?: string;
}) {
  if (!rail) {
    return (
      <div data-page-layout className={cn("space-y-6", className)}>
        {children}
      </div>
    );
  }
  return (
    <div
      data-page-layout
      className={cn(
        "grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]",
        className,
      )}
    >
      <div className="min-w-0 space-y-6">{children}</div>
      <aside className="space-y-4">{rail}</aside>
    </div>
  );
}
