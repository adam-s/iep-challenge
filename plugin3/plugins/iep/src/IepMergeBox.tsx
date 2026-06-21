/**
 * IepMergeBox — the IEP-as-pull-request "merge box": the readiness checklist
 * (what must happen for this IEP to take effect — server-derived, rendered
 * verbatim), the signature roster, and the §300.321(a)(4) sign action (accept /
 * accept-with-exceptions / decline IS the signature posture). Contributed below
 * the conversation; it learns WHICH IEP from the thread context
 * (useThreadDocumentId — the IEP id is the thread root). The sign control
 * appears only while the signing window is open (ARD adjourned) AND the current
 * persona has an unsigned slot — the backend enforces the same gate.
 *
 * Status is icon + text, never color alone (brand a11y).
 */
import { useState } from "react";
import { Button, Card, Label, RadioGroup, RadioGroupItem, StatusPill } from "@keystone/ui";
import { Check, Circle, CircleSlash, Clock } from "lucide-react";
import { useThreadDocumentId } from "@keystone/plugin-messages";
import { useIdentity } from "@keystone/frontend-plugin-api";
import type { ReadinessGate } from "@keystone/plugin-iep-common";
import { useIep, type SignaturePosture } from "./useIep.js";
import { humanRole, POSTURE_LABEL, SignatureRow } from "./signatures.js";

/** "a", "b", "c" → "a, b & c" — the awaiting-signatures headline reads naturally. */
function joinRoles(roles: readonly string[]): string {
  if (roles.length <= 1) return roles[0] ?? "";
  return `${roles.slice(0, -1).join(", ")} & ${roles[roles.length - 1]}`;
}

/** One readiness gate row — icon + label + plain-language status, never color alone. */
function GateRow({ gate }: { readonly gate: ReadinessGate }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {gate.satisfied ? (
        <Check className="size-4 shrink-0 text-success" aria-hidden />
      ) : (
        <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className={gate.satisfied ? "text-muted-foreground" : "font-medium text-foreground"}>{gate.label}</span>
      {gate.detail !== undefined ? <span className="text-muted-foreground">— {gate.detail}</span> : null}
    </li>
  );
}

export function IepMergeBox() {
  const iepId = useThreadDocumentId();
  const me = useIdentity();
  const { iep, sign, revoke } = useIep(iepId);
  const [posture, setPosture] = useState<SignaturePosture>("agree");

  if (iep.isPending || iep.isError) return null; // the conversation already shows load/error state
  const { signatures, allSigned, signingOpen, readiness, state } = iep.data;

  const pendingRoles = signatures.filter((s) => s.signedAt === null).map((s) => humanRole(s.role));
  const staleRoles = signatures.filter((s) => s.stale).map((s) => humanRole(s.role));
  // Signable: never signed, withdrawn (open again), or stale (covers a superseded version).
  const mySlot = signatures.find((s) => s.partyId === me.id && (s.signedAt === null || s.stale));
  const canSign = signingOpen && mySlot !== undefined;
  // Withdrawable: the caller's own current, validly-signed slot — ONLY while
  // the signing window is open. Once the IEP executed, the record is sealed
  // (the backend enforces the same rule); the remedy is an amendment.
  const mySigned = signingOpen ? signatures.find((s) => s.partyId === me.id && s.signedAt !== null && !s.stale) : undefined;
  const metCount = readiness.gates.filter((g) => g.satisfied).length;

  // The state headline — GitHub's "Changes approved" / "Review required" strip.
  // Terminal outcomes (the §300.300 response) key off the DOCUMENT state; the
  // in-flight ladder below keys off the roster.
  const declined = state === "rejected";
  const headline = declined
    ? "The family declined this IEP."
    : state === "active_with_exceptions"
      ? "This IEP is in effect — with noted exceptions."
      : allSigned
        ? "This IEP is in effect."
        : pendingRoles.length > 0
          ? `Awaiting the ${joinRoles(pendingRoles)} signature${pendingRoles.length > 1 ? "s" : ""}.`
          : staleRoles.length > 0
            ? `The ${joinRoles(staleRoles)} signature${staleRoles.length > 1 ? "s" : ""} cover an earlier version — signing again is needed.`
            : signingOpen
              ? "Open for signatures."
              : "Not in a signing window yet.";

  return (
    <Card className="grid gap-3 p-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-foreground">Sign-off</span>
        <StatusPill tone={declined ? "danger" : allSigned ? "success" : "neutral"}>
          {declined
            ? "Declined"
            : state === "active_with_exceptions"
              ? "In effect — with exceptions"
              : allSigned
                ? "In effect"
                : `${metCount} of ${readiness.gates.length} requirements met`}
        </StatusPill>
      </div>

      {/* What must happen for this IEP to take effect — the server's gate list, verbatim. */}
      <ul className="grid gap-1.5">
        {readiness.gates.map((g) => (
          <GateRow key={g.id} gate={g} />
        ))}
      </ul>

      {signatures.length > 0 ? (
        <ul className="grid gap-2 border-t pt-3">
          {signatures.map((s) => (
            <SignatureRow key={`${s.partyId}:${s.role}`} sig={s} />
          ))}
        </ul>
      ) : null}

      <div className="grid gap-3 border-t pt-3">
        {/* the state headline — color reinforced by an icon + text, never color alone */}
        <p
          className={`flex items-center gap-2 text-sm font-medium ${
            declined ? "text-destructive" : allSigned ? "text-success" : "text-foreground"
          }`}
        >
          {declined ? (
            <CircleSlash className="size-4 shrink-0 text-destructive" aria-hidden />
          ) : allSigned ? (
            <Check className="size-4 shrink-0 text-success" aria-hidden />
          ) : (
            <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
          {headline}
        </p>

        {canSign ? (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              sign.mutate({ role: mySlot.role, posture });
            }}
          >
            <RadioGroup
              value={posture}
              onValueChange={(v) => setPosture(v as SignaturePosture)}
              className="flex flex-wrap gap-x-5 gap-y-2"
            >
              {(Object.keys(POSTURE_LABEL) as SignaturePosture[]).map((p) => (
                <div key={p} className="flex items-center gap-2">
                  <RadioGroupItem value={p} id={`posture-${p}`} />
                  <Label htmlFor={`posture-${p}`} className="text-sm font-normal">{POSTURE_LABEL[p]}</Label>
                </div>
              ))}
            </RadioGroup>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={sign.isPending}>
                Sign as {humanRole(mySlot.role)}
              </Button>
              {sign.isError ? <span className="text-sm text-destructive">Couldn’t record your signature.</span> : null}
            </div>
          </form>
        ) : null}

        {mySigned !== undefined ? (
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate({ role: mySigned.role })}>
              Withdraw my signature
            </Button>
            {revoke.isError ? <span className="text-sm text-destructive">Couldn’t withdraw your signature.</span> : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
