"use client";

import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge as RFEdge,
  type Node as RFNode,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { EntityNode, type EntityNodeData } from "./nodes/EntityNode";
import type { GraphEdge, GraphNode, LayoutedGraphNode } from "@/types/graph";

const nodeTypes = { entity: EntityNode };

export interface GraphCanvasProps {
  nodes: LayoutedGraphNode[];
  edges: GraphEdge[];
  focalId?: string;
  onSelectNode?: (node: GraphNode) => void;
}

export function GraphCanvas(props: GraphCanvasProps) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}

function Inner({ nodes, edges, focalId, onSelectNode }: GraphCanvasProps) {
  const rfNodes: RFNode<EntityNodeData>[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: "entity",
        position: n.position ?? { x: 0, y: 0 },
        data: {
          kind: n.kind,
          label: n.label,
          attributes: n.attributes,
          isFocal: n.id === focalId,
        },
      })),
    [nodes, focalId],
  );

  const rfEdges: RFEdge[] = useMemo(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.subjectId,
        target: e.objectId,
        label: e.predicate,
        labelStyle: { fontSize: 10, fill: "var(--muted-foreground)" },
        labelBgStyle: { fill: "var(--background)" },
        style: {
          stroke: e.derived
            ? "var(--muted-foreground)"
            : "var(--foreground)",
          strokeDasharray: e.derived ? "4 3" : undefined,
          strokeWidth: e.predicate === "MUST_BE_INFORMED_OF" ? 2 : 1,
          opacity: e.predicate === "MUST_BE_INFORMED_OF" ? 1 : 0.6,
        },
      })),
    [edges],
  );

  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => {
        const original = nodes.find((n) => n.id === node.id);
        if (original) onSelectNode?.(original);
      }}
      fitView
      proOptions={{ hideAttribution: true }}
      defaultEdgeOptions={{ type: "default" }}
    >
      <Background gap={24} size={1} />
      <Controls showInteractive={false} />
      <MiniMap
        pannable
        zoomable
        nodeColor={() => "var(--muted-foreground)"}
        maskColor="rgba(0,0,0,0.05)"
      />
    </ReactFlow>
  );
}
