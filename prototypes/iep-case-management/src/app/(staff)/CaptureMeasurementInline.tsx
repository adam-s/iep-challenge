"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function CaptureMeasurementInline({
  goalId,
}: {
  goalId: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ goalId, value: value.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? "failed");
        return;
      }
      setValue("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex items-center gap-1.5">
      <input
        type="text"
        placeholder="e.g. 78%"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={pending}
        className="w-24 rounded-md border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        aria-label="Measurement value"
      />
      <button
        type="submit"
        disabled={pending || !value.trim()}
        className="rounded-md bg-primary px-2 py-1 text-label font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {pending ? "…" : "Save"}
      </button>
      {error ? (
        <span className="text-micro text-status-overdue-fg">{error}</span>
      ) : null}
    </form>
  );
}
