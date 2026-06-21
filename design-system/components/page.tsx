import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

// Page — the surface container. ALWAYS full-width (a small token gutter, never a
// centered max-width). There are no width tiers: centering a page is what created
// dead side-margins, so the primitive makes that impossible. Need a reading
// measure? cap that specific block left-aligned. Need columns? use <Columns>.
export function Page({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-page=""
      className={cn("w-full min-w-0", className)}
      style={{ paddingInline: "var(--page-gutter)" }}
    >
      {children}
    </div>
  );
}

// PageHeader — eyebrow + hero title + description + actions. The bottom hairline
// spans the Page's full width, aligned with the body below it.
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header
      data-page-header=""
      className="flex flex-col gap-4 border-b border-border py-8 lg:flex-row lg:items-start lg:justify-between lg:gap-6"
    >
      <div className="min-w-0">
        {eyebrow ? <SectionLabel>{eyebrow}</SectionLabel> : null}
        <Heading variant="page" className="mt-1">
          {title}
        </Heading>
        {description ? (
          <p className="mt-2 max-w-2xl text-body text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </header>
  );
}

// PageBody — content region under the header. Owns its top/bottom rhythm AND
// the page-section rhythm (consistency-plan §2): top-level blocks sit 32px
// apart on every page, so the distance between sections means the same thing
// everywhere. A deliberately tight body (one list/group as the whole page) may
// override with an on-ladder space-y-2/3/4; never 5/6/10.
export function PageBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-page-body="" className={cn("space-y-8 py-8", className)}>
      {children}
    </div>
  );
}
