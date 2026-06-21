"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Self-acknowledgment button for an implementation_notice. Visible only when
 * the acting persona is the named recipient and the notice is not yet
 * acknowledged — both conditions enforced server-side as the page renders.
 */
export function AcknowledgeNoticeButton({
  noticeId,
  isVisible,
}: {
  noticeId: string;
  isVisible: boolean;
}) {
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/notices/${noticeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acknowledge" }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.reason ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      router.refresh();
    },
  });

  if (!isVisible) return null;

  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant="default"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
        aria-label="I have read and understood this notice"
      >
        {mutation.isPending ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <Check className="size-3.5" aria-hidden />
        )}
        I have read and understood
      </Button>
      {mutation.isError && (
        <p role="alert" className="text-[11px] text-rose-700">
          {(mutation.error as Error).message}
        </p>
      )}
    </div>
  );
}
