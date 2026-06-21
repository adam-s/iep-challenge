import { cn } from "@/lib/utils";

/**
 * KeyValue / DefinitionList — the canonical label:value pattern for detail
 * surfaces (student detail, IEP detail, evaluation detail, PWN review, etc).
 *
 * Replaces hand-rolled `<dt>/<dd>` blocks and "Label — Value" Body+Caption
 * combos scattered across detail routes. Locks label tone, value tone,
 * alignment, and rhythm so every detail view reads the same.
 *
 * Layouts:
 *   - stacked: label above value, used in narrow rails and mobile.
 *   - inline: label / value on the same line (auto wraps below at sm-).
 *   - columns: two-column grid of dt/dd pairs.
 */

export function DefinitionList({
  children,
  layout = "stacked",
  className,
  density = "comfortable",
}: {
  children: React.ReactNode;
  layout?: "stacked" | "inline" | "columns";
  className?: string;
  density?: "comfortable" | "compact";
}) {
  return (
    <dl
      data-definition-list
      data-layout={layout}
      className={cn(
        layout === "stacked" &&
          (density === "comfortable" ? "space-y-3" : "space-y-2"),
        layout === "inline" &&
          (density === "comfortable" ? "space-y-2" : "space-y-1"),
        layout === "columns" &&
          (density === "comfortable"
            ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
            : "grid grid-cols-1 gap-2 sm:grid-cols-2"),
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function KeyValue({
  label,
  children,
  layout = "stacked",
  className,
  numeric,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  layout?: "stacked" | "inline";
  className?: string;
  numeric?: boolean;
}) {
  if (layout === "inline") {
    return (
      <div data-keyvalue data-layout="inline" className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}>
        <dt className="text-label text-fg-muted">{label}</dt>
        <dd className={cn("text-body text-fg-default min-w-0", numeric && "font-numeric")}>
          {children}
        </dd>
      </div>
    );
  }
  return (
    <div data-keyvalue data-layout="stacked" className={cn("space-y-0.5", className)}>
      <dt className="text-label text-fg-muted">{label}</dt>
      <dd className={cn("text-body text-fg-default", numeric && "font-numeric")}>
        {children}
      </dd>
    </div>
  );
}
