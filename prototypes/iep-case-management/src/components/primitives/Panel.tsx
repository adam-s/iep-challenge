import { cn } from "@/lib/utils";
import { Eyebrow, Heading, Body } from "./Typography";

/**
 * Panel — bare framed surface.
 *
 * The canonical `rounded-lg + border + bg-bg-surface + p-4` container that
 * route authors used to hand-stamp. Use Panel when a surface needs a frame
 * but does not need Card's title/eyebrow/footer slots. For titled surfaces,
 * use Section (below) or `Card` + `CardHeader`.
 *
 * Variants:
 *   default — surface bg + hairline border
 *   quiet   — muted bg + hairline border (for nested groups inside another panel)
 *   sunk    — sunk bg + no border (for empty/filter wells)
 *   flush   — no border, no bg (pure layout group when an outer Panel already framed)
 */
export function Panel({
  children,
  className,
  variant = "default",
  density = "comfortable",
  as: Tag = "section",
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "quiet" | "sunk" | "flush";
  density?: "comfortable" | "compact";
  as?: "section" | "div" | "article" | "aside";
}) {
  return (
    <Tag
      data-panel
      data-variant={variant}
      className={cn(
        "rounded-lg",
        variant === "default" && "border border-border-hairline bg-bg-surface",
        variant === "quiet" && "border border-border-hairline bg-bg-surface-muted",
        variant === "sunk" && "bg-bg-surface-sunk",
        variant === "flush" && "",
        density === "comfortable" ? "p-4" : "p-3",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * Section — Panel with a SectionHeader slot.
 *
 * Use anywhere a route currently does a hand-rolled "title row + body" pattern.
 * Renders an eyebrow, heading, optional description, optional inline action,
 * then the body. Header is bordered below for visual rhythm matching Card.
 */
export function Section({
  eyebrow,
  title,
  description,
  level = 2,
  action,
  variant = "default",
  density = "comfortable",
  className,
  headerClassName,
  bodyClassName,
  children,
}: {
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  level?: 2 | 3 | 4;
  action?: React.ReactNode;
  variant?: "default" | "quiet" | "sunk" | "flush";
  density?: "comfortable" | "compact";
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
}) {
  const hasHeader = Boolean(eyebrow || title || description || action);
  return (
    <Panel
      variant={variant}
      density={density === "comfortable" ? "comfortable" : "compact"}
      className={cn(
        // Panel itself is padded; override so header + body get their own padding instead.
        "p-0 overflow-hidden",
        className,
      )}
    >
      {hasHeader ? (
        <header
          data-section-header
          className={cn(
            "flex flex-col gap-2 border-b border-border-hairline sm:flex-row sm:items-start sm:justify-between",
            density === "comfortable" ? "px-4 py-3" : "px-3 py-2",
            headerClassName,
          )}
        >
          <div className="space-y-1 min-w-0">
            {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
            {title ? (
              typeof title === "string" ? (
                <Heading level={level}>{title}</Heading>
              ) : (
                title
              )
            ) : null}
            {description ? (
              typeof description === "string" ? (
                <Body muted>{description}</Body>
              ) : (
                description
              )
            ) : null}
          </div>
          {action ? (
            <div className="flex shrink-0 items-center gap-2">{action}</div>
          ) : null}
        </header>
      ) : null}
      {children ? (
        <div
          data-section-body
          className={cn(
            density === "comfortable" ? "px-4 py-4" : "px-3 py-3",
            bodyClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </Panel>
  );
}
