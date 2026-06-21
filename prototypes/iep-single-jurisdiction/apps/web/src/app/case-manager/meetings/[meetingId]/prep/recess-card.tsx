"use client";

import { DisclosureCard } from "@iep/ui";
import { CalendarClock, ShieldAlert } from "lucide-react";
import { useActionState, useState } from "react";
import {
  reconveneAction,
  startRecessAction,
  type RecessActionState,
} from "./actions";

interface RecessCardProps {
  iepVersionId: string;
  meetingId: string;
  /** in_meeting → "start recess" affordance; recess_pending → "reconvene". */
  mode: "in_meeting" | "recess_pending";
  /** Carve-outs from §89.1055(p)(1) — block recess if either is true. */
  carveOuts: { activePhysicalDanger: boolean; expellableOffense: boolean };
  /** Set when mode === "recess_pending". ISO instants. */
  recess: {
    startedAt?: string;
    endsAt?: string;
  };
}

// OBL-019 / 19 TAC §89.1050(g) — 10-school-day recess on parent
// disagreement with required elements. Two faces:
//   - in_meeting: capture statement of disagreement → start the clock
//   - recess_pending: show countdown + reconvene affordance
// The carve-outs (active physical danger, expellable offense) suppress
// the start-recess button when either is set on the ARD context; the
// machine guard refuses the transition there too.

export function RecessCard({
  iepVersionId,
  meetingId,
  mode,
  carveOuts,
  recess,
}: RecessCardProps) {
  if (mode === "recess_pending") {
    return (
      <ReconvenePanel
        iepVersionId={iepVersionId}
        meetingId={meetingId}
        startedAt={recess.startedAt}
        endsAt={recess.endsAt}
      />
    );
  }
  return (
    <StartRecessPanel
      iepVersionId={iepVersionId}
      meetingId={meetingId}
      carveOuts={carveOuts}
    />
  );
}

function StartRecessPanel({
  iepVersionId,
  meetingId,
  carveOuts,
}: {
  iepVersionId: string;
  meetingId: string;
  carveOuts: { activePhysicalDanger: boolean; expellableOffense: boolean };
}) {
  const blocked =
    carveOuts.activePhysicalDanger || carveOuts.expellableOffense;
  const bound = startRecessAction.bind(null, iepVersionId, meetingId);
  const [state, formAction, pending] = useActionState<
    RecessActionState,
    FormData
  >(bound, undefined);
  const [open, setOpen] = useState(false);

  return (
    <section
      className="mt-6 rounded-lg border p-5"
      style={{
        borderColor: "rgba(122,90,23,0.32)",
        background: "#fdfaf3",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "#7a5a17" }}
      >
        <CalendarClock size={11} strokeWidth={1.75} />
        10-school-day recess
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        Did the team fail to reach consensus?
      </h3>
      <p
        className="mt-1 max-w-prose text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        When a parent disagrees with required elements of the plan and
        asks for a recess, the team adjourns for up to 10 school days
        and reconvenes. Record the statement of disagreement here; the
        system computes the reconvene-by date from the district
        calendar.
      </p>

      <div className="mt-3">
        <DisclosureCard
          audience="staff"
          headline="When the team must offer a recess"
          citation={{
            ref: "19 TAC §89.1050(g) · OBL-019",
            text: "19 TAC §89.1050(g) — when a parent disagrees with required elements of the IEP and asks for a recess, the team must adjourn for up to 10 school days and reconvene. Record the statement of disagreement here; the system computes the reconvene-by date from the district calendar.",
          }}
        />
      </div>

      {blocked && (
        <div
          className="mt-3 flex items-start gap-2 rounded-md border bg-white p-3"
          style={{ borderColor: "rgba(168,54,47,0.32)" }}
        >
          <ShieldAlert
            size={14}
            strokeWidth={1.75}
            style={{ color: "#a8362f", marginTop: 2 }}
          />
          <div className="text-xs" style={{ color: "var(--shell-ink)" }}>
            <span style={{ color: "#a8362f", fontWeight: 600 }}>
              Recess is unavailable for this meeting.
            </span>{" "}
            <br />A safety carve-out is set in context
            {carveOuts.activePhysicalDanger
              ? " (active physical danger)"
              : ""}
            {carveOuts.activePhysicalDanger && carveOuts.expellableOffense
              ? " +"
              : ""}
            {carveOuts.expellableOffense ? " (expellable offense)" : ""}.
            The team must proceed without a recess.
          </div>
        </div>
      )}

      {open && !blocked ? (
        <form
          action={formAction}
          className="mt-4 rounded-md border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <label
            htmlFor={`dissentReason-${meetingId}`}
            className="flex flex-col gap-1.5"
          >
            <span
              className="text-[11px] font-medium uppercase tracking-[0.06em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Statement of disagreement
            </span>
            <textarea
              id={`dissentReason-${meetingId}`}
              name="dissentReason"
              rows={4}
              required
              maxLength={4000}
              placeholder="Summarize what the parent disagrees with — services, placement, goals, or other required elements."
              className="w-full rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-ink)",
              }}
            />
            <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
              This becomes part of the meeting record and the audit
              trail.
            </span>
          </label>

          <div className="mt-3 flex items-center justify-between gap-3">
            {state && !state.ok ? (
              <span
                className="text-xs font-medium"
                style={{ color: "#a13434" }}
              >
                {state.error}
              </span>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border bg-white px-3 py-1.5 text-xs"
                style={{
                  borderColor: "var(--shell-hairline)",
                  color: "var(--shell-muted)",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                style={{ background: "#7a5a17" }}
              >
                {pending ? "Starting recess…" : "Start 10-school-day recess"}
              </button>
            </div>
          </div>
        </form>
      ) : !blocked ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-md px-3 py-1.5 text-sm font-medium"
            style={{ background: "#fbf3e0", color: "#7a5a17" }}
          >
            Record dissent + start recess
          </button>
        </div>
      ) : null}
    </section>
  );
}

function ReconvenePanel({
  iepVersionId,
  meetingId,
  startedAt,
  endsAt,
}: {
  iepVersionId: string;
  meetingId: string;
  startedAt: string | undefined;
  endsAt: string | undefined;
}) {
  const bound = reconveneAction.bind(null, iepVersionId, meetingId);
  const [state, formAction, pending] = useActionState<RecessActionState>(
    bound,
    undefined,
  );

  const endsAtDate = endsAt ? new Date(endsAt) : null;
  const today = new Date();
  const dayDiff = endsAtDate
    ? Math.round(
        (endsAtDate.getTime() - today.getTime()) / 86_400_000,
      )
    : null;
  const overdue = dayDiff !== null && dayDiff < 0;

  return (
    <section
      className="mt-6 rounded-lg border p-5"
      style={{
        borderColor: overdue
          ? "rgba(168,54,47,0.32)"
          : "rgba(122,90,23,0.32)",
        background: overdue ? "#fdecea" : "#fdfaf3",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: overdue ? "#a8362f" : "#7a5a17" }}
      >
        <CalendarClock size={11} strokeWidth={1.75} />
        Recess in progress
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        {overdue
          ? "The recess window has elapsed."
          : "The team is on a 10-school-day recess."}
      </h3>
      <dl
        className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-2"
        style={{ color: "var(--shell-ink)" }}
      >
        <div>
          <dt
            className="text-[11px] uppercase tracking-[0.08em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Started
          </dt>
          <dd className="font-mono tabular-nums">
            {startedAt ? startedAt.slice(0, 10) : "—"}
          </dd>
        </div>
        <div>
          <dt
            className="text-[11px] uppercase tracking-[0.08em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Reconvene by
          </dt>
          <dd
            className="font-mono tabular-nums"
            style={{ color: overdue ? "#a8362f" : "var(--shell-ink)" }}
          >
            {endsAt ? endsAt.slice(0, 10) : "—"}
            {dayDiff !== null ? (
              <span
                className="ml-1 font-sans text-[10px] uppercase tracking-[0.06em]"
                style={{ color: overdue ? "#a8362f" : "#7a5a17" }}
              >
                {overdue ? `+${Math.abs(dayDiff)}d` : `in ${dayDiff}d`}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      <form action={formAction} className="mt-5 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Reconvening…" : "Reconvene the team"}
        </button>
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            Couldn&rsquo;t reconvene: {state.error}
          </span>
        ) : null}
      </form>
    </section>
  );
}
