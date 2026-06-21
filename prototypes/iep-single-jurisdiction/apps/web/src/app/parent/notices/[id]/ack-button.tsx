"use client";

import { actAttrs } from "@iep/ui";
import { CheckCircle2 } from "lucide-react";
import { useActionState } from "react";
import {
  acknowledgeNoticeAction,
  type AcknowledgeNoticeState,
} from "./actions";

export function AckButton({ noticeId }: { noticeId: string }) {
  const bound = acknowledgeNoticeAction.bind(null, noticeId);
  const [state, formAction, pending] = useActionState<AcknowledgeNoticeState>(
    bound,
    undefined,
  );

  if (state?.ok) {
    return (
      <p
        className="mt-6 inline-flex items-center gap-2 rounded-md px-3 py-1 text-xs font-medium"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        <CheckCircle2 size={12} strokeWidth={2} />
        Thanks for letting the team know.
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-6 flex items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        {...actAttrs("notice.acknowledge", { subjectId: noticeId })}
        className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        style={{ background: "var(--shell-accent)" }}
      >
        {pending ? "Saving…" : "I’ve read this"}
      </button>
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Confirms to the school that you saw this update.
      </span>
      {state && !state.ok ? (
        <span className="text-xs font-medium" style={{ color: "#a13434" }}>
          Couldn’t save: {state.error}
        </span>
      ) : null}
    </form>
  );
}
