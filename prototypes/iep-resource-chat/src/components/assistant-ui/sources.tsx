"use client";

import { useAuiState } from "@assistant-ui/react";
import { ExternalLinkIcon } from "lucide-react";
import type { FC } from "react";

type Source = {
  url: string;
  title: string;
  publisher?: string;
  jurisdiction?: string;
  pages?: Set<number>;
  origin: "passage" | "registry" | "web";
};

type PassageResult = {
  sourceUrl?: string;
  sourceTitle?: string;
  pageNumber?: number | null;
};

type RegistryResult = {
  url?: string;
  title?: string;
  publisher?: string;
  jurisdiction?: string;
};

type WebResult = {
  url?: string;
  title?: string;
  publisher?: string;
  jurisdiction?: string;
};

type ToolPart = {
  type: string;
  toolName?: string;
  result?: unknown;
};

function collectSources(parts: readonly unknown[]): Source[] {
  const map = new Map<string, Source>();

  const upsert = (s: Source, page?: number | null) => {
    const existing = map.get(s.url);
    if (existing) {
      if (page != null) {
        existing.pages ??= new Set();
        existing.pages.add(page);
      }
      // prefer the longer title if we have one
      if (s.title.length > existing.title.length) existing.title = s.title;
      return;
    }
    map.set(s.url, {
      ...s,
      pages: page != null ? new Set([page]) : undefined,
    });
  };

  for (const p of parts as ToolPart[]) {
    if (p?.type !== "tool-call") continue;
    const result = p.result as
      | { results?: unknown[]; error?: string }
      | undefined;
    if (!result || result.error || !Array.isArray(result.results)) continue;

    if (p.toolName === "searchPassages") {
      for (const r of result.results as PassageResult[]) {
        if (!r?.sourceUrl || !r?.sourceTitle) continue;
        upsert(
          {
            url: r.sourceUrl,
            title: r.sourceTitle,
            origin: "passage",
          },
          r.pageNumber,
        );
      }
    } else if (p.toolName === "searchSources") {
      for (const r of result.results as RegistryResult[]) {
        if (!r?.url || !r?.title) continue;
        upsert({
          url: r.url,
          title: r.title,
          publisher: r.publisher,
          jurisdiction: r.jurisdiction,
          origin: "registry",
        });
      }
    } else if (p.toolName === "searchPolicyWeb") {
      for (const r of result.results as WebResult[]) {
        if (!r?.url || !r?.title) continue;
        upsert({
          url: r.url,
          title: r.title,
          publisher: r.publisher,
          jurisdiction: r.jurisdiction,
          origin: "web",
        });
      }
    }
  }

  return [...map.values()];
}

function formatPages(pages?: Set<number>): string {
  if (!pages || pages.size === 0) return "";
  const sorted = [...pages].sort((a, b) => a - b);
  if (sorted.length === 1) return `p. ${sorted[0]}`;
  return `pp. ${sorted.join(", ")}`;
}

function originLabel(origin: Source["origin"]): string {
  switch (origin) {
    case "passage":
      return "Passage";
    case "registry":
      return "Source";
    case "web":
      return "Web";
  }
}

export const MessageSources: FC = () => {
  const parts = useAuiState((s) => s.message.parts) as readonly unknown[];
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const isLast = useAuiState((s) => s.message.isLast);

  // Avoid flashing partial sources mid-stream on the active message.
  if (isRunning && isLast) return null;

  const sources = collectSources(parts);
  if (sources.length === 0) return null;

  return (
    <div
      data-slot="aui_message-sources"
      className="aui-message-sources mt-3 rounded-lg border bg-muted/30 px-4 py-3"
    >
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Sources ({sources.length})
      </div>
      <ul className="flex flex-col gap-1.5 text-sm">
        {sources.map((s) => {
          const pages = formatPages(s.pages);
          const meta = [
            originLabel(s.origin),
            s.publisher,
            s.jurisdiction && s.jurisdiction !== "OTHER" ? s.jurisdiction : null,
            pages,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={s.url} className="flex items-start gap-1.5 leading-snug">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-baseline gap-1 text-primary underline underline-offset-2 hover:text-primary/80"
              >
                <span>{s.title}</span>
                <ExternalLinkIcon className="size-3 shrink-0 self-center opacity-60 group-hover:opacity-100" />
              </a>
              {meta ? (
                <span className="text-muted-foreground text-xs whitespace-nowrap pt-0.5">
                  — {meta}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
