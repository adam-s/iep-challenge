"use client";

import { useActionState } from "react";
import {
  sendTransferOfRightsAction,
  type SendTransferOfRightsState,
} from "./actions";

export interface RecipientRow {
  personId: string;
  name: string;
  email: string | null;
  alreadySent: boolean;
}

interface TransferOfRightsFormProps {
  studentId: string;
  iepVersionId: string;
  recipients: RecipientRow[];
}

export function TransferOfRightsForm({
  studentId,
  iepVersionId,
  recipients,
}: TransferOfRightsFormProps) {
  const bound = sendTransferOfRightsAction.bind(
    null,
    studentId,
    iepVersionId,
  );
  const [state, formAction, pending] = useActionState<
    SendTransferOfRightsState,
    FormData
  >(bound, undefined);

  const allSent = recipients.length > 0 && recipients.every((r) => r.alreadySent);
  const noRecipients = recipients.length === 0;

  return (
    <form action={formAction} className="space-y-6">
      <section
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <h3
          className="text-sm font-semibold"
          style={{ color: "var(--shell-ink)" }}
        >
          Recipients ({recipients.length})
        </h3>
        <p
          className="mt-1 text-[12px]"
          style={{ color: "var(--shell-muted)" }}
        >
          One notice per legal-party of record. Idempotent —
          already-delivered notices are skipped.
        </p>
        {noRecipients ? (
          <p
            className="mt-4 rounded-md border px-3 py-2 text-[12px]"
            style={{
              borderColor: "rgba(168,68,43,0.32)",
              background: "#fbeeea",
              color: "#7a2b18",
            }}
          >
            No legal parties on file. Add a guardian (or appoint a
            surrogate from /admin/surrogate) before sending the notice.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {recipients.map((r) => (
              <li
                key={r.personId}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <span>
                  <span style={{ color: "var(--shell-ink)" }}>{r.name}</span>
                  {r.email ? (
                    <span
                      className="ml-2 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {r.email}
                    </span>
                  ) : null}
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
                  style={{
                    background: r.alreadySent ? "#eaf7f0" : "#eef0fb",
                    color: r.alreadySent ? "#1f6b3a" : "var(--shell-accent)",
                  }}
                >
                  {r.alreadySent ? "Sent" : "Pending"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {state && !state.ok ? (
        <p
          className="rounded-md border px-3 py-2 text-[12px]"
          style={{
            borderColor: "rgba(168,68,43,0.32)",
            background: "#fbeeea",
            color: "#7a2b18",
          }}
        >
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p
          className="rounded-md border px-3 py-2 text-[12px]"
          style={{
            borderColor: "rgba(31,107,58,0.32)",
            background: "#eaf7f0",
            color: "#1f6b3a",
          }}
        >
          Sent {state.sentCount} notice
          {state.sentCount === 1 ? "" : "s"} at{" "}
          {new Date(state.at).toLocaleString()}.
        </p>
      ) : null}

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={noRecipients || allSent || pending}
          className="rounded-md px-4 py-2 text-sm font-medium"
          style={{
            background:
              noRecipients || allSent || pending
                ? "#e5e7ee"
                : "var(--shell-ink)",
            color:
              noRecipients || allSent || pending
                ? "var(--shell-muted)"
                : "white",
            cursor:
              noRecipients || allSent || pending
                ? "not-allowed"
                : "pointer",
          }}
        >
          {pending
            ? "Sending…"
            : allSent
              ? "Already sent to every legal party"
              : "Send transfer-of-rights notice →"}
        </button>
      </div>
    </form>
  );
}
