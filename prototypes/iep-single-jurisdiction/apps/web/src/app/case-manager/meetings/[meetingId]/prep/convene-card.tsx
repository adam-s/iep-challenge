"use client";

import { DisclosureCard } from "@iep/ui";
import { useActionState } from "react";
import {
  conveneMeetingAction,
  type PrepActionState,
} from "./actions";

// notice_pending convene CTA, gated on quorum. The ARD machine rejects
// \`convene_meeting\` until every required role has an attended-or-excused
// participant (machine.ts quorumGate). The card surfaces the gap count
// so Casey knows exactly what's missing before she clicks.

interface ConveneCardProps {
  iepVersionId: string;
  meetingId: string;
  quorumMet: boolean;
  missingCount: number;
}

export function ConveneCard({
  iepVersionId,
  meetingId,
  quorumMet,
  missingCount,
}: ConveneCardProps) {
  const bound = conveneMeetingAction.bind(null, iepVersionId, meetingId);
  const [state, formAction, pending] = useActionState<PrepActionState>(
    bound,
    undefined,
  );

  return (
    <form
      action={formAction}
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Next step · Convene the meeting
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        Convene the meeting
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Marks the meeting as in session. Every required role must have
        an attended participant or a valid written excusal on file —
        otherwise the convene event is refused.
      </p>

      <div className="mt-3">
        <DisclosureCard
          audience="staff"
          headline="Who must attend an IEP meeting"
          citation={{
            ref: "34 CFR §300.321",
            text: "The public agency must ensure that the IEP Team for each child with a disability includes— (i) The parents of the child; (ii) Not less than one regular education teacher of the child (if the child is, or may be, participating in the regular education environment); (iii) Not less than one special education teacher of the child, or where appropriate, not less than one special education provider of the child; (iv) A representative of the public agency …; (v) An individual who can interpret the instructional implications of evaluation results …; (vi) At the discretion of the parent or the agency, other individuals who have knowledge or special expertise regarding the child …; and (vii) Whenever appropriate, the child with a disability. … A member of the IEP Team … is not required to attend an IEP Team meeting, in whole or in part, if the parent of a child with a disability and the public agency agree, in writing, that the attendance of the member is not necessary because the member's area of the curriculum or related services is not being modified or discussed in the meeting.",
          }}
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            {state.error}
          </span>
        ) : !quorumMet ? (
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ background: "#fbf3e0", color: "#7a5a17" }}
          >
            Quorum not met · {missingCount} role
            {missingCount === 1 ? "" : "s"} missing
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ background: "#eaf7f0", color: "#1f6b3a" }}
          >
            ✓ Quorum met
          </span>
        )}
        <button
          type="submit"
          disabled={pending || !quorumMet}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Convening…" : "Convene meeting"}
        </button>
      </div>
    </form>
  );
}
