"use client";

import { DisclosureCard } from "@iep/ui";
import { CheckCircle2, MinusCircle, PenLine, XCircle } from "lucide-react";
import { useActionState } from "react";
import {
  signAgreementAction,
  type SignActionState,
} from "./actions";

// OBL-035 + OBL-037 — per-member signature ceremony. The signature is
// attendance only (OBL-035); the agreement posture is a separate field
// that drives downstream branches (a signed "disagree" blocks finalize
// per OBL-038, forcing OBL-019 recess). The UI must visually separate
// the two events.

export interface SignatureRow {
  personId: string;
  displayName: string;
  requiredRoleLabel: string;
  signedAt?: string;
  agreement?: "agree" | "disagree" | "agree_with_exceptions";
  /** When true, this row matches the acting persona — surface the
   * sign-yourself controls. */
  isMe: boolean;
}

interface SignaturePanelProps {
  iepVersionId: string;
  meetingId: string;
  rows: SignatureRow[];
}

export function SignaturePanel({
  iepVersionId,
  meetingId,
  rows,
}: SignaturePanelProps) {
  const signedCount = rows.filter((r) => r.signedAt).length;
  return (
    <section
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <PenLine size={11} strokeWidth={1.75} />
          Signature ceremony
        </div>
        <span
          className="rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
          style={{
            background: signedCount === rows.length ? "#eaf7f0" : "#fbf3e0",
            color: signedCount === rows.length ? "#1f6b3a" : "#7a5a17",
          }}
        >
          {signedCount}/{rows.length} signed
        </span>
      </div>

      <div className="mt-3">
        <DisclosureCard
          audience="staff"
          headline="Signature records attendance, not agreement."
          summary={
            <>
              Each required member signs separately. A signed{" "}
              <em>disagree</em> on any required role blocks finalize and
              triggers the 10-school-day recess.
            </>
          }
          citation={{
            ref: "19 TAC §89.1055(p)(1) · OBL-035 / OBL-037 / OBL-038 / OBL-019",
            text: 'When mutual agreement about all required elements of the IEP is not achieved, the parent who disagrees must be offered a single opportunity to recess and reconvene the ARD committee meeting. The period of time for reconvening the ARD committee meeting must not exceed ten school days, unless the parties mutually agree otherwise. … The opportunity to recess and reconvene is not required when the student\'s presence on the campus presents a danger of physical harm to the student or others or when the student has committed an expellable offense or an offense that may lead to a placement in a disciplinary alternative education program.',
          }}
        />
      </div>

      <ul
        className="mt-4 divide-y rounded-md border"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {rows.map((r) => (
          <SignatureRowItem
            key={r.personId}
            row={r}
            iepVersionId={iepVersionId}
            meetingId={meetingId}
          />
        ))}
      </ul>
    </section>
  );
}

function SignatureRowItem({
  row,
  iepVersionId,
  meetingId,
}: {
  row: SignatureRow;
  iepVersionId: string;
  meetingId: string;
}) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span
              className="text-sm font-medium"
              style={{ color: "var(--shell-ink)" }}
            >
              {row.displayName}
            </span>
            {row.isMe && (
              <span
                className="text-[10px] uppercase tracking-[0.06em]"
                style={{ color: "var(--shell-accent)" }}
              >
                · you
              </span>
            )}
          </div>
          <div
            className="text-[11px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {row.requiredRoleLabel}
          </div>
        </div>
        <SignatureStatus row={row} />
      </div>
      {row.isMe && !row.agreement ? (
        <SelfSignControls
          iepVersionId={iepVersionId}
          meetingId={meetingId}
        />
      ) : null}
    </li>
  );
}

function SignatureStatus({ row }: { row: SignatureRow }) {
  if (!row.signedAt) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ background: "#fbf3e0", color: "#7a5a17" }}
      >
        Not signed
      </span>
    );
  }
  // Meeting may have advanced past reconciled, stamping signatureAt on
  // every participant even before each recorded their agreement posture.
  // Surface "agreement pending" honestly so the case manager / member
  // sees what's missing for the recordingGate.
  if (!row.agreement) {
    return (
      <div className="flex items-center gap-3">
        <span
          className="font-mono text-[11px] tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          ✎ {row.signedAt.slice(0, 10)}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ background: "#fbf3e0", color: "#7a5a17" }}
        >
          Agreement pending
        </span>
      </div>
    );
  }
  const agreementColor = postureColor(row.agreement);
  return (
    <div className="flex items-center gap-3">
      <span
        className="font-mono text-[11px] tabular-nums"
        style={{ color: "var(--shell-muted)" }}
      >
        ✎ {row.signedAt.slice(0, 10)}
      </span>
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{
          background: agreementColor.bg,
          color: agreementColor.fg,
        }}
      >
        {agreementColor.icon}
        {postureLabel(row.agreement)}
      </span>
    </div>
  );
}

function postureColor(
  posture: SignatureRow["agreement"],
): { bg: string; fg: string; icon: React.ReactNode } {
  switch (posture) {
    case "agree":
      return {
        bg: "#eaf7f0",
        fg: "#1f6b3a",
        icon: <CheckCircle2 size={11} strokeWidth={2} />,
      };
    case "disagree":
      return {
        bg: "#fdecea",
        fg: "#a8362f",
        icon: <XCircle size={11} strokeWidth={2} />,
      };
    case "agree_with_exceptions":
      return {
        bg: "#fbf3e0",
        fg: "#7a5a17",
        icon: <MinusCircle size={11} strokeWidth={2} />,
      };
    default:
      return {
        bg: "#f0f0f3",
        fg: "var(--shell-muted)" as string,
        icon: null,
      };
  }
}

function postureLabel(posture: SignatureRow["agreement"]): string {
  switch (posture) {
    case "agree":
      return "Agree";
    case "disagree":
      return "Disagree";
    case "agree_with_exceptions":
      return "Agree w/ exceptions";
    default:
      return "—";
  }
}

function SelfSignControls({
  iepVersionId,
  meetingId,
}: {
  iepVersionId: string;
  meetingId: string;
}) {
  return (
    <div
      className="mt-3 grid grid-cols-1 gap-2 rounded-md border p-3 md:grid-cols-3"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <SignButton
        iepVersionId={iepVersionId}
        meetingId={meetingId}
        agreement="agree"
        label="Sign + agree"
        tone="agree"
      />
      <SignButton
        iepVersionId={iepVersionId}
        meetingId={meetingId}
        agreement="agree_with_exceptions"
        label="Sign + agree w/ exceptions"
        tone="caution"
      />
      <SignButton
        iepVersionId={iepVersionId}
        meetingId={meetingId}
        agreement="disagree"
        label="Sign + disagree"
        tone="disagree"
      />
    </div>
  );
}

function SignButton({
  iepVersionId,
  meetingId,
  agreement,
  label,
  tone,
}: {
  iepVersionId: string;
  meetingId: string;
  agreement: "agree" | "disagree" | "agree_with_exceptions";
  label: string;
  tone: "agree" | "caution" | "disagree";
}) {
  const bound = signAgreementAction.bind(
    null,
    iepVersionId,
    meetingId,
    agreement,
  );
  const [state, formAction, pending] = useActionState<SignActionState>(
    bound,
    undefined,
  );
  const palette =
    tone === "agree"
      ? { bg: "#eaf7f0", fg: "#1f6b3a" }
      : tone === "disagree"
        ? { bg: "#fdecea", fg: "#a8362f" }
        : { bg: "#fbf3e0", fg: "#7a5a17" };

  return (
    <form action={formAction}>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        style={{
          background: palette.bg,
          color: palette.fg,
        }}
      >
        {pending ? "Signing…" : label}
      </button>
      {state && !state.ok ? (
        <p
          className="mt-1 text-[11px]"
          style={{ color: "#a13434" }}
        >
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
