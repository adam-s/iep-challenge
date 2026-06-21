import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

// Shared scaffold for the gallery catalog — the Carbon/Fluent "component page"
// shape: a titled specimen block with an optional usage note and a live demo.
// Every gallery page composes these so the docs themselves stay consistent.

// Specimen — one documented thing: a heading, an optional "when to use" note,
// and the live render. Optionally a mono `api` line showing the prop to reach it.
export function Specimen({
  title,
  note,
  api,
  children,
  className,
}: {
  title: string;
  note?: string;
  api?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="border-b border-border pb-8 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Heading variant="section">{title}</Heading>
        {api ? <code className="font-mono text-label text-muted-foreground">{api}</code> : null}
      </div>
      {note ? <p className="mt-1 max-w-2xl text-label text-muted-foreground">{note}</p> : null}
      <div className={cn("mt-4", className)}>{children}</div>
    </section>
  );
}

// Variants — a labeled grid of specimens (each cell captioned with its prop value).
export function Variants({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-8 gap-y-6">{children}</div>;
}

export function Variant({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <div>{children}</div>
      <code className="font-mono text-micro text-muted-foreground">{label}</code>
    </div>
  );
}

// CatalogCard — an index tile linking to a category page.
export function CatalogCard({
  href,
  title,
  count,
  children,
}: {
  href: string;
  title: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <Card asChild className="group gap-0 p-4 transition-colors hover:bg-surface-sunk">
      <Link href={href}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-body font-medium text-foreground">{title}</span>
          <ArrowRight
            className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
            strokeWidth={1.75}
          />
        </div>
        <p className="mt-1 flex-1 text-label leading-relaxed text-muted-foreground">{children}</p>
        {count ? <div className="mt-3"><SectionLabel>{count}</SectionLabel></div> : null}
      </Link>
    </Card>
  );
}
