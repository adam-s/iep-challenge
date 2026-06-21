// Signatures section for an IEP document.
//
// Role copy (label + posture) is fetched from iepApi.signerRoleSpec
// — plugin-iep owns the §300.321 role concept. The "is this slot
// mine to sign" gate routes through accessControl.canPerform on the
// iep.sign policy — no hand-coded id-match.
//
// Per CLAUDE.md never-ship-a-binding-button rule: the verb of
// commitment (signing) lives on the surface that renders the body
// (the IEP document detail page itself). The signer is reading the
// §300.320 content above; the button below commits to it.

import type { ReactNode } from "react";
import type {
  AccessControlApi,
  AccessPrincipal,
  CanResult,
} from "@plugin/core";
import type { DocumentSignature } from "@plugin/document";
import type { IepApi } from "@plugin/plugin-iep";
import { Button, Eyebrow, Text, WorkspaceCard } from "@plugin/ui";
import type { DirectoryApi } from "@plugin/plugin-directory";
import { signIepAsRoleAction } from "./iepSignActions.js";

interface IepSignaturePanelProps {
  readonly documentId: string;
  readonly matterId: string;
  readonly signatures: readonly DocumentSignature[];
  readonly viewer: AccessPrincipal;
  readonly directory: DirectoryApi;
  readonly iepApi: IepApi;
  // Per-row decisions, pre-evaluated by the page via canPerform.
  // The panel is presentation only — no policy calls happen here.
  readonly signDecisions: ReadonlyMap<string, CanResult>;
  // True iff the matter's IEP-bearing workflow is in a state that
  // accepts signatures (adjourned_recording). When false, even a
  // viewer whose row decision is ok:true cannot sign — the team
  // is still drafting, or the IEP has already gone active. Hides
  // the sign form across the board in that case.
  readonly lifecycleAllowsSign: boolean;
}

// §300.321 — every signer captures one of three postures. Order
// matters: agree is the primary affordance; exceptions + disagree
// are secondary so a parent under pressure isn't visually nudged
// away from agreement.
const POSTURE_OPTIONS: ReadonlyArray<{
  readonly value: "agree" | "agree_with_exceptions" | "disagree";
  readonly label: string;
}> = [
  { value: "agree", label: "Sign — agree" },
  {
    value: "agree_with_exceptions",
    label: "Sign — agree with exceptions",
  },
  { value: "disagree", label: "Sign — disagree" },
];

const POSTURE_DISPLAY: Readonly<Record<string, string>> = {
  agree: "agreed",
  agree_with_exceptions: "agreed with exceptions",
  disagree: "disagreed",
};

function shortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function IepSignaturePanel(
  props: IepSignaturePanelProps,
): ReactNode {
  if (props.signatures.length === 0) return null;
  const signedCount = props.signatures.filter(
    (s) => s.signedAt !== null,
  ).length;
  return (
    <WorkspaceCard
      label={`Signatures · ${String(signedCount)} of ${String(props.signatures.length)}`}
    >
      <div
        data-component="iep-signature-panel"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        {props.signatures.map((sig) => {
          const party = props.directory.getById(sig.partyId);
          const name = party?.displayName ?? sig.partyId;
          const spec = props.iepApi.signerRoleSpec(sig.role);
          const signed = sig.signedAt !== null;
          const decision = props.signDecisions.get(sig.id);
          const canSign =
            !signed && decision?.ok === true && props.lifecycleAllowsSign;
          return (
            <div
              key={sig.id}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                padding: "12px 14px",
                background: signed
                  ? "var(--ui-canvas-soft)"
                  : canSign
                    ? "var(--ui-accent-soft, var(--ui-canvas-soft))"
                    : "var(--ui-surface)",
                border: `1px solid ${canSign ? "var(--ui-accent)" : "var(--ui-hairline-soft)"}`,
                borderRadius: 6,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: 8,
                }}
              >
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 2 }}
                >
                  <Text role="body-row" as="span">
                    {name}
                  </Text>
                  <Eyebrow tone="muted" as="span">
                    {spec.label}
                  </Eyebrow>
                </div>
                <Text
                  role="meta"
                  as="span"
                  {...(sig.posture === "disagree"
                    ? { color: "var(--ui-warn)" }
                    : {})}
                >
                  {signed
                    ? sig.posture !== null && POSTURE_DISPLAY[sig.posture] !== undefined
                      ? `Signed ${shortDate(sig.signedAt ?? "")} — ${POSTURE_DISPLAY[sig.posture]}`
                      : `Signed ${shortDate(sig.signedAt ?? "")}`
                    : "Waiting"}
                </Text>
              </div>
              {canSign && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    paddingTop: 4,
                  }}
                >
                  <Text role="meta" as="p">
                    {spec.posture}
                  </Text>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      justifyContent: "flex-end",
                    }}
                  >
                    {POSTURE_OPTIONS.map((p, idx) => (
                      <form key={p.value} action={signIepAsRoleAction}>
                        <input
                          type="hidden"
                          name="matterId"
                          value={props.matterId}
                        />
                        <input
                          type="hidden"
                          name="documentId"
                          value={props.documentId}
                        />
                        <input type="hidden" name="role" value={sig.role} />
                        <input
                          type="hidden"
                          name="partyId"
                          value={sig.partyId}
                        />
                        <input type="hidden" name="posture" value={p.value} />
                        <Button
                          type="submit"
                          variant={idx === 0 ? "primary" : "secondary"}
                          data-act={`iep.sign.${sig.role}.${p.value}`}
                        >
                          {p.label}
                        </Button>
                      </form>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </WorkspaceCard>
  );
}

// Helper for pages: evaluate canPerform("iep.sign", ...) for every
// signature row and return the map the panel consumes. Lives next to
// the panel so callers don't reimplement the loop.
export async function evaluateSignDecisions(
  accessControl: AccessControlApi,
  documentId: string,
  matterId: string,
  signatures: readonly DocumentSignature[],
  viewer: AccessPrincipal,
): Promise<ReadonlyMap<string, CanResult>> {
  const out = new Map<string, CanResult>();
  for (const sig of signatures) {
    if (sig.signedAt !== null) continue;
    const decision = await accessControl.canPerform(
      "iep.signAsRole",
      {
        documentId,
        matterId,
        role: sig.role,
        partyId: sig.partyId,
      },
      viewer,
    );
    out.set(sig.id, decision);
  }
  return out;
}
