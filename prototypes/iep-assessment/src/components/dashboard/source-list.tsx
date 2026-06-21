// Render mirror of iep-resource-chat's MessageSources component. Lists
// guidance entries as a stack of small cards with publisher chip + page
// formatter + external-link icon.

import { ExternalLink } from "lucide-react";
import type { Guidance } from "@/lib/guidance";

const ORIGIN_LABEL: Record<Guidance["origin"], string> = {
  "texas-sped": "TX SPED",
  iris: "IRIS",
  ncii: "NCII",
  idea: "IDEA",
  cms: "CMS",
  asha: "ASHA",
  apta: "APTA",
};

function formatPages(pages?: number[]): string {
  if (!pages || pages.length === 0) return "";
  if (pages.length === 1) return `p. ${pages[0]}`;
  return `pp. ${pages.join(", ")}`;
}

export function SourceList({ items }: { items: Guidance[] }) {
  if (items.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No guidance loaded for this context.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((g, i) => (
        <li
          key={`${g.origin}-${i}`}
          className="rounded-lg border border-border bg-muted/30 p-3 text-xs"
        >
          <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
            <span className="rounded-sm border border-border bg-background px-1.5 py-0.5 font-semibold">
              {ORIGIN_LABEL[g.origin]}
            </span>
            {g.publisher ? <span>{g.publisher}</span> : null}
            {g.jurisdiction ? <span>· {g.jurisdiction}</span> : null}
            {g.pages ? <span>· {formatPages(g.pages)}</span> : null}
          </div>
          <p className="mb-1 leading-relaxed text-foreground">{g.excerpt}</p>
          <a
            href={g.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            {g.title}
            <ExternalLink className="size-3" />
          </a>
        </li>
      ))}
    </ul>
  );
}
