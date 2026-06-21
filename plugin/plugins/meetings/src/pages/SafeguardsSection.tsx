"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  Button,
  Link,
  useNavigation,
  useServerAction,
  type BadgeTone,
} from "@plugin/ui";
import { Shield } from "lucide-react";
import {
  acknowledgeSafeguardsActionRef,
  presentSafeguardsActionRef,
} from "../apiRefs.js";
import {
  ArtifactList,
  ArtifactRow,
  EmptyArtifactList,
  SectionFooter,
} from "../components/ArtifactRow.js";

interface SafeguardRow {
  readonly id: string;
  readonly createdAt: string;
  readonly status: "presented" | "acknowledged";
}

const STATUS_BADGE: Record<
  SafeguardRow["status"],
  { tone: BadgeTone; label: string }
> = {
  presented: { tone: "warn", label: "Presented · awaiting ack" },
  acknowledged: { tone: "success", label: "Acknowledged" },
};

export function SafeguardsSection({
  meetingId,
  studentId,
  safeguards,
  canPresent,
  canAcknowledge,
  viewerKind,
}: {
  meetingId: string;
  studentId: string;
  safeguards: readonly SafeguardRow[];
  canPresent: boolean;
  canAcknowledge: boolean;
  viewerKind: string;
}): ReactNode {
  const router = useNavigation();
  const presentSafeguards = useServerAction(presentSafeguardsActionRef);
  const acknowledgeSafeguards = useServerAction(acknowledgeSafeguardsActionRef);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onPresent = (): void => {
    setError(null);
    startTransition(async () => {
      const r = await presentSafeguards({ meetingId });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  };

  const onAcknowledge = (safeguardId: string): void => {
    setError(null);
    startTransition(async () => {
      const r = await acknowledgeSafeguards({ safeguardId });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  };

  const isParent = viewerKind === "family";
  return (
    <div className="flex flex-col gap-4" data-section="safeguards">
      {canPresent && (
        <Button
          className="self-start"
          onClick={onPresent}
          loading={pending}
          data-safeguards-present
        >
          Present safeguards to parent
        </Button>
      )}
      {error !== null && (
        <p data-safeguards-error className="text-meta text-danger">
          {error}
        </p>
      )}
      {safeguards.length === 0 ? (
        <EmptyArtifactList
          icon={<Shield size={20} />}
          title={
            isParent
              ? "No procedural safeguards notice has been shared yet"
              : "No safeguards delivered for this meeting yet"
          }
          body={
            isParent
              ? "The school will share your rights notice at least once a year."
              : "§300.504 requires annual delivery; presenting starts a fresh 365-day cycle."
          }
        />
      ) : (
        <ArtifactList>
          {safeguards.map((s) => {
            const badge = STATUS_BADGE[s.status];
            return (
              <ArtifactRow
                key={s.id}
                statusTone={badge.tone}
                statusLabel={badge.label}
                title="Procedural safeguards notice"
                meta={`Presented ${new Date(s.createdAt).toLocaleString()}`}
                actions={
                  canAcknowledge && s.status === "presented" ? (
                    <Button
                      variant="solid"
                      size="sm"
                      onClick={() => onAcknowledge(s.id)}
                      disabled={pending}
                      data-safeguards-action="acknowledge"
                    >
                      Acknowledge
                    </Button>
                  ) : null
                }
                dataAttrs={{
                  "data-safeguards-row": s.id,
                  "data-safeguards-status": s.status,
                }}
              />
            );
          })}
        </ArtifactList>
      )}
      <SectionFooter>
        <Link
          href={`/students/${studentId}?tab=documents&type=safeguards`}
          className="text-accent"
        >
          View full safeguards register →
        </Link>
      </SectionFooter>
    </div>
  );
}
