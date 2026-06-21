"use client";

import * as React from "react";
import { cn } from "../../lib/cn";

// HeaderTabs — sub-route tab nav with active state derived from a
// caller-supplied pathname. Framework-agnostic: the caller wires up
// `usePathname()` (Next) or any equivalent and passes it in. Lifted
// from prototypes/iep-case-management/src/components/primitives.

export interface HeaderTabsProps {
  tabs: Array<{ href: string; label: string }>;
  /** The current pathname. Callers using Next pass `usePathname()`. */
  pathname: string;
  className?: string;
}

export function HeaderTabs({ tabs, pathname, className }: HeaderTabsProps) {
  return (
    <nav
      aria-label="Section tabs"
      className={cn(
        "-mx-2 mt-1 flex items-center gap-1 overflow-x-auto",
        className,
      )}
    >
      {tabs.map((tab) => {
        const isActive = pathnameMatches(pathname, tab.href);
        return (
          <a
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
          </a>
        );
      })}
    </nav>
  );
}

// Exact-match for the parent tab (e.g. `/students/[id]`); prefix-match
// when the href has a deeper sub-route (e.g. `/students/[id]/transition`).
// Without the segment-length guard, the parent tab would win against
// every deeper route.
export function pathnameMatches(pathname: string, href: string): boolean {
  const [hPath] = href.split("?");
  if (pathname === hPath) return true;
  const hSegments = hPath.split("/").filter(Boolean);
  const pSegments = pathname.split("/").filter(Boolean);
  if (hSegments.length < 3) return false;
  return hSegments.every((seg, i) => seg === pSegments[i]);
}
