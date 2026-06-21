"use client";

/**
 * MeetingDetailClient — client wrapper that turns the pure-render
 * MeetingStateTimeline into an interactive front door for the
 * meeting page.
 *
 * UX2 — the meeting page IS the state chart. Click any row to
 * open a side drawer carrying the row's full context: artifact
 * detail, action affordances, message-the-actor connections, and
 * a link into the lifetime register on /students/:id.
 *
 * The drawer's content is computed by mapping the clicked row's
 * id (encoded as `${meetingId}:<kind>:<artifactId>:<subnode>`) to
 * an artifact lookup in the data the server pre-fetched. No new
 * network call per row click — the data ships with the page.
 *
 * Architecture:
 *   server (MeetingDetailPage) → fetches everything once
 *     → renders <MeetingDetailClient nodes={...} drawerData={...}/>
 *   client (this file)
 *     → owns selectedRowId state
 *     → renders chart (click handler via event delegation)
 *     → renders <Drawer> with content keyed off selectedRowId
 */

import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  Link,
  type BadgeTone,
} from "@plugin/ui";
import { Mail, ExternalLink, Activity } from "lucide-react";
import {
  MeetingStateTimeline,
  type TimelineNode,
} from "./MeetingStateTimeline.js";
import {
  PwnSection,
} from "../pages/PwnSection.js";
import {
  ConsentSection,
  type ConsentRow,
} from "../pages/ConsentSection.js";
import {
  SafeguardsSection,
} from "../pages/SafeguardsSection.js";
import {
  SignaturesSection,
  type SignatureRow,
} from "../pages/SignaturesSection.js";
import type { RequiredRole } from "../tables.js";

interface PwnDrawerData {
  readonly id: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly status: "draft" | "sent" | "acknowledged";
  readonly fields: Record<string, string>;
  readonly autoDrafted: boolean;
}

interface SafeguardsDrawerData {
  readonly id: string;
  readonly createdAt: string;
  readonly status: "presented" | "acknowledged";
}

export interface MeetingDrawerData {
  readonly meetingId: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly pwns: readonly PwnDrawerData[];
  readonly consents: readonly ConsentRow[];
  readonly safeguards: readonly SafeguardsDrawerData[];
  readonly signatures: readonly SignatureRow[];
  readonly requiredPwnFields: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly placeholder?: string;
  }>;
  readonly isCaseManager: boolean;
  readonly isParent: boolean;
  readonly viewerKind: string;
  readonly viewerPersonId: string | null;
  readonly viewerPersonaRole: RequiredRole | null;
  readonly canAdjourn: boolean;
  /** Display-name resolver for "Message [actor] →" links. */
  readonly nameByPersonId: Record<string, string>;
  /** Who to message for a generic "team" connection (e.g., the
   *  case manager when no specific actor is in scope). */
  readonly caseManagerPersonId: string | null;
}

export interface MeetingDetailClientProps {
  readonly nodes: readonly TimelineNode[];
  readonly drawerData: MeetingDrawerData;
}

export function MeetingDetailClient(
  props: MeetingDetailClientProps,
): ReactNode {
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  // ── Click delegation: the chart's rows carry data-row-id. We
  //    listen at the chart wrapper level so we don't have to make
  //    MeetingStateTimeline a client component.
  const onChartClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>): void => {
      const target = e.target as HTMLElement;
      // If the click landed on an actual link/button (CTA), let it
      // through — the CTA navigates on its own. Drawer only opens
      // on background clicks of the row.
      if (target.closest("a, button")) return;
      const row = target.closest("[data-row-id]") as HTMLElement | null;
      if (row === null) return;
      const rowId = row.getAttribute("data-row-id");
      if (rowId === null) return;
      setSelectedRowId(rowId);
    },
    [],
  );

  const selectedNode: TimelineNode | null = useMemo(() => {
    if (selectedRowId === null) return null;
    return findNode(props.nodes, selectedRowId);
  }, [props.nodes, selectedRowId]);

  return (
    <>
      <div
        onClick={onChartClick}
        className="cursor-default"
        data-meeting-detail-client
      >
        <MeetingStateTimeline nodes={props.nodes} />
      </div>
      <Drawer
        open={selectedNode !== null}
        onClose={() => setSelectedRowId(null)}
        ariaLabel={
          selectedNode !== null
            ? `Details for ${selectedNode.title}`
            : "Row detail"
        }
        width="lg"
        testId="meeting-row-drawer"
        header={
          selectedNode !== null ? (
            <DrawerHeader node={selectedNode} />
          ) : null
        }
      >
        {selectedNode !== null ? (
          <DrawerBody
            node={selectedNode}
            data={props.drawerData}
            onClose={() => setSelectedRowId(null)}
          />
        ) : null}
      </Drawer>
    </>
  );
}

/* ── header ──────────────────────────────────────────────────── */

function DrawerHeader({ node }: { node: TimelineNode }): ReactNode {
  const tone: BadgeTone =
    node.status === "done"
      ? "success"
      : node.status === "denied"
        ? "danger"
        : node.status === "terminal"
          ? "neutral"
          : node.status === "future"
            ? "neutral"
            : "warn";
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        <Badge tone={tone} appearance="subtle" size="md">
          {labelForStatus(node.status)}
        </Badge>
        {node.actor !== undefined && (
          <span className="text-meta text-muted">{node.actor}</span>
        )}
      </div>
      <h2 className="truncate text-title font-semibold text-ink">
        {node.title}
      </h2>
      {node.detail !== undefined && (
        <p className="text-meta text-muted">{node.detail}</p>
      )}
    </div>
  );
}

function labelForStatus(s: TimelineNode["status"]): string {
  switch (s) {
    case "done":
      return "Done";
    case "active":
      return "Active";
    case "future":
      return "Upcoming";
    case "denied":
      return "Blocked";
    case "terminal":
      return "Closed";
  }
}

/* ── body ────────────────────────────────────────────────────── */

function DrawerBody(props: {
  node: TimelineNode;
  data: MeetingDrawerData;
  onClose: () => void;
}): ReactNode {
  const { node, data } = props;
  const kind = classifyRow(node.id);
  return (
    <div className="flex flex-col gap-4">
      <ArtifactPanel kind={kind} node={node} data={data} />
      <MessageConnections node={node} data={data} />
      <HistoryConnections data={data} />
    </div>
  );
}

type RowKind =
  | "pwn"
  | "consent"
  | "safeguards"
  | "signature"
  | "signatures-summary"
  | "lifecycle"
  | "other";

function classifyRow(rowId: string): RowKind {
  if (rowId.includes(":pwn:")) return "pwn";
  if (rowId.includes(":consent:")) return "consent";
  if (rowId.includes(":safeguards:")) return "safeguards";
  if (rowId.endsWith(":signatures") || rowId.includes(":sig:future"))
    return "signatures-summary";
  if (rowId.includes(":sig:")) return "signature";
  if (
    rowId.includes(":proposed") ||
    rowId.includes(":notice") ||
    rowId.includes(":held") ||
    rowId.includes(":reconciled") ||
    rowId.includes(":recess") ||
    rowId.includes(":forced") ||
    rowId.includes(":finalized") ||
    rowId.includes(":annual-review") ||
    rowId.includes(":triennial-reeval") ||
    rowId.includes(":awaiting-convene")
  ) {
    return "lifecycle";
  }
  return "other";
}

/* ── artifact panels — reuse the unified sections ──────────── */

function ArtifactPanel(props: {
  kind: RowKind;
  node: TimelineNode;
  data: MeetingDrawerData;
}): ReactNode {
  const { kind, data } = props;
  if (kind === "pwn") {
    return (
      <Panel title="Prior Written Notice">
        <PwnSection
          meetingId={data.meetingId}
          studentId={data.studentId}
          requiredFields={data.requiredPwnFields}
          pwns={data.pwns}
          canDraft={data.isCaseManager}
          viewerKind={data.viewerKind}
        />
      </Panel>
    );
  }
  if (kind === "consent") {
    return (
      <Panel title="Consent">
        <ConsentSection
          studentId={data.studentId}
          meetingId={data.meetingId}
          consents={data.consents}
          canStart={data.isCaseManager}
          canDecide={data.isParent}
          viewerKind={data.viewerKind}
        />
      </Panel>
    );
  }
  if (kind === "safeguards") {
    return (
      <Panel title="Procedural safeguards">
        <SafeguardsSection
          meetingId={data.meetingId}
          studentId={data.studentId}
          safeguards={data.safeguards}
          canPresent={data.isCaseManager}
          canAcknowledge={data.isParent}
          viewerKind={data.viewerKind}
        />
      </Panel>
    );
  }
  if (kind === "signature" || kind === "signatures-summary") {
    return (
      <Panel title="Signatures">
        <SignaturesSection
          meetingId={data.meetingId}
          studentId={data.studentId}
          rows={data.signatures}
          canSignAnyRole={data.isCaseManager}
          viewerPersonaRole={data.viewerPersonaRole}
          viewerPersonId={data.viewerPersonId}
          canAdjourn={data.canAdjourn}
        />
      </Panel>
    );
  }
  // lifecycle / other — context-only panel
  return (
    <Panel title="Step detail">
      <div className="text-meta text-muted">
        This step doesn't carry an artifact body — the title and
        detail above tell the full story. Use the connections
        below to message someone about it or jump into the
        activity log.
      </div>
    </Panel>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactNode {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-label font-semibold uppercase tracking-eyebrow text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}

/* ── connections ─────────────────────────────────────────────── */

function MessageConnections(props: {
  node: TimelineNode;
  data: MeetingDrawerData;
}): ReactNode {
  const { node, data } = props;
  // Build the list of message targets relevant to this row.
  // Priority: the row's actor (if a named person), the case
  // manager (always, if known), plus the family contact (for
  // staff personas) or the case manager (for family personas).
  const targets: Array<{ label: string; personId: string }> = [];
  // Resolve the row's named actor when the actor string matches a
  // displayName in the directory.
  const actorPersonId = resolveActorPersonId(node.actor, data.nameByPersonId);
  if (actorPersonId !== null && actorPersonId !== "system") {
    targets.push({
      label: `Message ${data.nameByPersonId[actorPersonId] ?? actorPersonId}`,
      personId: actorPersonId,
    });
  }
  if (
    data.caseManagerPersonId !== null &&
    data.caseManagerPersonId !== actorPersonId
  ) {
    targets.push({
      label: `Message case manager${
        data.nameByPersonId[data.caseManagerPersonId] !== undefined
          ? ` (${data.nameByPersonId[data.caseManagerPersonId]})`
          : ""
      }`,
      personId: data.caseManagerPersonId,
    });
  }
  if (targets.length === 0) {
    return null;
  }
  return (
    <Panel title="Connections">
      <ul className="flex flex-col gap-1.5">
        {targets.map((t) => (
          <li key={t.personId}>
            <Link
              href={`/feed?compose=thread&recipient=${encodeURIComponent(t.personId)}&context=meeting:${encodeURIComponent(data.meetingId)}&topic=${encodeURIComponent(node.title)}`}
              className="inline-flex items-center gap-1.5 text-meta font-medium text-accent"
            >
              <Mail size={14} aria-hidden /> {t.label} →
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function HistoryConnections(props: { data: MeetingDrawerData }): ReactNode {
  return (
    <Panel title="History">
      <ul className="flex flex-col gap-1.5">
        <li>
          <Link
            href={`/meetings/${props.data.meetingId}/audit`}
            className="inline-flex items-center gap-1.5 text-meta font-medium text-accent"
          >
            <Activity size={14} aria-hidden /> Full activity log →
          </Link>
        </li>
        <li>
          <Link
            href={`/students/${props.data.studentId}?tab=timeline`}
            className="inline-flex items-center gap-1.5 text-meta font-medium text-accent"
          >
            <ExternalLink size={14} aria-hidden /> Student timeline →
          </Link>
        </li>
      </ul>
    </Panel>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

function findNode(
  nodes: readonly TimelineNode[],
  id: string,
): TimelineNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children !== undefined) {
      const c = findNode(n.children, id);
      if (c !== null) return c;
    }
  }
  return null;
}

function resolveActorPersonId(
  actor: string | undefined,
  nameByPersonId: Record<string, string>,
): string | null {
  if (actor === undefined) return null;
  if (actor === "System" || actor.startsWith("System ")) return "system";
  if (actor === "You" || actor === "Parent" || actor === "Case manager")
    return null;
  // Reverse lookup: find personId whose displayName matches actor.
  for (const [id, name] of Object.entries(nameByPersonId)) {
    if (name === actor) return id;
  }
  return null;
}

// Avoid tree-shaking removing unused imports. (Avatar reserved for
// future use in connection rows.)
void Avatar;
void Button;
