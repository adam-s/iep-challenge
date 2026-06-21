import Link from "next/link";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section";

// RecordTabs — the Chrome/browser-style "folder tab" strip. Lifted from the
// prototype's ViewsTabs and rebuilt on our tokens. Distinct from ViewTabs (the
// underline secondary strip): RecordTabs is the bar of OPEN things across the
// top — saved views on a list ("All people", "Favorites" + a "New view" CTA),
// or open records on a workspace (each closable with an ✕). The active tab is
// raised to the card surface and connected to the content below; inactive tabs
// recede into the soft bar.
//
// A tab is a link (`href`) or a button (`onClick`). Closable inactive tabs show
// a close button that calls `onClose`. As with ViewTabs, the href variant is
// Server-Component-safe; render inside a "use client" parent for onClick/onClose.
export type RecordTab = {
  id: string;
  label: string;
  active: boolean;
  href?: string;
  onClick?: () => void;
  closable?: boolean;
  onClose?: () => void;
};

export function RecordTabs({
  label,
  tabs,
  newLabel,
  onNew,
  className,
}: {
  // Eyebrow before the tabs (e.g. "Views", "Open"). Optional.
  label?: string;
  tabs: readonly RecordTab[];
  // Trailing CTA (e.g. "New view"). Renders a button when set.
  newLabel?: string;
  onNew?: () => void;
  className?: string;
}) {
  return (
    <div
      data-component="record-tabs"
      className={cn(
        "flex items-center gap-0.5 overflow-x-auto border-b border-border bg-surface-sunk px-2 pt-2 scrollbar-none",
        className,
      )}
    >
      {label ? (
        <SectionLabel className="shrink-0 px-2 pb-1.5">
          {label}
        </SectionLabel>
      ) : null}
      {tabs.map((tab) => (
        <RecordTabItem key={tab.id} tab={tab} />
      ))}
      {newLabel ? (
        <button
          type="button"
          onClick={onNew}
          className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-label text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-3.5" strokeWidth={2} />
          {newLabel}
        </button>
      ) : null}
    </div>
  );
}

function RecordTabItem({ tab }: { tab: RecordTab }) {
  // The folder shape lives on the wrapper; the label (link/button) and the close
  // button are siblings inside it — never a button nested in a link/button.
  const wrap = cn(
    // -mb-px drops the tab's bottom edge onto the bar's hairline so the active
    // tab reads as connected to the content below.
    "group/rtab -mb-px flex shrink-0 items-center rounded-t-md border border-b-0 transition-colors",
    tab.active
      ? "border-border bg-card text-foreground"
      : "border-transparent bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
  );
  const labelCls = cn(
    "inline-flex items-center py-1.5 pl-3 text-label",
    tab.active && "font-medium",
    tab.closable && !tab.active ? "pr-1.5" : "pr-3",
  );
  const labelEl =
    tab.href !== undefined ? (
      <Link href={tab.href} aria-current={tab.active ? "page" : undefined} className={labelCls}>
        {tab.label}
      </Link>
    ) : (
      <button
        type="button"
        onClick={tab.onClick}
        aria-current={tab.active ? "page" : undefined}
        className={labelCls}
      >
        {tab.label}
      </button>
    );

  return (
    <div className={wrap}>
      {labelEl}
      {tab.closable && !tab.active ? (
        <button
          type="button"
          onClick={tab.onClose}
          aria-label={`Close ${tab.label}`}
          className="mr-1.5 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-border hover:text-foreground"
        >
          <X className="size-3" strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
