"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { StateChartNode } from "@/lib/viz/extractMachineGraph";
import { THEME } from "../theme";

export interface FinalStateNodeData extends Record<string, unknown> {
  node: StateChartNode;
  isCurrent: boolean;
  isVisited: boolean;
}

// UML/Stately convention for a terminal state: square with inset square.
// Drawn at intrinsic size; ELK measures it as ~28×28 + a label slot below.
const SIZE = 34;
const INNER = 17;

function FinalStateNodeImpl({ data }: NodeProps) {
  const { node, isCurrent, isVisited } = data as FinalStateNodeData;
  const stroke = isCurrent
    ? THEME.current.stroke
    : isVisited
      ? THEME.visited.stroke
      : THEME.final.stroke;
  const innerFill = isCurrent
    ? THEME.current.stroke
    : isVisited
      ? THEME.visited.stroke
      : THEME.final.innerFill;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        color: THEME.default.mutedText,
        userSelect: "none",
      }}
    >
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        style={{ display: "block" }}
        aria-label="final state"
      >
        <rect
          x={1}
          y={1}
          width={SIZE - 2}
          height={SIZE - 2}
          rx={6}
          fill={THEME.final.fill}
          stroke={stroke}
          strokeWidth={isCurrent ? 2 : 1.5}
        />
        <rect
          x={(SIZE - INNER) / 2}
          y={(SIZE - INNER) / 2}
          width={INNER}
          height={INNER}
          rx={2}
          fill={innerFill}
        />
      </svg>
      <span style={{ fontWeight: 500, lineHeight: 1 }}>{node.label}</span>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

export const FinalStateNode = memo(FinalStateNodeImpl);
