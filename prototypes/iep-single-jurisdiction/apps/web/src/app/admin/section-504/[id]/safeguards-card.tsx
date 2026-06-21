"use client";

import {
  SECTION_504_SAFEGUARDS_DELIVERY_METHODS,
  SECTION_504_SAFEGUARDS_MILESTONES,
  type Section504SafeguardsDelivery,
  type Section504SafeguardsMilestoneKey,
  type Section504SafeguardsState,
} from "@iep/domain/section504";
import { SavedIndicator } from "@iep/ui";
import { ShieldCheck } from "lucide-react";
import { useActionState, useState } from "react";
import {
  recordSafeguardsAction,
  type SafeguardsActionState,
} from "./actions";

// OBL-066 / 34 CFR §104.36 — per-milestone safeguards-notice ledger.
// Each milestone row shows its delivery (or "not yet"); the controls
// below the table record a new delivery for any milestone in one step.

interface SafeguardsCardProps {
  planId: string;
  initial: Section504SafeguardsState | null;
}

export function SafeguardsCard({ planId, initial }: SafeguardsCardProps) {
  const delivered = initial?.notices ?? {};
  const deliveredCount = SECTION_504_SAFEGUARDS_MILESTONES.filter(
    (m) => delivered[m.key as Section504SafeguardsMilestoneKey]?.deliveredAt,
  ).length;
  const total = SECTION_504_SAFEGUARDS_MILESTONES.length;

  return (
    <section
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <ShieldCheck size={11} strokeWidth={1.75} />
            OBL-066 · §104.36 procedural safeguards
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Safeguards-notice ledger.
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            The LEA must deliver written notice + the four §104.36
            safeguards (records access, impartial hearing, right to
            representation, review procedure) at every §504 decision.
            Record each delivery so the audit trail shows the notice
            preceded the decision, not after it.
          </p>
        </div>
        <span
          className="rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
          style={{
            background: deliveredCount === total ? "#eaf7f0" : "#fbf3e0",
            color: deliveredCount === total ? "#1f6b3a" : "#7a5a17",
          }}
        >
          {deliveredCount}/{total} delivered
        </span>
      </header>

      <ul
        className="mt-4 divide-y rounded-md border"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {SECTION_504_SAFEGUARDS_MILESTONES.map((m) => (
          <MilestoneRow
            key={m.key}
            milestoneKey={m.key as Section504SafeguardsMilestoneKey}
            label={m.label}
            helper={m.helper}
            delivery={delivered[m.key as Section504SafeguardsMilestoneKey]}
          />
        ))}
      </ul>

      <RecordForm planId={planId} />
    </section>
  );
}

function MilestoneRow({
  milestoneKey: _milestoneKey,
  label,
  helper,
  delivery,
}: {
  milestoneKey: Section504SafeguardsMilestoneKey;
  label: string;
  helper: string;
  delivery: Section504SafeguardsDelivery | undefined;
}) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline gap-4">
        <div className="min-w-0 flex-1">
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {label}
          </div>
          <p
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {helper}
          </p>
        </div>
        {delivery ? (
          <div className="flex flex-col items-end gap-0.5">
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
              style={{ background: "#eaf7f0", color: "#1f6b3a" }}
            >
              Delivered
            </span>
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: "var(--shell-muted)" }}
            >
              {delivery.deliveredAt.slice(0, 10)} · {humanizeMethod(delivery.deliveryMethod)}
            </span>
          </div>
        ) : (
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ background: "#fbf3e0", color: "#7a5a17" }}
          >
            Not delivered
          </span>
        )}
      </div>
    </li>
  );
}

function RecordForm({ planId }: { planId: string }) {
  const [state, formAction, pending] = useActionState<
    SafeguardsActionState,
    FormData
  >(recordSafeguardsAction, undefined);

  const [milestone, setMilestone] =
    useState<Section504SafeguardsMilestoneKey>(
      SECTION_504_SAFEGUARDS_MILESTONES[0].key as Section504SafeguardsMilestoneKey,
    );
  const [deliveredAt, setDeliveredAt] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [deliveryMethod, setDeliveryMethod] = useState<
    typeof SECTION_504_SAFEGUARDS_DELIVERY_METHODS[number]["key"]
  >("hand_delivered");
  const [notes, setNotes] = useState("");

  return (
    <form
      action={formAction}
      className="mt-4 grid grid-cols-1 gap-3 rounded-md border p-4 md:grid-cols-2"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <input type="hidden" name="planId" value={planId} />

      <label className="block">
        <span className="text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--shell-muted)" }}>
          Milestone
        </span>
        <select
          name="milestone"
          value={milestone}
          onChange={(e) =>
            setMilestone(e.target.value as Section504SafeguardsMilestoneKey)
          }
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          {SECTION_504_SAFEGUARDS_MILESTONES.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--shell-muted)" }}>
          Delivered on
        </span>
        <input
          name="deliveredAt"
          type="date"
          value={deliveredAt}
          onChange={(e) => setDeliveredAt(e.target.value)}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <label className="block">
        <span className="text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--shell-muted)" }}>
          Delivery method
        </span>
        <select
          name="deliveryMethod"
          value={deliveryMethod}
          onChange={(e) =>
            setDeliveryMethod(
              e.target.value as typeof SECTION_504_SAFEGUARDS_DELIVERY_METHODS[number]["key"],
            )
          }
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          {SECTION_504_SAFEGUARDS_DELIVERY_METHODS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--shell-muted)" }}>
          Notes (optional)
        </span>
        <input
          name="notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={200}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <div className="md:col-span-2 flex items-center justify-between gap-3">
        <Feedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Recording…" : "Record delivery"}
        </button>
      </div>
    </form>
  );
}

function Feedback({
  state,
  pending,
}: {
  state: SafeguardsActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Recording…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label={`${state.milestone} recorded.`} />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}

function humanizeMethod(method: string): string {
  return SECTION_504_SAFEGUARDS_DELIVERY_METHODS.find((m) => m.key === method)?.label ?? method;
}
