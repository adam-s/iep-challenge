// Sidebar reference for authoring surfaces. Reads from the curated
// guidance index by context key.

import { guidanceFor } from "@/lib/guidance";
import { SourceList } from "./source-list";

export function GuidancePanel({
  context,
  title,
}: {
  context: string;
  title?: string;
}) {
  const items = guidanceFor(context);
  return (
    <aside className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title ?? "Guidance"}
      </h3>
      <SourceList items={items} />
    </aside>
  );
}
