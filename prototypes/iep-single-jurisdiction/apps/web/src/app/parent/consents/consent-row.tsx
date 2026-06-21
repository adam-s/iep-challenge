"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  decideConsentAction,
  type ConsentDecisionState,
} from "./actions";

interface ConsentRowProps {
  id: string;
  title: string;
  detail: string;
  status: "requested" | "received" | "refused";
}

export function ConsentDecisionRow({
  id,
  title,
  detail,
  status,
}: ConsentRowProps) {
  const [state, formAction, pending] = useActionState<
    ConsentDecisionState,
    FormData
  >(decideConsentAction, undefined);

  // Once decided, fall back to a calm completion row.
  const settled = state?.ok || status !== "requested";

  return (
    <li
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
        {title}
      </div>
      <p
        className="mt-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {detail}
      </p>

      {settled ? (
        <SavedIndicator label="Decision recorded. Thank you." className="mt-4" />
      ) : (
        <form action={formAction} className="mt-4 flex items-center gap-2">
          <input type="hidden" name="consentId" value={id} />
          <button
            type="submit"
            name="decision"
            value="received"
            disabled={pending}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            style={{ background: "var(--shell-accent)" }}
          >
            {pending ? "Saving…" : "I give permission"}
          </button>
          <button
            type="submit"
            name="decision"
            value="refused"
            disabled={pending}
            className="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-50"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            No, not yet
          </button>
          {state && !state.ok ? (
            <span
              className="ml-2 text-xs font-medium"
              style={{ color: "#a13434" }}
            >
              Couldn&rsquo;t save: {state.error}
            </span>
          ) : null}
        </form>
      )}
    </li>
  );
}
