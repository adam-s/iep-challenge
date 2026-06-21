/**
 * StudentTimeline — the State-timeline tab as a 50/50 split that fills the chrome:
 * left, the matter's workflows (the design-system StateTimeline, fed by the real
 * workflowTree); right, the selected step's detail. Each column scrolls
 * independently within a fixed-height container (the shell owns the outer scroll,
 * so we bound our own height off the viewport). Detail is intentionally minimal —
 * it renders through the extensible TimelineDetail interface (add a `kind` to grow).
 */
import { useState, type ReactNode } from "react";
import { StateTimeline, Text, type StateTimelineNode } from "@keystone/ui";
import { useWorkflowTree } from "./useWorkflowTree.js";
import { detailFor, TimelineDetailPane } from "./timelineDetail.js";

function findNode(nodes: readonly StateTimelineNode[], id: string): StateTimelineNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const inChild = n.children !== undefined ? findNode(n.children, id) : undefined;
    if (inChild !== undefined) return inChild;
  }
  return undefined;
}

/** Default selection: the first active leaf (the matter's "now"), else first active, else first. */
function defaultSelection(nodes: readonly StateTimelineNode[]): StateTimelineNode | undefined {
  let firstActive: StateTimelineNode | undefined;
  let firstAny: StateTimelineNode | undefined;
  const walk = (ns: readonly StateTimelineNode[]): StateTimelineNode | undefined => {
    for (const n of ns) {
      firstAny ??= n;
      if (n.status === "active") {
        firstActive ??= n;
        if (n.children === undefined || n.children.length === 0) return n;
      }
      const leaf = n.children !== undefined ? walk(n.children) : undefined;
      if (leaf !== undefined) return leaf;
    }
    return undefined;
  };
  return walk(nodes) ?? firstActive ?? firstAny;
}

export function StudentTimeline({ matterId }: { readonly matterId: string }) {
  const tree = useWorkflowTree(matterId);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  // Stage ACTIONS (request consent, propose evaluation, …) now live on the Change
  // tab's side rail, not here — this tab is the read-only state chronology.
  let body: ReactNode;
  if (tree.isPending) {
    body = <Text tone="muted">Loading…</Text>;
  } else if (tree.isError) {
    body = <p className="text-sm text-destructive">Couldn’t load the timeline.</p>;
  } else {
    const nodes = tree.data ?? [];
    if (nodes.length === 0) {
      body = <Text tone="muted">No workflows on this case yet.</Text>;
    } else {
      const selected = (selectedId !== undefined ? findNode(nodes, selectedId) : undefined) ?? defaultSelection(nodes);
      const detail = selected !== undefined ? detailFor(selected) : null;
      body = (
        // The shell scrolls the page; bound our own height so each column scrolls on
        // its own and the split fills to the bottom of the chrome.
        <div data-split className="flex overflow-hidden" style={{ height: "calc(100vh - 13.5rem)" }}>
          <div className="min-h-0 w-1/2 overflow-y-auto pr-6">
            <StateTimeline nodes={nodes} selectedId={selected?.id} onSelect={(n) => setSelectedId(n.id)} />
          </div>
          <div className="min-h-0 w-1/2 overflow-y-auto border-l pl-6">
            <TimelineDetailPane detail={detail} />
          </div>
        </div>
      );
    }
  }

  return body;
}
