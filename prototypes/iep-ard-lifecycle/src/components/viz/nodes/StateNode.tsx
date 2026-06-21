"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { StateChartNode } from "@/lib/viz/extractMachineGraph";
import { THEME } from "../theme";
import { InitialMarker } from "./InitialMarker";

export const STATE_NODE_WIDTH = 208;
export const STATE_NODE_HEIGHT = 78;

export interface StateNodeData extends Record<string, unknown> {
  node: StateChartNode;
  isCurrent: boolean;
  isVisited: boolean;
  isInitial: boolean;
}

/**
 * Stately Studio-style atomic state node.
 *
 * Two-section layout:
 *   • Top title bar (full width, ~32px tall) — colored stripe per tone, holds
 *     a small atomic-state glyph and the state key in display weight.
 *   • Body (white, ~48px tall) — for now shows the state key in monospace
 *     and an italic "atomic state" affordance. When entry/exit actions get
 *     plumbed through the extractor (Phase 4 of the broader refactor), the
 *     body lists them as Stately does.
 */
function StateNodeImpl({ data }: NodeProps) {
  const { node, isCurrent, isVisited, isInitial } = data as StateNodeData;
  const tone = isCurrent ? THEME.current : isVisited ? THEME.visited : THEME.default;

  return (
    <div style={{ position: "relative" }}>
      {isInitial && <InitialMarker />}
      <div
        style={{
          width: STATE_NODE_WIDTH,
          minHeight: STATE_NODE_HEIGHT,
          borderRadius: 8,
          background: tone.fill,
          border: `${isCurrent ? 2 : 1}px solid ${tone.stroke}`,
          boxShadow: isCurrent
            ? "0 10px 28px rgba(47,128,237,0.14), 0 2px 5px rgba(15,23,42,0.06)"
            : "0 3px 10px rgba(15,23,42,0.05), 0 1px 2px rgba(15,23,42,0.05)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          color: tone.text,
        }}
      >
        <div
          style={{
            height: 30,
            padding: "0 11px",
            background: tone.titleBar,
            borderBottom: `1px solid ${tone.stroke}`,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontFamily: "Inter, system-ui, -apple-system, sans-serif",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 0,
            userSelect: "none",
          }}
        >
          <AtomicGlyph color={tone.text} />
          <span
            style={{
              flex: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {node.label}
          </span>
        </div>
        <div
          style={{
            flex: 1,
            padding: "8px 11px 9px",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            justifyContent: "center",
          }}
        >
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 11,
              fontWeight: 500,
              color: tone.mutedText,
              lineHeight: 1.2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {node.id}
          </span>
          <div
            style={{
              fontFamily: "Inter, system-ui, -apple-system, sans-serif",
              fontSize: 10,
              color: tone.mutedText,
              lineHeight: 1.2,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span
              style={{
                height: 5,
                width: 5,
                borderRadius: 999,
                background: isCurrent ? THEME.current.stroke : isVisited ? THEME.visited.stroke : tone.stroke,
                flex: "none",
              }}
            />
            <span style={{ fontStyle: "italic", opacity: 0.78 }}>atomic state</span>
          </div>
        </div>
      </div>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

function AtomicGlyph({ color }: { color: string }) {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden style={{ flex: "none" }}>
      <rect
        x={1.5}
        y={1.5}
        width={9}
        height={9}
        rx={2}
        fill="none"
        stroke={color}
        strokeWidth={1.25}
      />
      <circle cx={6} cy={6} r={1.5} fill={color} />
    </svg>
  );
}

export const StateNode = memo(StateNodeImpl);
