"use client";

import { AssistantRuntimeProvider } from "@assistant-ui/react";
import {
  useChatRuntime,
  AssistantChatTransport,
} from "@assistant-ui/react-ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Thread } from "@/components/assistant-ui/thread";
import type { Audience, Jurisdiction } from "@/data/source-types";
import { buttonVariants } from "@/components/ui/button";

type AudienceOption = Audience | "all";
type JurisdictionOption = Jurisdiction | "ALL";

const AUDIENCE_OPTIONS: { value: AudienceOption; label: string }[] = [
  { value: "all", label: "All" },
  { value: "teacher", label: "Teacher" },
  { value: "administrator", label: "Administrator" },
  { value: "parent", label: "Parent" },
  { value: "researcher", label: "Researcher" },
];

const JURISDICTION_OPTIONS: { value: JurisdictionOption; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "US", label: "Federal" },
  { value: "NY", label: "New York" },
  { value: "MA", label: "Massachusetts" },
  { value: "VA", label: "Virginia" },
  { value: "LA", label: "Louisiana" },
  { value: "NC", label: "North Carolina" },
  { value: "UT", label: "Utah" },
  { value: "WA", label: "Washington" },
  { value: "CA", label: "California" },
  { value: "OTHER", label: "Other" },
];

export const Assistant = () => {
  const [audience, setAudience] = useState<AudienceOption>("teacher");
  const [jurisdiction, setJurisdiction] = useState<JurisdictionOption>("ALL");
  const [webSearch, setWebSearch] = useState(false);

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        body: {
          audience,
          jurisdiction,
          webSearch,
        },
      }),
    [audience, jurisdiction, webSearch],
  );

  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport,
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="grid h-dvh grid-rows-[auto_1fr] bg-background">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-3 md:px-6">
          <div className="min-w-56">
            <h1 className="text-lg font-semibold leading-tight">
              IEP Resource Chat
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sourced answers from federal guidance, state DOEs, and WWC
              practice guides.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Audience
              <select
                value={audience}
                onChange={(event) =>
                  setAudience(event.target.value as AudienceOption)
                }
                className="h-9 rounded-md border bg-background px-3 text-sm text-foreground shadow-xs outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20"
              >
                {AUDIENCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Jurisdiction
              <select
                value={jurisdiction}
                onChange={(event) =>
                  setJurisdiction(event.target.value as JurisdictionOption)
                }
                className="h-9 rounded-md border bg-background px-3 text-sm text-foreground shadow-xs outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20"
              >
                {JURISDICTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="flex h-9 cursor-pointer items-center gap-2 self-end rounded-md border bg-background px-3 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:bg-accent"
              title="Allow the assistant to search live federal/state DOE websites in addition to ingested guides."
            >
              <input
                type="checkbox"
                checked={webSearch}
                onChange={(event) => setWebSearch(event.target.checked)}
                className="size-4 accent-foreground"
              />
              Web search
            </label>
            <Link
              href="/differentiate"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "self-end",
              })}
            >
                <Sparkles className="size-4" />
                Differentiate
            </Link>
          </div>
        </header>
        <main className="min-h-0">
          <Thread />
        </main>
      </div>
    </AssistantRuntimeProvider>
  );
};
