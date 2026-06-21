/**
 * Shared signature presentation — the bits the merge box AND the side panel both
 * use, so the two stay consistent (one status mapping, one roster row, one posture
 * label set). Status is a light icon + text (GitHub's reviewer treatment), never
 * color alone (brand a11y).
 */
import { Avatar, AvatarFallback } from "@keystone/ui";
import { Check, Circle, X, type LucideIcon } from "lucide-react";
import type { IepSignatureView } from "@keystone/plugin-iep-common";
import type { SignaturePosture } from "./useIep.js";

export function humanRole(role: string): string {
  return role.replace(/_/g, " ");
}

export function initials(id: string): string {
  return id.slice(0, 2).toUpperCase();
}

export const POSTURE_LABEL: Record<SignaturePosture, string> = {
  agree: "Agree",
  agree_with_exceptions: "Agree with exceptions",
  disagree: "Disagree",
};

/** A signature's status as a toned icon + label: signed · exceptions · declined · stale · revoked · pending. */
export function signatureStatus(sig: IepSignatureView): { readonly Icon: LucideIcon; readonly cls: string; readonly label: string } {
  if (sig.signedAt === null) {
    return sig.revokedAt !== null
      ? { Icon: X, cls: "text-warning", label: "Withdrawn" }
      : { Icon: Circle, cls: "text-muted-foreground", label: "Pending" };
  }
  // Signed, but against a superseded version — it no longer binds (re-sign).
  if (sig.stale) return { Icon: Check, cls: "text-warning", label: "Signed — earlier version" };
  switch (sig.posture) {
    case "disagree":
      return { Icon: X, cls: "text-danger", label: "Declined" };
    case "agree_with_exceptions":
      return { Icon: Check, cls: "text-warning", label: "Signed, with exceptions" };
    default:
      return { Icon: Check, cls: "text-success", label: "Signed" };
  }
}

/**
 * One roster row: avatar + name, with optional `· role` and a trailing status.
 * The merge box shows both (room to spare); the narrow side rail drops them and
 * lists just avatar + name.
 */
export function SignatureRow({
  sig,
  showRole = true,
  showStatus = true,
}: {
  readonly sig: IepSignatureView;
  readonly showRole?: boolean;
  readonly showStatus?: boolean;
}) {
  const st = signatureStatus(sig);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <Avatar className="size-6"><AvatarFallback className="text-[10px]">{initials(sig.partyId)}</AvatarFallback></Avatar>
        <span className="truncate text-foreground">
          <span className="font-medium">{sig.partyId}</span>
          {showRole ? <span className="text-muted-foreground"> · {humanRole(sig.role)}</span> : null}
        </span>
      </span>
      {showStatus ? (
        <span className={`flex shrink-0 items-center gap-1 font-medium ${st.cls}`}>
          <st.Icon className="size-3.5 shrink-0" aria-hidden />
          {st.label}
          {/* The exact IEP version this signature covers — so a reader can see WHAT
              was signed, and that a later revision (a higher version) isn't covered. */}
          {sig.signedAt !== null && sig.signedVersionN !== null ? (
            <span className="font-mono text-xs font-normal text-muted-foreground"> · v{sig.signedVersionN}</span>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
