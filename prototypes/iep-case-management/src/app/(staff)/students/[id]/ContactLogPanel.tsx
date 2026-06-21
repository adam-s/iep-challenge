"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export type ContactLogEntry = {
  id: string;
  sentAt: string;
  contactMode: string | null;
  outcome: string | null;
  body: string;
  senderName: string | null;
  contactName: string | null;
  contactRelationship: string | null;
};

const MODE_LABEL: Record<string, string> = {
  call: "Phone call",
  email: "Email",
  visit: "In-person",
  voicemail: "Voicemail",
};

/**
 * Cluster 13 — family-contact log panel. Inline (no modal) per the
 * paradigm: a contact entry is short text + one verb. Existing entries
 * are immutable; CM can append a follow-up if details change.
 */
export function ContactLogPanel({
  studentId,
  entries,
}: {
  studentId: string;
  entries: ContactLogEntry[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactRelationship, setContactRelationship] = useState("");
  const [mode, setMode] = useState<"call" | "email" | "visit" | "voicemail">(
    "call",
  );
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState("");

  function submit() {
    setError(null);
    if (contactName.trim().length < 1) {
      setError("Who did you speak with?");
      return;
    }
    if (summary.trim().length < 3) {
      setError("Add a short summary of the conversation.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/students/${studentId}/contact-log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contactName: contactName.trim(),
          contactRelationship: contactRelationship.trim() || undefined,
          mode,
          summary: summary.trim(),
          outcome: outcome.trim() || undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to log");
        return;
      }
      setContactName("");
      setContactRelationship("");
      setSummary("");
      setOutcome("");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <section
      aria-label="Family contact log"
      className="rounded-lg border border-border-hairline bg-bg-surface"
    >
      <header className="flex items-baseline justify-between border-b border-border-hairline px-4 py-3">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Family contact log
        </h2>
        {!open ? (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Log a contact
          </Button>
        ) : null}
      </header>

      {open ? (
        <div className="space-y-2 border-b border-border-hairline px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              autoFocus
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Who did you speak with?"
              className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
            <input
              value={contactRelationship}
              onChange={(e) => setContactRelationship(e.target.value)}
              placeholder="Relationship (e.g., mother)"
              className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
          </div>
          <select
            value={mode}
            onChange={(e) =>
              setMode(e.target.value as "call" | "email" | "visit" | "voicemail")
            }
            className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
          >
            <option value="call">Phone call</option>
            <option value="email">Email</option>
            <option value="visit">In-person visit</option>
            <option value="voicemail">Voicemail (no answer)</option>
          </select>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="What did you discuss?"
            rows={3}
            maxLength={4000}
            className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
          />
          <textarea
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            placeholder="Outcome / next step (optional)"
            rows={2}
            maxLength={2000}
            className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
          />
          {error ? (
            <p className="text-label text-status-overdue-fg">{error}</p>
          ) : null}
          <div className="flex gap-2">
            <Button onClick={submit} disabled={pending} size="sm">
              {pending ? "Saving…" : "Save entry"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <p className="px-4 py-4 text-label text-fg-muted">
          No family contact logged for this student yet.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {entries.map((e) => (
            <li key={e.id} className="px-4 py-3">
              <div className="flex items-baseline gap-2 text-label text-fg-default">
                <span className="font-medium">
                  {MODE_LABEL[e.contactMode ?? ""] ?? "Contact"} ·{" "}
                  {e.contactName ?? "—"}
                </span>
                {e.contactRelationship ? (
                  <span className="text-fg-muted">
                    ({e.contactRelationship})
                  </span>
                ) : null}
                <span className="ml-auto font-numeric text-micro text-fg-subtle">
                  {new Date(e.sentAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-line text-label text-fg-default">
                {e.body}
              </p>
              {e.outcome ? (
                <p className="mt-1 text-label text-fg-muted">
                  <span className="uppercase tracking-wide">Outcome:</span>{" "}
                  {e.outcome}
                </p>
              ) : null}
              {e.senderName ? (
                <p className="mt-1 text-micro text-fg-subtle">
                  Logged by {e.senderName}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
