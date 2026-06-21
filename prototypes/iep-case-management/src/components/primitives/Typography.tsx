import { cn } from "@/lib/utils";

/**
 * Typography primitives — the only way to apply type tokens.
 *
 * Five tones drawn from `tokens.ts` (micro / label / body / title / hero).
 * Routes consume these wrappers instead of writing `text-{size} font-{weight}`
 * by hand, so the type ramp stays the type ramp.
 */

type HeadingLevel = 1 | 2 | 3 | 4;
type HeadingElement = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "div" | "span";

const HEADING_TONE: Record<HeadingLevel, string> = {
  1: "text-hero font-heading text-fg-default",
  2: "text-title font-heading text-fg-default",
  3: "text-body font-medium text-fg-default",
  4: "text-label font-medium text-fg-default",
};

const DEFAULT_HEADING_TAG: Record<HeadingLevel, HeadingElement> = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
};

export function Heading({
  level = 2,
  as,
  children,
  className,
  numeric,
}: {
  level?: HeadingLevel;
  as?: HeadingElement;
  children: React.ReactNode;
  className?: string;
  numeric?: boolean;
}) {
  const Tag = (as ?? DEFAULT_HEADING_TAG[level]) as HeadingElement;
  return (
    <Tag
      data-heading
      data-level={level}
      className={cn(HEADING_TONE[level], numeric && "font-numeric", className)}
    >
      {children}
    </Tag>
  );
}

export function Body({
  children,
  className,
  muted,
  as: Tag = "p",
  numeric,
}: {
  children: React.ReactNode;
  className?: string;
  muted?: boolean;
  as?: "p" | "span" | "div";
  numeric?: boolean;
}) {
  return (
    <Tag
      data-body
      className={cn(
        "text-body",
        muted ? "text-fg-muted" : "text-fg-default",
        numeric && "font-numeric",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Caption({
  children,
  className,
  tone = "muted",
  as: Tag = "p",
  numeric,
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "default" | "muted" | "subtle";
  as?: "p" | "span" | "div";
  numeric?: boolean;
}) {
  return (
    <Tag
      data-caption
      className={cn(
        "text-label",
        tone === "default" && "text-fg-default",
        tone === "muted" && "text-fg-muted",
        tone === "subtle" && "text-fg-subtle",
        numeric && "font-numeric",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Micro({
  children,
  className,
  tone = "subtle",
  as: Tag = "span",
  numeric,
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "default" | "muted" | "subtle";
  as?: "p" | "span" | "div";
  numeric?: boolean;
}) {
  return (
    <Tag
      data-micro
      className={cn(
        "text-micro",
        tone === "default" && "text-fg-default",
        tone === "muted" && "text-fg-muted",
        tone === "subtle" && "text-fg-subtle",
        numeric && "font-numeric",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * Eyebrow — the small uppercase label that sits above a heading. Single source
 * of truth for the eyebrow treatment used in PageHeader, CardEyebrow, and any
 * section header that wants the same affordance.
 */
export function Eyebrow({
  children,
  className,
  as: Tag = "p",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "p" | "span" | "div";
}) {
  return (
    <Tag
      data-eyebrow
      className={cn(
        "text-label uppercase tracking-wide text-fg-subtle",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * Label — visible field label for form controls. Use inside `WorkflowField`
 * (which already provides this) or stand-alone for ad-hoc labeled groupings.
 */
export function Label({
  children,
  className,
  required,
  htmlFor,
  as = "label",
}: {
  children: React.ReactNode;
  className?: string;
  required?: boolean;
  htmlFor?: string;
  as?: "label" | "span" | "div";
}) {
  const labelClass = cn("text-label font-medium text-fg-default", className);
  const content = (
    <>
      {children}
      {required ? (
        <span aria-hidden className="ml-1 text-status-overdue-fg">
          *
        </span>
      ) : null}
    </>
  );
  if (as === "label") {
    return (
      <label data-label htmlFor={htmlFor} className={labelClass}>
        {content}
      </label>
    );
  }
  if (as === "span") {
    return (
      <span data-label className={labelClass}>
        {content}
      </span>
    );
  }
  return (
    <div data-label className={labelClass}>
      {content}
    </div>
  );
}
