"use client";

import { useActionState } from "react";
import {
  signManifestationAction,
  type SignManifestationState,
} from "./actions";

interface SignFormProps {
  manifestationId: string;
}

export function SignForm({ manifestationId }: SignFormProps) {
  const bound = signManifestationAction.bind(null, manifestationId);
  const [state, formAction, pending] = useActionState<
    SignManifestationState,
    FormData
  >(bound, undefined);

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <fieldset>
        <legend
          className="text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Determination
        </legend>
        <div className="mt-3 space-y-3">
          <OutcomeRadio
            value="no_manifestation"
            label="No manifestation"
            description="The conduct was NOT a manifestation of the student's disability and was NOT the direct result of the district's failure to implement the IEP. Discipline proceeds under the same code-of-conduct consequences applied to peers without disabilities, with continued access to FAPE."
          />
          <OutcomeRadio
            value="yes_manifestation"
            label="Yes — manifestation"
            description="The conduct WAS a manifestation of the disability OR resulted directly from a failure to implement the IEP. The team must conduct a functional behavior assessment (FBA) and put a behavior intervention plan (BIP) in place — or review and modify the existing one — and return the student to the placement from which they were removed, unless a special circumstance applies."
          />
        </div>
      </fieldset>

      <div className="mt-5">
        <label htmlFor="rationale" className="block">
          <span
            className="text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Rationale
          </span>
          <textarea
            id="rationale"
            name="rationale"
            required
            minLength={20}
            maxLength={4000}
            rows={5}
            className="mt-1.5 w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
            placeholder="Summarize what the team reviewed and how they reached this determination. At least 20 characters."
          />
          <span
            className="mt-1 block text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            Describe the relationship between the conduct and the
            disability, and what the team found when reviewing how the IEP
            was implemented.
          </span>
        </label>
      </div>

      <fieldset className="mt-5">
        <legend
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Behavior-support follow-through
        </legend>
        <div className="mt-2 space-y-2 text-sm">
          <label
            className="flex items-start gap-2"
            style={{ color: "var(--shell-ink)" }}
          >
            <input
              type="checkbox"
              name="fbaConducted"
              value="true"
              className="mt-0.5"
            />
            <span>
              A functional behavior assessment (FBA) has been conducted —
              or is scheduled if one isn&rsquo;t already in place.
            </span>
          </label>
          <label
            className="flex items-start gap-2"
            style={{ color: "var(--shell-ink)" }}
          >
            <input
              type="checkbox"
              name="bipReviewed"
              value="true"
              className="mt-0.5"
            />
            <span>
              The behavior intervention plan (BIP) has been reviewed and
              modified as needed.
            </span>
          </label>
        </div>
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-3">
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
          {pending ? "Saving…" : "Sign determination"}
        </button>
      </div>
    </form>
  );
}

function OutcomeRadio({
  value,
  label,
  description,
}: {
  value: string;
  label: string;
  description: string;
}) {
  return (
    <label
      className="flex cursor-pointer items-start gap-3 rounded-md border p-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <input
        type="radio"
        name="outcome"
        value={value}
        required
        className="mt-1"
      />
      <span>
        <span
          className="block text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {label}
        </span>
        <span
          className="mt-1 block text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {description}
        </span>
      </span>
    </label>
  );
}
