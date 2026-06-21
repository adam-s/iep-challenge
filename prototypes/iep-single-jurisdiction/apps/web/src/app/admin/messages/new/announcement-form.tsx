"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState, useMemo, useState } from "react";
import {
  sendAnnouncementAction,
  type SendAnnouncementState,
} from "./send-action";

// Multi-checkbox audience picker + subject + body. The picker is
// client-side React state so the admin can toggle cohorts before
// hitting Send; the selection serializes through a hidden
// `audienceKindsJson` input the server action reads. Subject is
// optional (the schema doesn't carry a column for it — the action
// prepends "Subject: …\n\n" onto the body so the recipient sees the
// subject as the first line); body is required and bounded by the
// 4000-char floor the message-sent schema enforces.
//
// The picker's choice set is intentionally narrower than the full
// PersonaKind union — the audit-only "auditor" and the bootstrap-only
// "administrator" cohort don't belong on a district-wide announcement
// (auditors are read-only by convention; an admin sending to other
// admins should use a staff_thread, not a district_announcement).

const AUDIENCE_KIND_OPTIONS = [
  {
    value: "guardian",
    label: "Guardians",
    hint: "Every parent or surrogate with an active GUARDIAN_OF edge.",
  },
  {
    value: "teacher",
    label: "Teachers",
    hint: "Every active teacher persona in the directory.",
  },
  {
    value: "specialist",
    label: "Specialists",
    hint: "Every active specialist persona in the directory.",
  },
  {
    value: "case_manager",
    label: "Case managers",
    hint: "Every active case-manager persona in the directory.",
  },
] as const;

type AudienceKind = (typeof AUDIENCE_KIND_OPTIONS)[number]["value"];

const SUBJECT_MAX = 200;
const BODY_MAX = 4000;

export function AnnouncementForm() {
  const [state, formAction, pending] = useActionState<
    SendAnnouncementState,
    FormData
  >(sendAnnouncementAction, undefined);

  const [selected, setSelected] = useState<Set<AudienceKind>>(new Set());
  const [body, setBody] = useState("");

  const audienceKindsJson = useMemo(
    () => JSON.stringify(Array.from(selected)),
    [selected],
  );

  function toggleKind(kind: AudienceKind) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  }

  const submitDisabled = pending || selected.size === 0 || body.trim().length === 0;

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <input
        type="hidden"
        name="audienceKindsJson"
        value={audienceKindsJson}
      />

      <SectionTitle>Audience</SectionTitle>
      <p
        className="-mt-1 mb-3 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        Pick one or more cohorts. The announcement reaches every active
        person of every selected kind.
      </p>
      <fieldset>
        <legend className="sr-only">Audience cohorts</legend>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {AUDIENCE_KIND_OPTIONS.map((opt) => {
            const checked = selected.has(opt.value);
            return (
              <li key={opt.value}>
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-md border bg-white px-3 py-2.5 text-sm"
                  style={{
                    borderColor: checked
                      ? "var(--shell-accent)"
                      : "var(--shell-hairline)",
                    background: checked ? "#fafaff" : "white",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleKind(opt.value)}
                    className="mt-0.5"
                    name={`audienceKind_${opt.value}`}
                  />
                  <div className="min-w-0">
                    <div
                      className="font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {opt.label}
                    </div>
                    <div
                      className="mt-0.5 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {opt.hint}
                    </div>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <Divider />

      <SectionTitle>Subject</SectionTitle>
      <Field label="Subject (optional)" htmlFor="subject">
        <input
          id="subject"
          name="subject"
          type="text"
          maxLength={SUBJECT_MAX}
          placeholder="Short line that opens the announcement"
          className={inputClass}
          style={inputStyle}
        />
      </Field>

      <Divider />

      <SectionTitle>Message body</SectionTitle>
      <Field
        label="Body"
        htmlFor="body"
        hint={`Required. ${BODY_MAX.toLocaleString()} characters max — every message lands in the audit log on send.`}
      >
        <textarea
          id="body"
          name="body"
          required
          minLength={1}
          maxLength={BODY_MAX}
          rows={8}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="The announcement text recipients will see."
          className={inputClass}
          style={inputStyle}
        />
      </Field>

      <div
        className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={submitDisabled}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Sending…" : "Send announcement"}
        </button>
      </div>
    </form>
  );
}

const inputClass = "w-full rounded-md border bg-white px-3 py-1.5 text-sm";
const inputStyle = {
  borderColor: "var(--shell-hairline)",
  color: "var(--shell-ink)",
} as const;

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5">
      <span
        className="text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      {children}
      {hint ? (
        <span
          className="text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em]"
      style={{ color: "var(--shell-accent)" }}
    >
      {children}
    </h3>
  );
}

function Divider() {
  return (
    <hr
      className="my-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    />
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: SendAnnouncementState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Sending…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) return <SavedIndicator label="Sent." />;
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn't send: {state.error}
    </span>
  );
}
