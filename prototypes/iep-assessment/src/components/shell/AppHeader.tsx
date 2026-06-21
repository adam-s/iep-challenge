// App header bar. The brand title lives in the sidebar header (single
// source of truth); this header carries the SidebarTrigger (hamburger
// on mobile, collapse toggle on desktop) and a right-side status slot
// that will eventually host a PersonaSwitcher when auth lands.

import { SidebarTrigger } from "@/components/ui/sidebar";

export function AppHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full border border-amber-400/60 bg-amber-50 px-2 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Internal preview · no auth
        </span>
      </div>
    </header>
  );
}
