"use client";

import { useRouter } from "next/navigation";
import { BackButton } from "@/components/ui/back-button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

// DetailDrawer — the mobile/tablet half of a master-detail surface.
//
// Below the compact breakpoint the Panes collapse to one column, so an inline
// detail pane would stack under its list — "show everything at once," the
// anti-pattern. Instead the list stays the single room on screen and the detail
// rides in over it on a right-sliding drawer, with a Back bar as the threshold
// out. On lg+ the drawer never opens (the detail Pane shows inline beside the
// list). Uses the shared compact breakpoint (useIsMobile) so the sidebar, the
// panes, and this drawer all switch together.
export function DetailDrawer({
  open,
  backHref,
  title,
  children,
}: {
  // Whether a record is selected (the page's selection state).
  open: boolean;
  // Where "Back" / dismiss returns — the list with no selection.
  backHref: string;
  // Accessible name for the drawer (Radix requires a title).
  title: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const isCompact = useIsMobile();
  const back = () => router.push(backHref);

  return (
    <Sheet open={isCompact && open} onOpenChange={(next) => !next && back()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <SheetTitle className="sr-only">{title}</SheetTitle>
        <div className="sticky top-0 z-10 flex h-12 shrink-0 items-center border-b border-border bg-card px-2">
          <BackButton onClick={back} />
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}
