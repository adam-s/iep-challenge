"use client";

/**
 * ConsentSection — client-side consent surface (iter 16, UX1 refactor).
 *
 * Persona-aware:
 *  - Case manager: "Start consent request" form (type chooser +
 *    Start button) at the top.
 *  - Parent (family): per-pending-consent Grant/Deny buttons;
 *    per-granted Revoke; per-revoked Grant (re-grant) — the
 *    consentFlow machine allows revoked → granted.
 *  - Other personas: read-only audit.
 *
 * Every action is policy-gated server-side; the persona filtering
 * here is the UX gate, not the auth gate.
 */
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Link,
  RelativeTime,
  useServerAction,
  type BadgeTone,
} from "@plugin/ui";
import { ShieldCheck } from "lucide-react";
import {
  denyConsentActionRef,
  grantConsentActionRef,
  revokeConsentActionRef,
  startConsentActionRef,
} from "../apiRefs.js";
import {
  ArtifactList,
  ArtifactRow,
  EmptyArtifactList,
  SectionFooter,
} from "../components/ArtifactRow.js";

export interface ConsentRow {
  readonly id: string;
  readonly type: "initial_evaluation" | "initial_services";
  readonly createdAt: string;
  readonly status: "pending" | "granted" | "denied" | "revoked";
}

const STATUS_BADGE: Record<
  ConsentRow["status"],
  { tone: BadgeTone; label: string }
> = {
  pending: { tone: "warn", label: "Awaiting parent decision" },
  granted: { tone: "success", label: "Granted" },
  denied: { tone: "danger", label: "Denied" },
  revoked: { tone: "danger", label: "Revoked" },
};

const TYPE_LABELS: Record<ConsentRow["type"], string> = {
  initial_evaluation: "Initial evaluation",
  initial_services: "Initial services",
};

interface Props {
  readonly studentId: string;
  readonly meetingId: string;
  readonly consents: readonly ConsentRow[];
  readonly canStart: boolean;
  readonly canDecide: boolean;
  readonly viewerKind: string;
}

export function ConsentSection({
  studentId,
  meetingId,
  consents,
  canStart,
  canDecide,
  viewerKind,
}: Props): ReactNode {
  const router = useRouter();
  const startConsent = useServerAction(startConsentActionRef);
  const grantConsent = useServerAction(grantConsentActionRef);
  const denyConsent = useServerAction(denyConsentActionRef);
  const revokeConsent = useServerAction(revokeConsentActionRef);
  const [type, setType] = useState<ConsentRow["type"]>("initial_evaluation");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [composerOpen, setComposerOpen] = useState(false);
  // Iter 40: optimistic UI. Each row may have a "pending" status
  // override that wins over the server-supplied status until the
  // server-truth refresh lands or the action errors out.
  const [optimistic, setOptimistic] = useState<
    ReadonlyMap<string, ConsentRow["status"]>
  >(new Map());
  const setOptimisticFor = useCallback(
    (id: string, status: ConsentRow["status"] | undefined): void => {
      setOptimistic((prev) => {
        const next = new Map(prev);
        if (status === undefined) next.delete(id);
        else next.set(id, status);
        return next;
      });
    },
    [],
  );

  const onStart = useCallback((): void => {
    setError(null);
    startTransition(async () => {
      const r = await startConsent({ studentId, meetingId, type });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setComposerOpen(false);
      router.refresh();
    });
  }, [studentId, meetingId, type, startConsent, router]);

  const onGrant = useCallback(
    (consentId: string): void => {
      setError(null);
      setOptimisticFor(consentId, "granted");
      startTransition(async () => {
        const r = await grantConsent({ consentId });
        if (!r.ok) {
          setOptimisticFor(consentId, undefined);
          setError(r.error);
          return;
        }
        router.refresh();
      });
    },
    [grantConsent, router, setOptimisticFor],
  );

  const onDeny = useCallback(
    (consentId: string): void => {
      setError(null);
      setOptimisticFor(consentId, "denied");
      startTransition(async () => {
        const r = await denyConsent({ consentId });
        if (!r.ok) {
          setOptimisticFor(consentId, undefined);
          setError(r.error);
          return;
        }
        router.refresh();
      });
    },
    [denyConsent, router, setOptimisticFor],
  );

  const onRevoke = useCallback(
    (consentId: string): void => {
      setError(null);
      setOptimisticFor(consentId, "revoked");
      startTransition(async () => {
        const r = await revokeConsent({ consentId });
        if (!r.ok) {
          setOptimisticFor(consentId, undefined);
          setError(r.error);
          return;
        }
        router.refresh();
      });
    },
    [revokeConsent, router, setOptimisticFor],
  );

  const isParent = viewerKind === "family";

  return (
    <div className="flex flex-col gap-4" data-section="consent">
      {canStart && !composerOpen && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setComposerOpen(true)}
        >
          + Request consent
        </Button>
      )}
      {canStart && composerOpen && (
        <div
          data-consent-composer
          className="flex flex-col gap-3 rounded-md border bg-canvas-soft px-4 py-3"
          style={{ borderColor: "var(--ui-hairline)" }}
        >
          <div className="text-meta font-semibold uppercase tracking-eyebrow text-muted">
            Start consent request — §300.300
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["initial_evaluation", "initial_services"] as const).map((t) => {
              const selected = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  data-consent-type={t}
                  data-selected={selected ? "true" : "false"}
                  onClick={() => setType(t)}
                  disabled={pending}
                  className="rounded-md px-3 py-1.5 text-meta font-medium transition-colors"
                  style={{
                    background: selected
                      ? "var(--ui-accent-soft)"
                      : "var(--ui-surface)",
                    color: selected ? "var(--ui-accent)" : "var(--ui-muted)",
                    border: selected
                      ? "1px solid var(--ui-accent-soft-border)"
                      : "1px solid var(--ui-hairline)",
                    cursor: pending ? "wait" : "pointer",
                  }}
                >
                  {TYPE_LABELS[t]}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={onStart}
              disabled={pending}
              variant="solid"
              size="sm"
            >
              {pending ? "Starting…" : "Send to parent"}
            </Button>
            <Button
              type="button"
              variant="subtle"
              size="sm"
              onClick={() => setComposerOpen(false)}
            >
              Cancel
            </Button>
            <span className="ml-auto text-meta text-subtle">
              The parent decides. School cannot override.
            </span>
          </div>
        </div>
      )}
      {error !== null && (
        <p data-consent-error className="text-meta text-danger">
          {error}
        </p>
      )}
      {consents.length === 0 ? (
        <EmptyArtifactList
          icon={<ShieldCheck size={20} />}
          title={
            isParent
              ? "No consent decisions are pending"
              : "No consent records for this student"
          }
          body={
            isParent
              ? "We'll let you know when the school sends a consent request."
              : "Start a request when proposing evaluation or initial services."
          }
        />
      ) : (
        <ArtifactList>
          {consents.map((c) => {
            const effectiveStatus = optimistic.get(c.id) ?? c.status;
            const isOptimistic = optimistic.has(c.id);
            const badge = STATUS_BADGE[effectiveStatus];
            const actions: ReactNode = (
              <>
                {canDecide && effectiveStatus === "pending" && (
                  <>
                    <Button
                      variant="solid"
                      size="sm"
                      onClick={() => onGrant(c.id)}
                      disabled={pending}
                      data-consent-action="grant"
                    >
                      Grant
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onDeny(c.id)}
                      disabled={pending}
                      data-consent-action="deny"
                    >
                      Deny
                    </Button>
                  </>
                )}
                {canDecide && effectiveStatus === "granted" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onRevoke(c.id)}
                    disabled={pending}
                    data-consent-action="revoke"
                  >
                    Revoke
                  </Button>
                )}
                {canDecide && effectiveStatus === "revoked" && (
                  <Button
                    variant="solid"
                    size="sm"
                    onClick={() => onGrant(c.id)}
                    disabled={pending}
                    data-consent-action="re-grant"
                  >
                    Grant again
                  </Button>
                )}
              </>
            );
            const footnote: ReactNode | undefined =
              isParent && effectiveStatus === "pending"
                ? "Your decision is needed before the team can move forward. You can change your mind later — granted consent can be revoked at any time."
                : isParent && effectiveStatus === "denied"
                  ? `You denied this request. The team cannot proceed with ${TYPE_LABELS[c.type].toLowerCase()} without your consent.`
                  : undefined;
            return (
              <ArtifactRow
                key={c.id}
                statusTone={badge.tone}
                statusLabel={badge.label}
                title={`${TYPE_LABELS[c.type]} consent`}
                meta={
                  <>
                    Started <RelativeTime iso={c.createdAt} />
                  </>
                }
                actions={actions}
                {...(footnote !== undefined ? { footnote } : {})}
                dataAttrs={{
                  "data-consent-row": c.id,
                  "data-consent-status": effectiveStatus,
                  "data-consent-optimistic": isOptimistic ? "true" : "false",
                }}
              />
            );
          })}
        </ArtifactList>
      )}
      <SectionFooter>
        <Link
          href={`/students/${studentId}?tab=documents&type=consent`}
          className="text-accent"
        >
          View full consent register →
        </Link>
      </SectionFooter>
    </div>
  );
}
