"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState, useState } from "react";
import { rsvpAction, type RsvpState } from "./actions";

export function RsvpForm({ meetingId }: { meetingId: string }) {
  const [mode, setMode] = useState<"accept" | "decline_with_input" | null>(
    null,
  );
  const boundAction = rsvpAction.bind(null, meetingId);
  const [state, formAction, pending] = useActionState<RsvpState, FormData>(
    boundAction,
    undefined,
  );

  if (state?.ok) {
    return (
      <div
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <SavedIndicator label="RSVP recorded." />
        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          The case manager will see your response. You can come back here to
          update if anything changes.
        </p>
      </div>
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
        Your response
      </div>
      <p
        className="mt-1 mb-4 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        If you can&rsquo;t attend, IDEA lets you submit written input that
        substitutes for being there. The team must read it into the record.
      </p>

      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="response"
            value="accept"
            checked={mode === "accept"}
            onChange={() => setMode("accept")}
            className="mt-1"
          />
          <span>
            <span style={{ color: "var(--shell-ink)" }}>
              Yes — I&rsquo;ll be there.
            </span>
            <span className="block text-xs" style={{ color: "var(--shell-muted)" }}>
              Marks you as a confirmed participant.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="response"
            value="decline_with_input"
            checked={mode === "decline_with_input"}
            onChange={() => setMode("decline_with_input")}
            className="mt-1"
          />
          <span>
            <span style={{ color: "var(--shell-ink)" }}>
              Can&rsquo;t attend — here&rsquo;s what to consider.
            </span>
            <span className="block text-xs" style={{ color: "var(--shell-muted)" }}>
              Written input is required when declining.
            </span>
          </span>
        </label>
      </div>

      {mode === "decline_with_input" ? (
        <div className="mt-4">
          <label
            htmlFor="writtenInput"
            className="text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Written input for the team
          </label>
          <textarea
            id="writtenInput"
            name="writtenInput"
            required
            minLength={1}
            rows={4}
            className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
            placeholder="What you'd say if you were in the room — observations, concerns, recommendations."
          />
        </div>
      ) : null}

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
          disabled={pending || mode === null}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Send response"}
        </button>
      </div>
    </form>
  );
}
