import Link from "next/link";
import { cn } from "@/lib/utils";

// ViewTabs — a secondary tab strip for switching between views of the same
// record (Overview / Contact / Documents …). Lifted from the prototype's
// InnerTabs and rebuilt in the editorial aesthetic: sentence-case (not the
// Salesforce uppercase), the active tab carries a 2px accent underline that
// sits on the strip's hairline, an optional count pill, and the strip scrolls
// horizontally on narrow screens so the tabs never wrap or clip.
//
// A tab is navigation (`href` → server-rendered active via a query param, the
// common case — keeps the surface a Server Component) OR a client action
// (`onClick`). Don't pass `onClick` from a Server Component; render ViewTabs
// inside a "use client" parent for the onClick variant.
export type ViewTab = {
  id: string;
  label: string;
  count?: number;
  href?: string;
  onClick?: () => void;
};

export function ViewTabs({
  tabs,
  activeId,
  className,
}: {
  tabs: readonly ViewTab[];
  activeId: string;
  className?: string;
}) {
  return (
    <nav
      data-component="view-tabs"
      className={cn(
        "flex items-center gap-6 overflow-x-auto border-b border-border scrollbar-none",
        className,
      )}
    >
      {tabs.map((tab) => (
        <ViewTabItem key={tab.id} tab={tab} active={tab.id === activeId} />
      ))}
    </nav>
  );
}

function ViewTabItem({ tab, active }: { tab: ViewTab; active: boolean }) {
  const className = cn(
    // Symmetric vertical padding so the strip has breathing room wherever it
    // sits (directly under a header, in a card, etc.). -mb-px drops the 2px
    // underline onto the strip's 1px hairline so the active marker aligns.
    "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent pt-3 pb-3 text-body transition-colors",
    active
      ? "border-primary font-medium text-foreground"
      : "text-muted-foreground hover:text-foreground",
  );
  const inner = (
    <>
      <span>{tab.label}</span>
      {tab.count !== undefined ? (
        // The count stays a quiet pill in every state — the active tab is
        // already carried by the bold label + underline, so a heavy filled
        // circle here just shouts. Active only deepens the count's ink.
        <span
          className={cn(
            "rounded-full bg-muted px-1.5 text-label tabular-nums",
            active ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {tab.count}
        </span>
      ) : null}
    </>
  );

  if (tab.href !== undefined) {
    return (
      <Link href={tab.href} aria-current={active ? "page" : undefined} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={tab.onClick}
      aria-current={active ? "page" : undefined}
      className={className}
    >
      {inner}
    </button>
  );
}
