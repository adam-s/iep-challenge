/**
 * IepSidePanel — the conversation's right rail (GitHub's PR sidebar, kept lean):
 *   1. Your action — the sign control, shown ONLY when the current persona has a
 *      pending slot and the signing window is open (same gate the backend enforces);
 *   2. Participants — the matter TEAM (the collaborator roster, managed in
 *      Settings → Collaborators) UNION the §300.321 signers, so everyone on the
 *      case shows. Signing status (signed/pending/declined) is overlaid on those
 *      who must sign; a collaborator who isn't a signer just shows their role.
 * READ-ONLY: add/remove the team in Settings → Collaborators. Learns WHICH IEP
 * from the thread context. Composed only from @keystone/ui.
 */
import { useState } from "react";
import { Avatar, AvatarFallback, Button, Label, RadioGroup, RadioGroupItem, Section } from "@keystone/ui";
import { useThreadDocumentId } from "@keystone/plugin-messages";
import { useIdentity } from "@keystone/frontend-plugin-api";
import { PREDICATE_LABEL } from "@keystone/plugin-directory-common";
import type { IepCollaboratorView, IepSignatureView } from "@keystone/plugin-iep-common";
import { useIep, type SignaturePosture } from "./useIep.js";
import { humanRole, initials, POSTURE_LABEL, signatureStatus } from "./signatures.js";

/** One person on the case: their relationship (if a collaborator) and/or signing slot (if a signer). */
interface Participant {
  readonly personId: string;
  readonly predicate?: string;
  readonly signature?: IepSignatureView;
}

/** Union the team (edges) with the signers (signatures), keyed by person — neither is dropped. */
function buildParticipants(
  collaborators: readonly IepCollaboratorView[],
  signatures: readonly IepSignatureView[],
): Participant[] {
  const byId = new Map<string, { personId: string; predicate?: string; signature?: IepSignatureView }>();
  const entry = (id: string) => {
    let e = byId.get(id);
    if (e === undefined) {
      e = { personId: id };
      byId.set(id, e);
    }
    return e;
  };
  for (const c of collaborators) entry(c.personId).predicate = c.predicate;
  for (const s of signatures) entry(s.partyId).signature = s;
  return [...byId.values()];
}

function ParticipantRow({ p }: { readonly p: Participant }) {
  const rel =
    p.predicate !== undefined
      ? PREDICATE_LABEL[p.predicate] ?? p.predicate
      : p.signature !== undefined
        ? humanRole(p.signature.role)
        : undefined;
  const st = p.signature !== undefined ? signatureStatus(p.signature) : undefined;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <Avatar className="size-6"><AvatarFallback className="text-[10px]">{initials(p.personId)}</AvatarFallback></Avatar>
        <span className="truncate text-foreground">
          <span className="font-medium">{p.personId}</span>
          {rel !== undefined ? <span className="text-muted-foreground"> · {rel}</span> : null}
        </span>
      </span>
      {st !== undefined ? (
        <span className={`flex shrink-0 items-center gap-1 font-medium ${st.cls}`}>
          <st.Icon className="size-3.5 shrink-0" aria-hidden />
          {st.label}
          {/* The IEP version this signature covers (slice d) — matches the Sign-off rows. */}
          {p.signature?.signedAt != null && p.signature.signedVersionN !== null ? (
            <span className="font-mono text-xs font-normal text-muted-foreground"> · v{p.signature.signedVersionN}</span>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}

export function IepSidePanel() {
  const iepId = useThreadDocumentId();
  const me = useIdentity();
  const { iep, sign } = useIep(iepId);
  const [posture, setPosture] = useState<SignaturePosture>("agree");

  if (iep.isPending || iep.isError) return null;
  const { signatures, collaborators, signingOpen } = iep.data;
  const participants = buildParticipants(collaborators, signatures);
  if (participants.length === 0) return null; // nobody on the case yet

  const mySlot = signatures.find((s) => s.partyId === me.id && s.signedAt === null);
  const canSign = signingOpen && mySlot !== undefined;

  return (
    <div className="grid gap-4">
      {canSign ? (
        <Section label="Your action">
          <RadioGroup value={posture} onValueChange={(v) => setPosture(v as SignaturePosture)} className="grid gap-1.5">
            {(Object.keys(POSTURE_LABEL) as SignaturePosture[]).map((p) => (
              <div key={p} className="flex items-center gap-2">
                <RadioGroupItem value={p} id={`sp-${p}`} />
                <Label htmlFor={`sp-${p}`} className="text-sm font-normal">{POSTURE_LABEL[p]}</Label>
              </div>
            ))}
          </RadioGroup>
          <Button className="mt-1 w-full" disabled={sign.isPending} onClick={() => sign.mutate({ role: mySlot.role, posture })}>
            Sign as {humanRole(mySlot.role)}
          </Button>
          {sign.isError ? <p className="text-sm text-destructive">Couldn’t record your signature.</p> : null}
        </Section>
      ) : null}

      <Section label="Participants" divided={canSign}>
        <ul className="grid gap-2">
          {participants.map((p) => (
            <ParticipantRow key={p.personId} p={p} />
          ))}
        </ul>
      </Section>
    </div>
  );
}
