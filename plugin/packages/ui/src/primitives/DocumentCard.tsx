"use client";

/**
 * DocumentCard — one legal document produced by a meeting.
 * (D1 — the unit of work on /meetings/:id surfaces.)
 *
 * A meeting produces a stack of documents (PWN, Consent,
 * Procedural Safeguards Notice, Signed IEP, …). Each
 * document has:
 *
 *   - a kind label (PWN, CONSENT, SAFEGUARDS, IEP)
 *   - a sequence number when multiple of the same kind
 *     exist (PWN #2, IEP #1)
 *   - a citation (§300.503, §300.300, …)
 *   - a status with tone (drafted / sent / acknowledged
 *     / signed / granted / denied / finalized)
 *   - optional fields (key-value list of required fields
 *     with empty/filled state)
 *   - a roster of required actors with per-actor state
 *     and the action they each need to take
 *   - a primary CTA at the top right (viewer-aware: "Send
 *     PWN →" for cm, "Acknowledge →" for parent, etc.)
 *
 * Default-expanded for the active document (the one the
 * team is currently working on); collapsed for documents
 * that are done or not yet started.
 */
import { useState, type ReactNode } from "react";
import { Badge, type BadgeTone } from "./Badge.js";
import { Meta } from "./Meta.js";

export type DocumentCardTone =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "info";

export interface DocumentFieldRow {
  readonly label: string;
  readonly value: string | null;
  /** Optional placeholder rendered when value is null. */
  readonly placeholder?: string;
}

export interface DocumentRosterRow {
  readonly id: string;
  /** Role / actor label — "Parent / guardian", "LEA representative". */
  readonly label: string;
  /** Display name of the resolved person, or null when the slot
   *  is unfilled / not yet assigned. */
  readonly personName: string | null;
  /** Per-actor state — "Signed (agree)", "Awaiting", "Acknowledged". */
  readonly state: string;
  /** Visual tone for the state chip. */
  readonly tone: DocumentCardTone;
  /** Optional ISO timestamp (rendered as a tabular numeric date). */
  readonly at?: string;
  /** Optional CTA the viewer can take on this row (e.g. "Sign →"
   *  when the viewer is the actor). */
  readonly action?: ReactNode;
}

export interface DocumentCardProps {
  /** Stable id for React keys / data-attributes. */
  readonly id: string;
  /** Uppercase kind label — "PWN", "CONSENT", "SAFEGUARDS", "IEP". */
  readonly kind: string;
  /** Sequence number for kinds that can appear multiple times.
   *  Omit for unique documents (most IEPs). */
  readonly sequenceNumber?: number;
  /** Full document title — "Prior Written Notice", "Initial
   *  Evaluation Consent", "Procedural Safeguards Notice",
   *  "Signed IEP — 2026-05-25". */
  readonly title: string;
  /** Statute / regulation citation — "§300.503", "§300.300". */
  readonly citation?: string;
  /** Status label — "Drafted, awaiting send", "Awaiting parent ack",
   *  "All signatures collected". */
  readonly statusLabel: string;
  /** Tone for the status chip. */
  readonly statusTone: DocumentCardTone;
  /** Optional summary line below the title — one sentence
   *  describing the document's current state. */
  readonly summary?: string;
  /** Required fields with empty/filled state. */
  readonly fields?: readonly DocumentFieldRow[];
  /** Per-actor roster (signatures, acknowledgements, decisions). */
  readonly roster?: readonly DocumentRosterRow[];
  /** Primary CTA rendered in the card header. */
  readonly primaryAction?: ReactNode;
  /** Optional secondary actions (links, "view full history"). */
  readonly secondaryActions?: ReactNode;
  /** Initial open/closed state. Active document gets `true`. */
  readonly defaultOpen?: boolean;
  /** Optional drill-link rendered as the card footer. */
  readonly drillRoute?: string;
  /** Optional copy for the drill link. Defaults to "Open in full →". */
  readonly drillLabel?: string;
}

const TONE_TO_BADGE: Record<DocumentCardTone, BadgeTone> = {
  neutral: "neutral",
  accent: "accent",
  success: "success",
  warn: "warn",
  danger: "danger",
  info: "info",
};

export function DocumentCard(props: DocumentCardProps): ReactNode {
  const [open, setOpen] = useState<boolean>(props.defaultOpen ?? false);
  const seq =
    props.sequenceNumber !== undefined ? ` #${String(props.sequenceNumber)}` : "";
  return (
    <section
      data-document-card={props.id}
      className="rounded-md border"
      style={{
        background: "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
      }}
    >
      <header
        className="flex items-center gap-3 px-4 py-3"
        style={{ borderBottom: open ? "1px solid var(--ui-hairline-soft)" : "none" }}
      >
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex flex-1 items-baseline gap-2 min-w-0 text-left"
          style={{ outline: "none" }}
        >
          <span aria-hidden style={{ color: "var(--ui-muted)" }}>
            {open ? "▾" : "▸"}
          </span>
          <span
            className="uppercase tracking-eyebrow font-semibold"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-label)",
            }}
          >
            {props.kind}
            {seq}
          </span>
          <span
            className="truncate font-semibold"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-body)",
            }}
          >
            {props.title}
          </span>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          {props.citation !== undefined && (
            <span
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {props.citation}
            </span>
          )}
          <Badge
            tone={TONE_TO_BADGE[props.statusTone]}
            appearance="subtle"
            size="md"
          >
            {props.statusLabel}
          </Badge>
          {props.primaryAction !== undefined && (
            <span data-document-primary-action>{props.primaryAction}</span>
          )}
        </div>
      </header>
      {open && (
        <div className="flex flex-col gap-3 px-4 py-3">
          {props.summary !== undefined && (
            <Meta tone="muted">{props.summary}</Meta>
          )}
          {props.fields !== undefined && props.fields.length > 0 && (
            <DocumentFields fields={props.fields} />
          )}
          {props.roster !== undefined && props.roster.length > 0 && (
            <DocumentRoster roster={props.roster} />
          )}
          {(props.drillRoute !== undefined ||
            props.secondaryActions !== undefined) && (
            <div className="flex items-center justify-between pt-1">
              {props.secondaryActions ?? <span />}
              {props.drillRoute !== undefined && (
                <a
                  href={props.drillRoute}
                  className="inline-flex items-center font-medium"
                  style={{
                    color: "var(--ui-accent-strong)",
                    fontSize: "var(--ui-text-meta)",
                  }}
                >
                  {props.drillLabel ?? "Open in full"} →
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function DocumentFields(props: {
  fields: readonly DocumentFieldRow[];
}): ReactNode {
  return (
    <dl
      className="grid grid-cols-1 gap-2 rounded-md border p-3"
      style={{
        borderColor: "var(--ui-hairline-soft)",
        background: "var(--ui-canvas-soft)",
      }}
      data-document-fields
    >
      {props.fields.map((f) => (
        <div key={f.label} className="flex flex-col gap-0.5">
          <dt
            className="uppercase tracking-eyebrow"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-label)",
            }}
          >
            {f.label}
          </dt>
          <dd
            style={{
              color: f.value === null ? "var(--ui-subtle)" : "var(--ui-ink)",
              fontSize: "var(--ui-text-meta)",
              fontStyle: f.value === null ? "italic" : "normal",
            }}
          >
            {f.value ?? `(empty — ${f.placeholder ?? "fill before sending"})`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DocumentRoster(props: {
  roster: readonly DocumentRosterRow[];
}): ReactNode {
  return (
    <ul className="flex flex-col" data-document-roster>
      {props.roster.map((r) => (
        <li
          key={r.id}
          className="flex items-baseline gap-3 border-b py-2 last:border-0"
          style={{ borderColor: "var(--ui-hairline-soft)" }}
        >
          <div className="min-w-0 flex-1">
            <div
              className="flex items-baseline gap-2"
              style={{ fontSize: "var(--ui-text-body)" }}
            >
              <span
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                }}
              >
                {r.label}
              </span>
              <span
                className="truncate font-medium"
                style={{ color: "var(--ui-ink)" }}
              >
                {r.personName ?? (
                  <span style={{ color: "var(--ui-subtle)", fontStyle: "italic" }}>
                    — unassigned
                  </span>
                )}
              </span>
            </div>
            {r.at !== undefined && (
              <div
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatRosterTimestamp(r.at)}
              </div>
            )}
          </div>
          <Badge
            tone={TONE_TO_BADGE[r.tone]}
            appearance="subtle"
            size="md"
          >
            {r.state}
          </Badge>
          {r.action !== undefined && (
            <span data-document-roster-action>{r.action}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function formatRosterTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
