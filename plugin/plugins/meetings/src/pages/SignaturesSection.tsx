"use client";

/**
 * SignaturesSection — client-side signature collection surface
 * (UX1 refactor).
 *
 * Role-by-role queue using the unified ArtifactRow anatomy:
 *   - "Sign in agreement" / "Sign with concerns" / "Sign disagreement"
 *     (three AgreementPosture values)
 *   - "Adjourn meeting" affordance when every role has signed (CM only)
 *
 * The persona-self-match restriction is enforced both at UX layer
 * (only show the sign buttons on the row that matches the viewer's
 * role) AND at the recordSignature policy.
 */
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Link,
  useServerAction,
  type BadgeTone,
} from "@plugin/ui";
import { PenTool } from "lucide-react";
import {
  adjournMeetingActionRef,
  recordSignatureActionRef,
} from "../apiRefs.js";
import type { AgreementPosture, RequiredRole } from "../tables.js";
import {
  ArtifactList,
  ArtifactRow,
  EmptyArtifactList,
  SectionFooter,
} from "../components/ArtifactRow.js";

export interface SignatureRow {
  readonly role: RequiredRole;
  readonly roleLabel: string;
  readonly personId: string | null;
  readonly displayName: string | null;
  readonly status: "awaiting" | "signed" | "excused";
  readonly signatureAt: string | null;
  readonly agreement: AgreementPosture | null;
}

interface StatusSpec {
  readonly tone: BadgeTone;
  readonly label: string;
}

function statusSpec(row: SignatureRow, effective: SignatureRow["status"]): StatusSpec {
  if (effective === "awaiting") {
    return { tone: "warn", label: "Awaiting signature" };
  }
  if (effective === "excused") {
    return { tone: "neutral", label: "Excused" };
  }
  if (row.agreement === "disagree") {
    return { tone: "danger", label: "Signed — Disagree" };
  }
  if (row.agreement === "agree_with_exceptions") {
    return { tone: "warn", label: "Signed — Agree with exceptions" };
  }
  if (row.agreement === "agree") {
    return { tone: "success", label: "Signed — Agree" };
  }
  return { tone: "success", label: "Signed" };
}

const AGREEMENT_LABELS: Record<AgreementPosture, string> = {
  agree: "In agreement",
  agree_with_exceptions: "Agree with exceptions",
  disagree: "In disagreement",
};

interface Props {
  readonly meetingId: string;
  readonly studentId: string;
  readonly rows: readonly SignatureRow[];
  /** Case manager / admin can record signatures on any role. */
  readonly canSignAnyRole: boolean;
  /** Required-role id matching the active persona's kind; for
   *  self-match signing. null when no match. */
  readonly viewerPersonaRole: RequiredRole | null;
  /** Active persona id; signer attribution when viewer signs own row. */
  readonly viewerPersonId: string | null;
  readonly canAdjourn: boolean;
}

export function SignaturesSection({
  meetingId,
  studentId,
  rows,
  canSignAnyRole,
  viewerPersonaRole,
  viewerPersonId,
  canAdjourn,
}: Props): ReactNode {
  const router = useRouter();
  const recordSignature = useServerAction(recordSignatureActionRef);
  const adjournMeeting = useServerAction(adjournMeetingActionRef);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Iter 40: optimistic UI. Once a row's been clicked, mark it as
  // "signed" locally so the row flips before the round-trip returns.
  const [optimisticSigned, setOptimisticSigned] = useState<ReadonlySet<string>>(
    new Set(),
  );

  const onSign = useCallback(
    (row: SignatureRow, agreement: AgreementPosture): void => {
      const personId = row.personId ?? viewerPersonId;
      if (personId === null) {
        setError(`Can't sign — no participant assigned to ${row.roleLabel}.`);
        return;
      }
      setError(null);
      setOptimisticSigned((prev) => new Set(prev).add(row.role));
      startTransition(async () => {
        const r = await recordSignature({
          meetingId,
          personId,
          agreement,
        });
        if (!r.ok) {
          setOptimisticSigned((prev) => {
            const next = new Set(prev);
            next.delete(row.role);
            return next;
          });
          setError(r.error);
          return;
        }
        router.refresh();
      });
    },
    [meetingId, recordSignature, router, viewerPersonId],
  );

  const onAdjourn = useCallback((): void => {
    setError(null);
    startTransition(async () => {
      const r = await adjournMeeting({ meetingId });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  }, [meetingId, adjournMeeting, router]);

  return (
    <div className="flex flex-col gap-4" data-section="signatures">
      {error !== null && (
        <p data-signatures-error className="text-meta text-danger">
          {error}
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyArtifactList
          icon={<PenTool size={20} />}
          title="No required signers yet"
          body="Signers are added when the meeting is convened with required roles."
        />
      ) : (
        <ArtifactList>
          {rows.map((row) => {
            const effectiveStatus = optimisticSigned.has(row.role)
              ? "signed"
              : row.status;
            const isOptimistic = optimisticSigned.has(row.role);
            const spec = statusSpec(row, effectiveStatus);
            const canSignRow =
              effectiveStatus === "awaiting" &&
              (canSignAnyRole || viewerPersonaRole === row.role);
            const meta: ReactNode = (
              <>
                {row.displayName !== null
                  ? row.displayName
                  : "(not yet invited)"}
                {row.signatureAt !== null
                  ? ` · signed ${new Date(row.signatureAt).toLocaleString()}`
                  : ""}
                {row.agreement !== null
                  ? ` · ${AGREEMENT_LABELS[row.agreement]}`
                  : ""}
              </>
            );
            const actions: ReactNode = canSignRow ? (
              <>
                <Button
                  variant="solid"
                  size="sm"
                  onClick={() => onSign(row, "agree")}
                  disabled={pending}
                  data-signature-action="agree"
                >
                  Sign — agree
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSign(row, "agree_with_exceptions")}
                  disabled={pending}
                  data-signature-action="agree_with_exceptions"
                >
                  Sign — with concerns
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSign(row, "disagree")}
                  disabled={pending}
                  data-signature-action="disagree"
                >
                  Sign — disagree
                </Button>
              </>
            ) : null;
            return (
              <ArtifactRow
                key={row.role}
                statusTone={spec.tone}
                statusLabel={spec.label}
                title={row.roleLabel}
                meta={meta}
                actions={actions}
                dataAttrs={{
                  "data-signature-row": row.role,
                  "data-signature-status": effectiveStatus,
                  "data-signature-optimistic": isOptimistic ? "true" : "false",
                }}
              />
            );
          })}
        </ArtifactList>
      )}
      {canAdjourn && (
        <Button
          type="button"
          onClick={onAdjourn}
          disabled={pending}
          variant="solid"
          className="self-start"
          data-adjourn-action
        >
          {pending ? "Adjourning…" : "Adjourn meeting + lock record"}
        </Button>
      )}
      <SectionFooter>
        <Link
          href={`/students/${studentId}?tab=documents&type=signatures`}
          className="text-accent"
        >
          View full signature history →
        </Link>
      </SectionFooter>
    </div>
  );
}
