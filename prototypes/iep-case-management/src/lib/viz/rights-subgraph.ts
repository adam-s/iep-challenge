/**
 * Build a focused, persona-scoped subgraph centered on one node.
 *
 * Server-only. Pulls the tenant's full stored edge set, runs it through the
 * same `filterVisibleEdges` rule the production rights gate uses, and then
 * walks outward from `focus` to gather a small contextual neighborhood:
 *
 *   - Direct edges where the focus is subject or object.
 *   - For an iep_version focus: also include CONTAINS → goal/support/service.
 *   - For a student focus: also include HAS_ACTIVE_IEP → iep_version → CONTAINS.
 *   - The persona's authorizing edge to the focus, so the user can see *why*
 *     they're allowed to view it.
 *
 * Node labels are loaded from the canonical entity tables (persons, students,
 * iep_versions, goals, supports, services, meetings, consent_records). For
 * anything else we fall back to a short id-derived label.
 */

import { inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  consentRecords,
  goals,
  iepVersions,
  meetings,
  persons,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { filterVisibleEdges } from "@/lib/rights/derive";
import { getNow } from "@/lib/clock/now";
import type {
  ActingPersona,
  GraphEdge,
  GraphNode,
  NodeKind,
} from "@/types/graph";

export interface RightsSubgraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusNodeId: string;
  personaNodeId?: string;
}

export interface BuildSubgraphArgs {
  tenantId: string;
  persona: ActingPersona;
  focusKind: NodeKind;
  focusId: string;
}

export async function buildRightsSubgraph(
  args: BuildSubgraphArgs,
): Promise<RightsSubgraph> {
  const { tenantId, persona, focusKind, focusId } = args;
  const [allEdges, asOf] = await Promise.all([
    getTenantStoredEdges(tenantId),
    getNow(),
  ]);
  const visible = filterVisibleEdges(persona, allEdges, asOf);

  const focusKey = nodeKey(focusKind, focusId);

  // Pass 1: direct edges touching focus.
  const collected = new Map<string, GraphEdge>();
  for (const e of visible) {
    if (nodeKey(e.subjectKind, e.subjectId) === focusKey ||
        nodeKey(e.objectKind, e.objectId) === focusKey) {
      collected.set(e.id, e);
    }
  }

  // Pass 2: one-hop expansion for IEP version content.
  const iepVersionsInScope = new Set<string>();
  if (focusKind === "iep_version") iepVersionsInScope.add(focusId);
  if (focusKind === "student") {
    for (const e of visible) {
      if (
        e.predicate === "HAS_ACTIVE_IEP" &&
        e.subjectKind === "student" &&
        e.subjectId === focusId
      ) {
        iepVersionsInScope.add(e.objectId);
        collected.set(e.id, e);
      }
    }
  }
  for (const e of visible) {
    if (
      e.predicate === "CONTAINS" &&
      e.subjectKind === "iep_version" &&
      iepVersionsInScope.has(e.subjectId)
    ) {
      collected.set(e.id, e);
    }
  }

  // Pass 3: the authorizing edge from persona to focus, if any.
  for (const e of visible) {
    if (e.subjectId === persona.personId || e.objectId === persona.personId) {
      // Only include if the other endpoint is the focus or one we already
      // pulled in — otherwise we'd spray the persona's whole caseload.
      const other =
        e.subjectId === persona.personId
          ? nodeKey(e.objectKind, e.objectId)
          : nodeKey(e.subjectKind, e.subjectId);
      if (other === focusKey || hasNode(collected, other)) {
        collected.set(e.id, e);
      }
    }
  }

  const edges = Array.from(collected.values());

  // Build the unique node set referenced by these edges + the focus itself.
  const nodeIdsByKind = new Map<NodeKind, Set<string>>();
  const addNode = (kind: NodeKind, id: string) => {
    if (!nodeIdsByKind.has(kind)) nodeIdsByKind.set(kind, new Set());
    nodeIdsByKind.get(kind)!.add(id);
  };
  addNode(focusKind, focusId);
  for (const e of edges) {
    addNode(e.subjectKind, e.subjectId);
    addNode(e.objectKind, e.objectId);
  }

  const nodes = await hydrateNodes(nodeIdsByKind);

  const personaNodeId = nodes.some(
    (n) => n.kind === "person" && n.id === persona.personId,
  )
    ? persona.personId
    : undefined;

  return {
    nodes,
    edges,
    focusNodeId: focusId,
    personaNodeId,
  };
}

function nodeKey(kind: NodeKind, id: string): string {
  return `${kind}:${id}`;
}

function hasNode(map: Map<string, GraphEdge>, key: string): boolean {
  for (const e of map.values()) {
    if (nodeKey(e.subjectKind, e.subjectId) === key) return true;
    if (nodeKey(e.objectKind, e.objectId) === key) return true;
  }
  return false;
}

async function hydrateNodes(
  nodeIdsByKind: Map<NodeKind, Set<string>>,
): Promise<GraphNode[]> {
  const db = getDb();
  const out: GraphNode[] = [];

  const personIds = nodeIdsByKind.get("person");
  if (personIds && personIds.size > 0) {
    const rows = await db
      .select({ id: persons.id, displayName: persons.displayName })
      .from(persons)
      .where(inArray(persons.id, [...personIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({ id: r.id, kind: "person", label: r.displayName });
    }
    for (const id of personIds) {
      if (!found.has(id)) out.push({ id, kind: "person", label: shortLabel(id) });
    }
  }

  const studentIds = nodeIdsByKind.get("student");
  if (studentIds && studentIds.size > 0) {
    const rows = await db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
      })
      .from(students)
      .where(inArray(students.id, [...studentIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({
        id: r.id,
        kind: "student",
        label: r.preferredName ?? r.legalName,
      });
    }
    for (const id of studentIds) {
      if (!found.has(id)) out.push({ id, kind: "student", label: shortLabel(id) });
    }
  }

  const versionIds = nodeIdsByKind.get("iep_version");
  if (versionIds && versionIds.size > 0) {
    const rows = await db
      .select({
        id: iepVersions.id,
        versionNumber: iepVersions.versionNumber,
      })
      .from(iepVersions)
      .where(inArray(iepVersions.id, [...versionIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({
        id: r.id,
        kind: "iep_version",
        label: `IEP v${r.versionNumber}`,
      });
    }
    for (const id of versionIds) {
      if (!found.has(id)) out.push({ id, kind: "iep_version", label: shortLabel(id) });
    }
  }

  const goalIds = nodeIdsByKind.get("goal");
  if (goalIds && goalIds.size > 0) {
    const rows = await db
      .select({ id: goals.id, domain: goals.domain, statement: goals.statement })
      .from(goals)
      .where(inArray(goals.id, [...goalIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({
        id: r.id,
        kind: "goal",
        label: r.domain || r.statement.slice(0, 20),
      });
    }
    for (const id of goalIds) {
      if (!found.has(id)) out.push({ id, kind: "goal", label: shortLabel(id) });
    }
  }

  const supportIds = nodeIdsByKind.get("support");
  if (supportIds && supportIds.size > 0) {
    const rows = await db
      .select({
        id: supportObligations.id,
        supportType: supportObligations.supportType,
      })
      .from(supportObligations)
      .where(inArray(supportObligations.id, [...supportIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({ id: r.id, kind: "support", label: r.supportType });
    }
    for (const id of supportIds) {
      if (!found.has(id)) out.push({ id, kind: "support", label: shortLabel(id) });
    }
  }

  const serviceIds = nodeIdsByKind.get("service_plan");
  if (serviceIds && serviceIds.size > 0) {
    const rows = await db
      .select({
        id: servicePlans.id,
        serviceType: servicePlans.serviceType,
      })
      .from(servicePlans)
      .where(inArray(servicePlans.id, [...serviceIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({ id: r.id, kind: "service_plan", label: r.serviceType });
    }
    for (const id of serviceIds) {
      if (!found.has(id)) out.push({ id, kind: "service_plan", label: shortLabel(id) });
    }
  }

  const meetingIds = nodeIdsByKind.get("meeting");
  if (meetingIds && meetingIds.size > 0) {
    const rows = await db
      .select({
        id: meetings.id,
        subtype: meetings.subtype,
        scheduledAt: meetings.scheduledAt,
      })
      .from(meetings)
      .where(inArray(meetings.id, [...meetingIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({
        id: r.id,
        kind: "meeting",
        label: `${r.subtype} ARD`,
      });
    }
    for (const id of meetingIds) {
      if (!found.has(id)) out.push({ id, kind: "meeting", label: shortLabel(id) });
    }
  }

  const consentIds = nodeIdsByKind.get("consent_record");
  if (consentIds && consentIds.size > 0) {
    const rows = await db
      .select({
        id: consentRecords.id,
        consentType: consentRecords.consentType,
      })
      .from(consentRecords)
      .where(inArray(consentRecords.id, [...consentIds]));
    const found = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      out.push({
        id: r.id,
        kind: "consent_record",
        label: r.consentType,
      });
    }
    for (const id of consentIds) {
      if (!found.has(id)) out.push({ id, kind: "consent_record", label: shortLabel(id) });
    }
  }

  // Anything else (org_unit, section, task, evidence, etc.) gets a short id
  // label — we don't pull those tables to keep the helper fast. Page-level
  // consumers can decorate further if needed.
  const HANDLED: NodeKind[] = [
    "person",
    "student",
    "iep_version",
    "goal",
    "support",
    "service_plan",
    "meeting",
    "consent_record",
  ];
  for (const [kind, ids] of nodeIdsByKind.entries()) {
    if (HANDLED.includes(kind)) continue;
    for (const id of ids) {
      out.push({ id, kind, label: shortLabel(id) });
    }
  }

  // Stable order: by kind then label.
  out.sort((a, b) =>
    a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind.localeCompare(b.kind),
  );
  return out;
}

function shortLabel(id: string): string {
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
}
