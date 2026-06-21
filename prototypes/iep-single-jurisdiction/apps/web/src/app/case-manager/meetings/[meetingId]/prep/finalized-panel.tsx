// Distinct render for each `finalized.*` substate. The ARD machine
// models three finalized children (locked / amendment_drafting /
// amendment_signed) per 34 CFR §300.324(a)(4) and 19 TAC §89.1050(j);
// the prep page used to collapse all three into a single "calm panel"
// with no indication of which substate the case manager was looking
// at, no green-zone / red-zone scope guide, and no link to the
// amendment composer. This panel surfaces the substate, the scope
// gate (OBL-020 / amendmentScopeAllowed), and the verbatim regulation
// anchor.

import {
  AMENDMENT_FIELD_KINDS,
  type AmendmentFieldKind,
  fieldKindLabel,
  isGreenZone,
} from "@iep/domain/machines";
import { DisclosureCard } from "@iep/ui";
import { ArrowRight } from "lucide-react";

const AMENDMENT_REG_TEXT =
  "In making changes to a child's IEP after the annual IEP Team meeting for a school year, the parent of a child with a disability and the public agency may agree not to convene an IEP Team meeting for the purposes of making those changes, and instead may develop a written document to amend or modify the child's current IEP.";

const AMENDMENT_REG_REF = "34 CFR §300.324(a)(4) / OBL-020";

interface FinalizedPanelProps {
  studentId: string;
  finalizedAt?: string;
  amendmentDraftStartedAt?: string;
  amendmentSignedAt?: string;
  ardState:
    | "finalized.locked"
    | "finalized.amendment_drafting"
    | "finalized.amendment_signed";
}

export function FinalizedPanel({
  studentId,
  finalizedAt,
  amendmentDraftStartedAt,
  amendmentSignedAt,
  ardState,
}: FinalizedPanelProps) {
  if (ardState === "finalized.amendment_drafting") {
    return (
      <AmendmentDraftingPanel
        studentId={studentId}
        amendmentDraftStartedAt={amendmentDraftStartedAt}
      />
    );
  }
  if (ardState === "finalized.amendment_signed") {
    return (
      <AmendmentSignedPanel
        studentId={studentId}
        amendmentSignedAt={amendmentSignedAt}
      />
    );
  }
  return <LockedPanel studentId={studentId} finalizedAt={finalizedAt} />;
}

function LockedPanel({
  studentId,
  finalizedAt,
}: {
  studentId: string;
  finalizedAt?: string;
}) {
  const green: AmendmentFieldKind[] = AMENDMENT_FIELD_KINDS.filter((k) =>
    isGreenZone(k),
  );
  const red: AmendmentFieldKind[] = AMENDMENT_FIELD_KINDS.filter(
    (k) => !isGreenZone(k),
  );
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Finalized · locked
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        Plan is finalized and effective
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {finalizedAt
          ? `Recorded on ${formatLong(finalizedAt)}. `
          : ""}
        Changes to this plan now route through the amendment-without-meeting
        composer (green-zone fields) or a new ARD (red-zone fields).
      </p>

      <div className="mt-4">
        <a
          href={`/case-manager/students/${studentId}/amendments`}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Open amendments
          <ArrowRight size={13} strokeWidth={1.75} />
        </a>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <ScopeList
          tone="green"
          eyebrow="Green zone · no meeting required"
          title="Amend without an ARD"
          fields={green}
        />
        <ScopeList
          tone="red"
          eyebrow="Red zone · requires a new ARD"
          title="Convene the team"
          fields={red}
        />
      </div>

      <div className="mt-5">
        <DisclosureCard
          audience="staff"
          headline="Amendment-without-meeting is by mutual agreement."
          summary={
            <>
              Both parent and public agency must agree to make changes
              with a written document instead of a meeting. Without that
              agreement, an ARD is required.
            </>
          }
          citation={{
            ref: AMENDMENT_REG_REF,
            text: AMENDMENT_REG_TEXT,
          }}
        />
      </div>
    </section>
  );
}

function AmendmentDraftingPanel({
  studentId,
  amendmentDraftStartedAt,
}: {
  studentId: string;
  amendmentDraftStartedAt?: string;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Finalized · amendment in progress
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        Amendment in progress
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {amendmentDraftStartedAt
          ? `Drafted on ${formatLong(amendmentDraftStartedAt)}. `
          : ""}
        Parent and public agency are gathering sign-off. The plan stays
        on its current version until the amendment is signed; if either
        party revokes, the meeting is required.
      </p>

      <div className="mt-4">
        <a
          href={`/case-manager/students/${studentId}/amendments`}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Review amendment
          <ArrowRight size={13} strokeWidth={1.75} />
        </a>
      </div>

      <div className="mt-5">
        <DisclosureCard
          audience="staff"
          headline="Amendment-without-meeting is by mutual agreement."
          summary={
            <>
              Both parent and public agency must agree to make changes
              with a written document instead of a meeting. Without that
              agreement, an ARD is required.
            </>
          }
          citation={{
            ref: AMENDMENT_REG_REF,
            text: AMENDMENT_REG_TEXT,
          }}
        />
      </div>
    </section>
  );
}

function AmendmentSignedPanel({
  studentId,
  amendmentSignedAt,
}: {
  studentId: string;
  amendmentSignedAt?: string;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{
        borderColor: "rgba(31,107,58,0.32)",
        background: "#f5fbf7",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "#1f6b3a" }}
      >
        Finalized · amendment recorded
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "#1f6b3a" }}
      >
        Amendment recorded
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "#2c4634" }}
      >
        {amendmentSignedAt
          ? `Signed on ${formatLong(amendmentSignedAt)}. `
          : ""}
        The district distributes the revised IEP and notifies the
        committee. The plan returns to a locked state on the next
        snapshot.
      </p>

      <div className="mt-4">
        <a
          href={`/case-manager/students/${studentId}/amendments`}
          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{
            borderColor: "rgba(31,107,58,0.32)",
            background: "#ffffff",
            color: "#1f6b3a",
          }}
        >
          View amendment record
          <ArrowRight size={13} strokeWidth={1.75} />
        </a>
      </div>

      <div className="mt-5">
        <DisclosureCard
          audience="staff"
          headline="District distributes the revised IEP and notifies the committee."
          summary={
            <>
              The amendment is part of the active plan on signature. The
              district must distribute the revised IEP to every member of
              the IEP team and to the parent.
            </>
          }
          citation={{
            ref: "34 CFR §300.324(a)(4)(ii)",
            text: "If changes are made to the child's IEP in accordance with paragraph (a)(4)(i) of this section, the public agency must ensure that the child's IEP Team is informed of those changes.",
          }}
        />
      </div>
    </section>
  );
}

function ScopeList({
  tone,
  eyebrow,
  title,
  fields,
}: {
  tone: "green" | "red";
  eyebrow: string;
  title: string;
  fields: AmendmentFieldKind[];
}) {
  const palette =
    tone === "green"
      ? { bg: "#f5fbf7", border: "rgba(31,107,58,0.22)", fg: "#1f6b3a" }
      : { bg: "#fdf5f4", border: "rgba(168,54,47,0.22)", fg: "#a8362f" };
  return (
    <div
      className="rounded-md border p-4"
      style={{
        borderColor: palette.border,
        background: palette.bg,
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: palette.fg }}
      >
        {eyebrow}
      </div>
      <h4
        className="mt-1 text-sm font-semibold tracking-tight"
        style={{ color: "var(--shell-ink)" }}
      >
        {title}
      </h4>
      <ul
        className="mt-3 space-y-1.5 text-xs"
        style={{ color: "var(--shell-ink)" }}
      >
        {fields.map((k) => (
          <li key={k} className="flex items-start gap-1.5">
            <span
              aria-hidden
              className="mt-1 inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: palette.fg }}
            />
            <span>{fieldKindLabel(k)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatLong(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return at;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
