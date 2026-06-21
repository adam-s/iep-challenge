import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import { graphEdges } from "../schema/graph";

// Lifted from prototypes/iep-rights-graph/src/db/queries/notify.ts.
// Resolves the recipient set for an IEP version from stored
// rights-graph edges: MUST_BE_INFORMED_OF (direct) ∪ RESPONSIBLE_FOR
// for any obligation CONTAINED in this version. Returns each
// recipient's person id plus the edges that justify their inclusion,
// so the UI can render a per-recipient justification chain.
//
// Notice-status and consent-row fields from the prototype's
// resolveRecipients aren't included here — implementation_notices and
// consent_records schemas haven't lifted yet.

export interface ResolvedRecipient {
  personId: string;
  reasons: string[];
  justification: Array<{
    predicate: string;
    subjectKind: string;
    subjectId: string;
    objectKind: string;
    objectId: string;
  }>;
}

export async function resolveRecipients(
  db: Database,
  iepVersionId: string,
): Promise<ResolvedRecipient[]> {
  // CONTAINS edges from this version → obligation IDs (goal /
  // support / service).
  const containsRows = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "CONTAINS"),
        eq(graphEdges.subjectId, iepVersionId),
        eq(graphEdges.derived, false),
      ),
    );
  const obligationIds = containsRows.map((r) => r.objectId);

  // MUST_BE_INFORMED_OF this iep_version directly.
  const informedRows = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.objectId, iepVersionId),
        eq(graphEdges.derived, false),
      ),
    );

  // RESPONSIBLE_FOR an obligation contained in this version.
  const responsibleRows =
    obligationIds.length > 0
      ? await db
          .select()
          .from(graphEdges)
          .where(
            and(
              eq(graphEdges.predicate, "RESPONSIBLE_FOR"),
              inArray(graphEdges.objectId, obligationIds),
              eq(graphEdges.derived, false),
            ),
          )
      : [];

  // Group by recipient personId.
  type Entry = {
    reasons: Set<string>;
    edges: ResolvedRecipient["justification"];
  };
  const byPerson = new Map<string, Entry>();

  function pickEntry(personId: string): Entry {
    let entry = byPerson.get(personId);
    if (!entry) {
      entry = { reasons: new Set(), edges: [] };
      byPerson.set(personId, entry);
    }
    return entry;
  }

  for (const r of informedRows) {
    const entry = pickEntry(r.subjectId);
    entry.reasons.add("MUST_BE_INFORMED_OF this IEP version");
    entry.edges.push({
      predicate: r.predicate,
      subjectKind: r.subjectKind,
      subjectId: r.subjectId,
      objectKind: r.objectKind,
      objectId: r.objectId,
    });
  }

  for (const r of responsibleRows) {
    const entry = pickEntry(r.subjectId);
    entry.reasons.add(
      `RESPONSIBLE_FOR ${r.objectKind} contained in this version`,
    );
    entry.edges.push({
      predicate: r.predicate,
      subjectKind: r.subjectKind,
      subjectId: r.subjectId,
      objectKind: r.objectKind,
      objectId: r.objectId,
    });
    const containsEdge = containsRows.find((c) => c.objectId === r.objectId);
    if (containsEdge) {
      entry.edges.push({
        predicate: containsEdge.predicate,
        subjectKind: containsEdge.subjectKind,
        subjectId: containsEdge.subjectId,
        objectKind: containsEdge.objectKind,
        objectId: containsEdge.objectId,
      });
    }
  }

  return [...byPerson.entries()].map(([personId, { reasons, edges }]) => ({
    personId,
    reasons: [...reasons],
    justification: edges,
  }));
}
