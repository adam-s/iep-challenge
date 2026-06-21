/**
 * AuditTrail — narrative timeline (M6 rewrite).
 *
 * Reads from the feed-plugin Post store (rather than the
 * raw audit_log table) and renders each post as an
 * ActivityCard, grouped into the IEP-lifecycle phases the
 * meetings plugin defines. The audit page is now a *story*
 * — Notice → Convene → Decisions → Consensus → Signatures
 * → Closing — not a flat dump of event ids.
 *
 * Phase mapping is owned by the meetings plugin (the
 * tokens like "meeting.notice-sent" are domain vocabulary
 * documented in feedPush.ts); the feed plugin never sees
 * these.
 */
import type { ReactNode } from "react";
import { ActivityCard, EmptyState, type ActivityCardTone } from "@plugin/ui";
import type { FeedPost } from "@plugin/plugin-feed/apiRefs";
import { MEETINGS_KIND_PRESENTATION } from "../feedPush.js";

export interface AuditTrailProps {
  readonly posts: readonly FeedPost[];
  /** personId → displayName for author rendering. */
  readonly peopleIndex: ReadonlyMap<string, string>;
  /** personId → persona kind for the role line. */
  readonly peopleKindIndex: ReadonlyMap<string, string>;
}

interface Phase {
  readonly id: string;
  readonly label: string;
  /** Which kinds fall into this phase. */
  readonly kinds: readonly string[];
}

const PHASES: readonly Phase[] = [
  {
    id: "notice",
    label: "Notice",
    kinds: ["meeting.proposed", "meeting.notice-sent"],
  },
  {
    id: "convene",
    label: "Convene",
    kinds: ["meeting.convened"],
  },
  {
    id: "decisions",
    label: "Decisions",
    kinds: ["meeting.decision"],
  },
  {
    id: "consensus",
    label: "Consensus + audit",
    kinds: ["meeting.audit"],
  },
  {
    id: "consent",
    label: "Consent",
    kinds: ["meeting.consent"],
  },
  {
    id: "closing",
    label: "Closing",
    kinds: ["meeting.finalized"],
  },
];

export function AuditTrail({
  posts,
  peopleIndex,
  peopleKindIndex,
}: AuditTrailProps): ReactNode {
  if (posts.length === 0) {
    return (
      <EmptyState
        title="No audit entries yet"
        description="Every action that touches this meeting — notice sent, factor considered, signature recorded — leaves a row here once the team starts working."
      />
    );
  }

  const sortedAsc = [...posts].sort((a, b) =>
    a.publishedAt.localeCompare(b.publishedAt),
  );

  const buckets = new Map<string, FeedPost[]>();
  for (const p of sortedAsc) {
    const phase = phaseFor(p.kind);
    const list = buckets.get(phase) ?? [];
    list.push(p);
    buckets.set(phase, list);
  }

  return (
    <div className="flex flex-col gap-6">
      {PHASES.map((phase) => {
        const phasePosts = buckets.get(phase.id);
        if (phasePosts === undefined || phasePosts.length === 0) return null;
        return (
          <PhaseSection
            key={phase.id}
            phase={phase}
            posts={phasePosts}
            peopleIndex={peopleIndex}
            peopleKindIndex={peopleKindIndex}
          />
        );
      })}
      {/* Posts whose kind doesn't fit any phase (defensive). */}
      {buckets.get("other") !== undefined && (
        <PhaseSection
          phase={{ id: "other", label: "Other activity", kinds: [] }}
          posts={buckets.get("other") ?? []}
          peopleIndex={peopleIndex}
          peopleKindIndex={peopleKindIndex}
        />
      )}
    </div>
  );
}

function phaseFor(kind: string): string {
  for (const phase of PHASES) {
    if (phase.kinds.includes(kind)) return phase.id;
  }
  return "other";
}

function PhaseSection(props: {
  phase: Phase;
  posts: readonly FeedPost[];
  peopleIndex: ReadonlyMap<string, string>;
  peopleKindIndex: ReadonlyMap<string, string>;
}): ReactNode {
  return (
    <section data-audit-phase={props.phase.id} className="flex gap-4">
      <div className="w-32 shrink-0">
        <h3
          className="uppercase tracking-eyebrow font-semibold"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
          }}
        >
          {props.phase.label}
        </h3>
        <span
          style={{
            color: "var(--ui-subtle)",
            fontSize: "var(--ui-text-label)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {String(props.posts.length)} entr{props.posts.length === 1 ? "y" : "ies"}
        </span>
      </div>
      <ol className="flex-1 flex flex-col gap-2 relative pl-4 border-l"
          style={{ borderColor: "var(--ui-hairline)" }}>
        {props.posts.map((p) => (
          <ActivityCard
            key={p.id}
            {...adaptToCard(p, props.peopleIndex, props.peopleKindIndex)}
          />
        ))}
      </ol>
    </section>
  );
}

function adaptToCard(
  p: FeedPost,
  peopleIndex: ReadonlyMap<string, string>,
  peopleKindIndex: ReadonlyMap<string, string>,
): {
  readonly id: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly at: string;
  readonly kind: string;
  readonly tone: ActivityCardTone;
  readonly summary?: string;
  readonly body: ReactNode;
  readonly citations?: readonly string[];
  readonly drillRoute?: string;
} {
  const authorName =
    p.authorPersonId !== null
      ? (peopleIndex.get(p.authorPersonId) ?? p.authorPersonId)
      : (p.authorLabel ?? "Casework system");
  const authorRoleRaw =
    p.authorPersonId !== null
      ? peopleKindIndex.get(p.authorPersonId)
      : undefined;
  const authorRole =
    authorRoleRaw !== undefined
      ? authorRoleRaw.replace(/_/g, " ")
      : p.authorPersonId === null
        ? "automation"
        : undefined;
  const presentation = MEETINGS_KIND_PRESENTATION[p.kind] ?? {
    label: "ACTIVITY",
    tone: "neutral" as const,
  };
  return {
    id: p.id,
    authorName,
    ...(authorRole !== undefined ? { authorRole } : {}),
    at: p.publishedAt,
    kind: presentation.label,
    tone: presentation.tone,
    ...(p.summary !== undefined ? { summary: p.summary } : {}),
    body: p.body,
    ...(p.citations !== undefined && p.citations.length > 0
      ? { citations: p.citations }
      : {}),
    ...(p.drillRoute !== undefined ? { drillRoute: p.drillRoute } : {}),
  };
}
