"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface HeaderTabsProps {
  tabs: Array<{ href: string; label: string }>;
  className?: string;
}

/**
 * Header tabs with active-state derived from the live pathname.
 * Used inside StudentHeaderBar so the tab indicator follows the URL
 * as the user navigates between Overview / Current IEP / Notify /
 * Progress without the parent layout needing to know which sub-route
 * is currently rendered.
 */
export function HeaderTabs({ tabs, className }: HeaderTabsProps) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Student sections"
      className={cn(
        "-mx-2 mt-1 flex items-center gap-1 overflow-x-auto",
        className,
      )}
    >
      {tabs.map((tab) => {
        const isActive = pathnameMatches(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "rounded-md px-3 py-1.5 text-label font-medium transition-colors",
              isActive
                ? "bg-bg-surface-muted text-fg-default"
                : "text-fg-muted hover:bg-bg-surface-muted hover:text-fg-default",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The Overview tab (e.g. `/students/[id]`) should match exactly. Sub-tabs
 * (e.g. `/ieps/[id]/notify`) should match by prefix so a deeper route
 * still highlights its parent tab.
 */
export function pathnameMatches(pathname: string, href: string): boolean {
  // Drop query strings if present.
  const [hPath] = href.split("?");
  if (pathname === hPath) return true;
  // Special case: don't let `/ieps/[id]` win when on `/ieps/[id]/notify`.
  // Only count prefix-match when href has at least one extra segment after
  // the route's base.
  const hSegments = hPath.split("/").filter(Boolean);
  const pSegments = pathname.split("/").filter(Boolean);
  if (hSegments.length < 3) return false;
  return hSegments.every((seg, i) => seg === pSegments[i]);
}
