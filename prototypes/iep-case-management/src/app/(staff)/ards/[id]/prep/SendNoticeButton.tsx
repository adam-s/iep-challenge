"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SendNoticeButton({
  meetingId,
  alreadySent,
  disabled,
}: {
  meetingId: string;
  alreadySent: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/send-notice`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed");
        return;
      }
      router.refresh();
    });
  }

  if (alreadySent) {
    return (
      <span className="text-label font-medium text-status-ok-fg">
        ✓ Notice sent
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
      <Button onClick={onClick} disabled={disabled || pending}>
        {pending ? "Sending…" : "Send notice"}
      </Button>
    </div>
  );
}
