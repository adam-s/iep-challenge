import { cn } from "@/lib/utils";

/**
 * ActionPair — single home for primary + secondary action layout.
 *
 * Routes used to author "flex items-center justify-end gap-2" wrappers around
 * every Button pair. ActionPair owns that grammar so primary/secondary
 * hierarchy, spacing, and right-alignment are uniform across panels, rows,
 * forms, and review surfaces.
 *
 * Pass the primary action as `primary`; optional `secondary` renders left of
 * it. `align` controls horizontal anchoring; default right.
 */
export function ActionPair({
  primary,
  secondary,
  align = "end",
  className,
  fullWidthOnMobile = true,
}: {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
  align?: "start" | "center" | "end" | "between";
  className?: string;
  /** On narrow viewports, stretch the buttons across the row instead of
   *  letting them sit at intrinsic width. Default true — feels native on touch. */
  fullWidthOnMobile?: boolean;
}) {
  return (
    <div
      data-action-pair
      className={cn(
        "flex flex-wrap items-center gap-2",
        align === "start" && "justify-start",
        align === "center" && "justify-center",
        align === "end" && "justify-end",
        align === "between" && "justify-between",
        fullWidthOnMobile && "[&>*]:flex-1 sm:[&>*]:flex-none",
        className,
      )}
    >
      {secondary ? <span data-action-pair-secondary>{secondary}</span> : null}
      <span data-action-pair-primary>{primary}</span>
    </div>
  );
}
