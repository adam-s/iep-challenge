"use client";

import { THEME } from "../theme";

/**
 * Stately-style entry marker: filled circle + curved arrow pointing right
 * into the host node. Rendered absolutely-positioned on the left edge of the
 * initial state node (sticks out by ~28px to the left). Pure SVG paint;
 * doesn't participate in xyflow's edge routing.
 */
export function InitialMarker() {
  return (
    <svg
      aria-hidden
      width={32}
      height={28}
      viewBox="0 0 32 28"
      style={{
        position: "absolute",
        left: -34,
        top: "50%",
        transform: "translateY(-50%)",
        pointerEvents: "none",
      }}
    >
      <circle cx={5} cy={14} r={4.5} fill={THEME.initial.fill} />
      <path
        d="M 9 14 C 16 14, 18 14, 27 14"
        fill="none"
        stroke={THEME.initial.stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <path
        d="M 23 10 L 29 14 L 23 18 Z"
        fill={THEME.initial.fill}
      />
    </svg>
  );
}
