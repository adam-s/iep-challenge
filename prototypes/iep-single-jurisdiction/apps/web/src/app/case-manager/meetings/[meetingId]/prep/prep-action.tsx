"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  conveneMeetingAction,
  sendNoticeAction,
  type PrepActionState,
} from "./actions";

interface PrepActionProps {
  iepVersionId: string;
  meetingId: string;
  ardState: string;
}

export function PrepAction({
  iepVersionId,
  meetingId,
  ardState,
}: PrepActionProps) {
  if (ardState === "proposed") {
    return (
      <ActionCard
        title="Send the meeting notice"
        body="When you send the notice, the parent and every required participant gets the §300.322 §300.503 packet. The 5-school-day window starts."
        cta="Send notice"
        action={sendNoticeAction.bind(null, iepVersionId, meetingId)}
      />
    );
  }
  if (ardState === "notice_pending") {
    return (
      <ActionCard
        title="Convene the meeting"
        body="Marks the meeting as in session. Quorum checks fire — the team has to be present (or excused with input) before you can move on."
        cta="Convene meeting"
        action={conveneMeetingAction.bind(null, iepVersionId, meetingId)}
      />
    );
  }
  if (ardState.startsWith("finalized")) {
    return (
      <CalmPanel>
        The plan is finalized. To make a change, draft an amendment.
      </CalmPanel>
    );
  }
  return (
    <CalmPanel>
      Current state: <code>{ardState}</code>. The surface for this state lifts in a
      later batch.
    </CalmPanel>
  );
}

function ActionCard({
  title,
  body,
  cta,
  action,
}: {
  title: string;
  body: string;
  cta: string;
  action: (prev: PrepActionState) => Promise<PrepActionState>;
}) {
  const [state, formAction, pending] = useActionState<PrepActionState>(
    action,
    undefined,
  );

  if (state?.ok) {
    return (
      <SavedIndicator variant="banner" label="Done.">
        The page will refresh with the new state on the next load.
      </SavedIndicator>
    );
  }

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Next step
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        {title}
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {body}
      </p>
      <div className="mt-5 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            Couldn&rsquo;t save: {state.error}
          </span>
        ) : pending ? (
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Saving…
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : cta}
        </button>
      </div>
    </form>
  );
}

function CalmPanel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {children}
    </div>
  );
}
