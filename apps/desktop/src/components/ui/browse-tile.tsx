import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Browse tile — full-bleed abstract chart-art background + uppercase
 * label at bottom-center. CR Insights browse-by-category pattern.
 *
 * `art` is an SVG ReactNode rendered behind the label, occupying the
 * entire tile. Tiles are 2-up on tablet, 3-up on desktop.
 */
export function BrowseTile({
  label,
  art,
  href,
  background = "var(--color-data)",
  selected = false,
}: {
  label: string;
  art: ReactNode;
  href: string;
  background?: string;
  selected?: boolean;
}) {
  return (
    <Link
      href={href}
      style={{
        position: "relative",
        display: "block",
        height: 180,
        borderRadius: 10,
        overflow: "hidden",
        background,
        textDecoration: "none",
        boxShadow: selected
          ? `0 0 0 3px var(--color-data), 0 0 0 5px var(--color-surface)`
          : "0 1px 0 var(--color-hairline)",
        transition: "transform 120ms ease, box-shadow 120ms ease",
      }}
      aria-label={label}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.85,
          color: "rgba(255,255,255,0.65)",
        }}
      >
        {art}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "14px 16px",
          background:
            "linear-gradient(to top, rgba(0,0,0,0.20), rgba(0,0,0,0) 60%)",
          color: "#ffffff",
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------
 * Art pieces — abstract chart-art SVGs, one per template kind. White-
 * ish stroke/fill over the tile background. Designed to be readable
 * at 180px tall.
 * ------------------------------------------------------------------ */

export function BarsArt() {
  const bars = [22, 56, 40, 70, 48, 90, 36, 64];
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      {bars.map((h, i) => (
        <rect
          key={i}
          x={10 + i * 23}
          y={120 - h}
          width={16}
          height={h}
          rx={2}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

export function DotsArt() {
  const cols = 8;
  const rows = 4;
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      {Array.from({ length: rows * cols }).map((_, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = 12 + c * 24;
        const y = 16 + r * 26;
        const fill = (r + c) % 2 === 0 ? "currentColor" : "rgba(255,255,255,0.35)";
        return <circle key={idx} cx={x} cy={y} r={5 + (c % 3)} fill={fill} />;
      })}
    </svg>
  );
}

export function CurveArt() {
  // A single sweeping curve over the tile.
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      <path
        d="M 0 92 Q 40 12, 80 52 T 160 28 T 220 60"
        fill="none"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinecap="round"
      />
      {[
        [10, 90],
        [50, 30],
        [90, 55],
        [130, 30],
        [170, 38],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={5} fill="#ffffff" stroke="currentColor" strokeWidth={2} />
      ))}
    </svg>
  );
}

export function GridArt() {
  // Interval-grid feel: 4 rows × 10 cells, sparsely filled.
  const cells: Array<[number, number, boolean]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 10; c++) {
      cells.push([r, c, (r * 3 + c * 2) % 5 < 2]);
    }
  }
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      {cells.map(([r, c, on], i) => (
        <rect
          key={i}
          x={10 + c * 18}
          y={14 + r * 22}
          width={14}
          height={18}
          rx={2}
          fill={on ? "currentColor" : "rgba(255,255,255,0.25)"}
        />
      ))}
    </svg>
  );
}

export function StairsArt() {
  // Task-analysis stairs.
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={10 + i * 36}
          y={110 - (i + 1) * 18}
          width={32}
          height={(i + 1) * 18}
          rx={2}
          fill={i === 4 ? "currentColor" : "rgba(255,255,255,0.55)"}
        />
      ))}
    </svg>
  );
}

export function FlowArt() {
  // ABC: three columns of nodes connected by arrows.
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
      {[
        [30, 30],
        [30, 70],
        [100, 30],
        [100, 70],
        [170, 30],
        [170, 70],
      ].map(([cx, cy], i) => (
        <rect
          key={i}
          x={(cx as number) - 24}
          y={(cy as number) - 12}
          width={48}
          height={24}
          rx={4}
          fill="rgba(255,255,255,0.55)"
        />
      ))}
      {[
        [54, 30, 76, 30],
        [54, 70, 76, 70],
        [124, 30, 146, 30],
        [124, 70, 146, 70],
      ].map(([x1, y1, x2, y2], i) => (
        <line
          key={i}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="currentColor"
          strokeWidth={2}
          markerEnd="url(#arrowhead)"
        />
      ))}
      <defs>
        <marker
          id="arrowhead"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>
    </svg>
  );
}
