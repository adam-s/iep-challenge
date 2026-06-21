"use client";

import { memo, type ReactNode } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { StateChartNode } from "@/lib/viz/extractMachineGraph";
import { THEME } from "../theme";

export interface CompoundNodeData extends Record<string, unknown> {
  node: StateChartNode;
  /** Stately compound vs parallel chrome. Parallel adds dashed dividers. */
  variant: "compound" | "parallel";
  isCurrent: boolean;
  isVisited: boolean;
  children?: ReactNode;
}

/**
 * Parent state container — same shape as an atomic node, sized to host child
 * states inside its body. Width / height come from ELK (layout has already
 * measured the children); we paint title-bar chrome and let xyflow's
 * `parentId` / `extent: 'parent'` primitive handle children.
 *
 * Unused by the current flat ARD lifecycle machine — kept ready for the
 * compound/parallel machine refactor so that landing it touches no renderer
 * code.
 */
function CompoundNodeImpl({ data, width, height }: NodeProps) {
  const { node, variant, isCurrent, isVisited } = data as CompoundNodeData;
  const tone = isCurrent ? THEME.current : isVisited ? THEME.visited : THEME.default;

  return (
    <div
      style={{
        width: width ?? "100%",
        height: height ?? "100%",
        borderRadius: 8,
        background: tone.fill,
        border: `${isCurrent ? 1.5 : 1}px solid ${tone.stroke}`,
        boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          height: 28,
          padding: "6px 12px",
          background: tone.titleBar,
          borderBottom: `1px solid ${tone.stroke}`,
          color: tone.text,
          fontFamily: "Inter, system-ui, -apple-system, sans-serif",
          fontSize: 13,
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <CompoundIcon variant={variant} color={tone.text} />
        <span style={{ flex: 1 }}>{node.label}</span>
        {variant === "parallel" && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 500,
              color: tone.mutedText,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            parallel
          </span>
        )}
      </div>
      {variant === "parallel" && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: 28,
            bottom: 0,
            left: "50%",
            borderLeft: `1px dashed ${THEME.default.stroke}`,
            pointerEvents: "none",
          }}
        />
      )}
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

function CompoundIcon({ variant, color }: { variant: "compound" | "parallel"; color: string }) {
  if (variant === "parallel") {
    return (
      <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
        <rect x={1} y={1} width={4} height={10} rx={1} fill={color} />
        <rect x={7} y={1} width={4} height={10} rx={1} fill={color} />
      </svg>
    );
  }
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
      <rect x={1} y={1} width={10} height={10} rx={2} fill="none" stroke={color} strokeWidth={1.25} />
      <rect x={3.5} y={3.5} width={5} height={5} rx={1} fill={color} />
    </svg>
  );
}

export const CompoundNode = memo(CompoundNodeImpl);
