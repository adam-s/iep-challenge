"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type Trigger =
  | "propose_initiate"
  | "propose_change"
  | "refuse_initiate"
  | "refuse_change"
  | "";
type Scope =
  | "identification"
  | "evaluation"
  | "placement"
  | "fape_provision"
  | "";

const TRIGGER_LABEL: Record<Exclude<Trigger, "">, string> = {
  propose_initiate: "Propose to initiate",
  propose_change: "Propose to change",
  refuse_initiate: "Refuse to initiate",
  refuse_change: "Refuse to change",
};
const SCOPE_LABEL: Record<Exclude<Scope, "">, string> = {
  identification: "Identification",
  evaluation: "Evaluation",
  placement: "Placement",
  fape_provision: "FAPE provision",
};

export function RecordDecisionForm({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState("");
  const [narrative, setNarrative] = useState("");
  const [trigger, setTrigger] = useState<Trigger>("");
  const [scope, setScope] = useState<Scope>("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!kind.trim() || !narrative.trim()) return;
    setError(null);
    startTransition(async () => {
      const payload: Record<string, unknown> = {
        kind: kind.trim(),
        narrative: narrative.trim(),
      };
      if (trigger) payload.pwnTriggerEvent = trigger;
      if (scope) payload.pwnTriggerScope = scope;
      const res = await fetch(`/api/ards/${meetingId}/decisions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed");
        return;
      }
      setKind("");
      setNarrative("");
      setTrigger("");
      setScope("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block">
        <span className="text-label uppercase tracking-wide text-fg-subtle">
          Decision kind
        </span>
        <input
          type="text"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          placeholder="e.g. Placement change · Goal adopted · LRE adjusted"
          className="mt-1 w-full rounded-md border border-border-hairline bg-bg-canvas px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        />
      </label>
      <label className="block">
        <span className="text-label uppercase tracking-wide text-fg-subtle">
          Narrative
        </span>
        <textarea
          rows={3}
          value={narrative}
          onChange={(e) => setNarrative(e.target.value)}
          placeholder="What was decided and why? (becomes the PWN action-description seed.)"
          className="mt-1 w-full rounded-md border border-border-hairline bg-bg-canvas px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-label uppercase tracking-wide text-fg-subtle">
            PWN trigger (optional)
          </span>
          <select
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as Trigger)}
            className="mt-1 w-full rounded-md border border-border-hairline bg-bg-canvas px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          >
            <option value="">— No PWN required —</option>
            {Object.entries(TRIGGER_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-label uppercase tracking-wide text-fg-subtle">
            PWN scope (optional)
          </span>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as Scope)}
            className="mt-1 w-full rounded-md border border-border-hairline bg-bg-canvas px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          >
            <option value="">— Not applicable —</option>
            {Object.entries(SCOPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <Button
          type="submit"
          disabled={pending || !kind.trim() || !narrative.trim()}
        >
          {pending ? "Saving…" : "Record decision"}
        </Button>
        {error ? (
          <span className="text-label text-status-overdue-fg">{error}</span>
        ) : null}
      </div>
    </form>
  );
}
