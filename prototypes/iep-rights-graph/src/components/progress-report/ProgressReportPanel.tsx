"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { AuditReplayEvent, ProgressReportState } from "@/lib/machines/progress-report";
import type { PersonaKind } from "@/types/graph";

type ApiAction =
  | "create_draft"
  | "submit_for_review"
  | "approve"
  | "request_changes";

const NEXT_LEGAL: Record<ProgressReportState, ApiAction[]> = {
  absent: ["create_draft"],
  draft: ["submit_for_review"],
  in_review: ["approve", "request_changes"],
  approved: [],
};

const ALLOWED_BY_KIND: Record<PersonaKind, ApiAction[]> = {
  case_manager: ["create_draft", "submit_for_review", "approve", "request_changes"],
  administrator: ["create_draft", "submit_for_review", "approve", "request_changes"],
  teacher: [],
  specialist: [],
  guardian: [],
  auditor: [],
};

export function ProgressReportPanel({
  iepVersionId,
  actingPersonaKind,
  state,
  draftEventId,
  draftText,
  events,
}: {
  iepVersionId: string;
  actingPersonaKind: PersonaKind;
  state: ProgressReportState;
  draftEventId: string | null;
  draftText: string;
  events: AuditReplayEvent[];
}) {
  const router = useRouter();
  const [reasonInput, setReasonInput] = useState("");

  const transition = useMutation({
    mutationFn: async (action: ApiAction) => {
      const body: Record<string, unknown> = { action, iepVersionId };
      if (action !== "create_draft") {
        body.draftEventId = draftEventId ?? undefined;
      }
      if (action === "request_changes") {
        body.reason = reasonInput.trim() || "Needs revision.";
      }
      const res = await fetch("/api/progress-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.reason ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      setReasonInput("");
      router.refresh();
    },
  });

  const legal = NEXT_LEGAL[state];
  const allowed = ALLOWED_BY_KIND[actingPersonaKind] ?? [];
  const available = legal.filter((a) => allowed.includes(a));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-medium">Draft preview</CardTitle>
        <CardDescription>
          Generated deterministically from goal measurements + service sessions. No
          model in the loop.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <pre className="whitespace-pre-wrap rounded-md border bg-card p-3 text-xs leading-relaxed">
          {draftText}
        </pre>

        {available.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {state === "approved"
              ? "Approved — final state. No further transitions."
              : `No actions available for your role (${actingPersonaKind.replace(/_/g, " ")}) in state '${state}'.`}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {available.includes("create_draft") && (
              <Button
                disabled={transition.isPending}
                onClick={() => transition.mutate("create_draft")}
              >
                {transition.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Create draft
              </Button>
            )}
            {available.includes("submit_for_review") && (
              <Button
                disabled={transition.isPending}
                onClick={() => transition.mutate("submit_for_review")}
              >
                {transition.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Submit for review
              </Button>
            )}
            {available.includes("approve") && (
              <Button
                variant="default"
                disabled={transition.isPending}
                onClick={() => transition.mutate("approve")}
              >
                {transition.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Approve
              </Button>
            )}
            {available.includes("request_changes") && (
              <div className="flex flex-1 items-center gap-2">
                <Input
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Reason for change request"
                  className="max-w-md"
                  aria-label="Change-request reason"
                />
                <Button
                  variant="outline"
                  disabled={transition.isPending || !reasonInput.trim()}
                  onClick={() => transition.mutate("request_changes")}
                >
                  Request changes
                </Button>
              </div>
            )}
          </div>
        )}
        {transition.isError && (
          <p role="alert" className="text-xs text-rose-700">
            {(transition.error as Error).message}
          </p>
        )}

        <Separator />

        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Lifecycle event log (replayed by the state machine)
          </p>
          <ul className="mt-1 space-y-1 text-xs">
            {events.length === 0 && (
              <li className="text-muted-foreground">No events yet.</li>
            )}
            {events.map((e, i) => (
              <li
                key={`${e.action}-${e.at}-${i}`}
                className="flex items-center justify-between gap-2 rounded border bg-card px-2 py-1"
              >
                <span className="font-mono text-[10px]">{e.action}</span>
                <span className="text-muted-foreground">
                  {new Date(e.at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
