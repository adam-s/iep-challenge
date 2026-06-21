"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  Button,
  Field,
  Link,
  RelativeTime,
  TextArea,
  useNavigation,
  useServerAction,
  type BadgeTone,
} from "@plugin/ui";
import { FileText } from "lucide-react";
import {
  acknowledgePwnActionRef,
  draftPwnActionRef,
  sendPwnActionRef,
} from "../apiRefs.js";
import {
  ArtifactList,
  ArtifactRow,
  EmptyArtifactList,
  SectionFooter,
} from "../components/ArtifactRow.js";

interface PwnRow {
  readonly id: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly status: "draft" | "sent" | "acknowledged";
  readonly fields: Record<string, string>;
  readonly autoDrafted: boolean;
}

const STATUS_BADGE: Record<
  PwnRow["status"],
  { tone: BadgeTone; label: string }
> = {
  draft: { tone: "neutral", label: "Draft" },
  sent: { tone: "warn", label: "Sent · awaiting ack" },
  acknowledged: { tone: "success", label: "Acknowledged" },
};

interface FieldDef {
  readonly id: string;
  readonly label: string;
  readonly placeholder?: string;
}

export function PwnSection({
  meetingId,
  studentId,
  requiredFields,
  pwns,
  canDraft,
  viewerKind,
}: {
  meetingId: string;
  studentId: string;
  requiredFields: readonly FieldDef[];
  pwns: readonly PwnRow[];
  canDraft: boolean;
  viewerKind: string;
}): ReactNode {
  const router = useNavigation();
  const draftPwn = useServerAction(draftPwnActionRef);
  const sendPwn = useServerAction(sendPwnActionRef);
  const acknowledgePwn = useServerAction(acknowledgePwnActionRef);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [composerOpen, setComposerOpen] = useState(false);

  const onDraft = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await draftPwn({
        meetingId,
        requiredFields: requiredFields.map((f) => f.id),
        initialFields: fields,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setFields({});
      setComposerOpen(false);
      router.refresh();
    });
  };

  const onSend = (pwnId: string): void => {
    setError(null);
    startTransition(async () => {
      const r = await sendPwn({ pwnId });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  };

  const onAcknowledge = (pwnId: string): void => {
    setError(null);
    startTransition(async () => {
      const r = await acknowledgePwn({ pwnId });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  };

  const isParent = viewerKind === "family";
  return (
    <div className="flex flex-col gap-4" data-section="pwn">
      {canDraft && !composerOpen && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setComposerOpen(true)}
        >
          + New PWN draft
        </Button>
      )}
      {canDraft && composerOpen && (
        <form
          onSubmit={onDraft}
          data-pwn-composer
          className="flex flex-col gap-3 rounded-md border bg-canvas-soft px-4 py-3"
          style={{ borderColor: "var(--ui-hairline)" }}
        >
          <div className="text-meta font-semibold uppercase tracking-eyebrow text-muted">
            Draft a new PWN — §300.503
          </div>
          {requiredFields.map((f) => (
            <Field key={f.id} label={f.label} required>
              <TextArea
                value={fields[f.id] ?? ""}
                onChange={(e) =>
                  setFields((prev) => ({ ...prev, [f.id]: e.target.value }))
                }
                rows={2}
                placeholder={f.placeholder}
                className="bg-surface"
              />
            </Field>
          ))}
          <div className="flex items-center gap-2">
            <Button type="submit" loading={pending} variant="solid" size="sm">
              Draft PWN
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
              Or reach consensus on the conversation tab to auto-draft from
              the team's decisions.
            </span>
          </div>
        </form>
      )}
      {error !== null && (
        <p data-pwn-error className="text-meta text-danger">
          {error}
        </p>
      )}
      {pwns.length === 0 ? (
        <EmptyArtifactList
          icon={<FileText size={20} />}
          title={
            isParent
              ? "No prior written notice has been sent yet"
              : "No PWN drafted for this meeting yet"
          }
          body={
            isParent
              ? "The school will send written notice before any proposed change to evaluation, services, or placement."
              : "§300.503 requires written notice before any change to identification, evaluation, services, or placement."
          }
        />
      ) : (
        <ArtifactList>
          {pwns.map((p) => {
            const badge = STATUS_BADGE[p.status];
            return (
              <ArtifactRow
                key={p.id}
                statusTone={badge.tone}
                statusLabel={badge.label}
                title={`Prior Written Notice ${p.autoDrafted ? "· auto-drafted" : ""}`}
                meta={
                  <>
                    Drafted by {p.createdBy} ·{" "}
                    <RelativeTime iso={p.createdAt} />
                  </>
                }
                actions={
                  <>
                    {canDraft && p.status === "draft" && (
                      <Button
                        variant="solid"
                        size="sm"
                        onClick={() => onSend(p.id)}
                        disabled={pending}
                        data-pwn-action="send"
                      >
                        Send to parent
                      </Button>
                    )}
                    {isParent && p.status === "sent" && (
                      <Button
                        variant="solid"
                        size="sm"
                        onClick={() => onAcknowledge(p.id)}
                        disabled={pending}
                        data-pwn-action="acknowledge"
                      >
                        Acknowledge
                      </Button>
                    )}
                  </>
                }
                body={
                  <dl className="flex flex-col gap-2">
                    {requiredFields.map((f) => {
                      const value = p.fields[f.id] ?? "";
                      return (
                        <div key={f.id} data-pwn-field={f.id}>
                          <dt className="text-label font-semibold uppercase tracking-eyebrow text-muted">
                            {f.label}
                          </dt>
                          <dd
                            className="mt-0.5 whitespace-pre-wrap text-meta"
                            style={{
                              color:
                                value.length > 0
                                  ? "var(--ui-ink)"
                                  : "var(--ui-subtle)",
                            }}
                          >
                            {value.length > 0
                              ? value
                              : `(empty — ${f.placeholder ?? "fill before sending"})`}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                }
                dataAttrs={{
                  "data-pwn-row": p.id,
                  "data-pwn-status": p.status,
                }}
              />
            );
          })}
        </ArtifactList>
      )}
      <SectionFooter>
        <Link
          href={`/students/${studentId}?tab=documents&type=pwn`}
          className="text-accent"
        >
          View full PWN register →
        </Link>
      </SectionFooter>
    </div>
  );
}
