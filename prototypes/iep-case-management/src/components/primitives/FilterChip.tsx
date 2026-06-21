import Link from "next/link";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * FilterChip — a small dismissible chip used to surface active filters above
 * a list. Owns its own pill chrome (radius, padding, border, hover state) so
 * routes don't author the visuals themselves.
 *
 * Renders as a `<Link>` to a "clear-this-filter" href. Stays semantically a
 * link rather than a button because the action is a GET navigation, not a
 * mutation.
 */
export interface FilterChipProps {
  label: string;
  clearHref: string;
  className?: string;
}

export function FilterChip({ label, clearHref, className }: FilterChipProps) {
  return (
    <Link
      href={clearHref}
      data-filter-chip
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-border-hairline bg-bg-surface px-3 py-1 text-label text-fg-muted transition-colors hover:bg-bg-surface-muted hover:text-fg-default focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus",
        className,
      )}
    >
      <span>{label}</span>
      <XIcon className="size-3" aria-hidden />
    </Link>
  );
}

/**
 * FilterChipClear — companion "clear all" link sized to sit alongside chips.
 */
export function FilterChipClear({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      data-filter-chip-clear
      className={cn(
        "text-label font-medium text-fg-default underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus",
        className,
      )}
    >
      {children}
    </Link>
  );
}
