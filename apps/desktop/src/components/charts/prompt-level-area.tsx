"use client";

import { Group } from "@visx/group";
import { ParentSize } from "@visx/responsive";
import { scaleLinear, scaleTime } from "@visx/scale";
import { AxisBottom } from "@visx/axis";
import { extent } from "d3-array";

/**
 * Stacked-area chart of prompt-level frequency per session for trial-
 * by-trial goals with showPromptLevels=true.
 *
 * Reads as "is the student moving from heavy supports → independent
 * over time?" The desirable shape is a *bottom band that grows*
 * (independent at the bottom of the stack, gaining share over time).
 */

const LEVEL_ORDER = [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
] as const;
const LEVEL_LABEL: Record<string, string> = {
  independent: "I",
  verbal: "V",
  gestural: "G",
  model: "M",
  partial_physical: "Pp",
  full_physical: "Pf",
};
// Subtle ramp from --color-data (independent, top of the desirable
// stack) → muted gray (full physical). Stays color-disciplined.
const LEVEL_FILL: Record<string, string> = {
  independent: "var(--color-data)",
  verbal: "color-mix(in srgb, var(--color-data) 70%, white)",
  gestural: "color-mix(in srgb, var(--color-data) 45%, white)",
  model: "color-mix(in srgb, var(--color-data) 25%, var(--color-muted))",
  partial_physical: "color-mix(in srgb, var(--color-muted) 65%, white)",
  full_physical: "var(--color-muted)",
};

export function PromptLevelArea({
  sessions,
  height = 180,
}: {
  sessions: Array<{
    capturedAt: number;
    trials: Array<{ response: string; promptLevel?: string }>;
  }>;
  height?: number;
}) {
  if (sessions.length === 0) {
    return null;
  }
  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        padding: "16px 18px",
      }}
    >
      <div className="label-eyebrow" style={{ paddingBottom: 8 }}>
        Prompt-level distribution
      </div>
      <Legend />
      <div style={{ width: "100%" }}>
        <ParentSize>
          {({ width }) =>
            width < 200 ? null : (
              <ChartBody width={width} height={height} sessions={sessions} />
            )
          }
        </ParentSize>
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 8,
        fontSize: 11,
        color: "var(--color-muted)",
      }}
    >
      {LEVEL_ORDER.map((lv) => (
        <span key={lv} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span
            style={{
              display: "inline-block",
              width: 10,
              height: 10,
              background: LEVEL_FILL[lv]!,
              borderRadius: 2,
            }}
          />
          {LEVEL_LABEL[lv]} — {lv.replace("_", " ")}
        </span>
      ))}
    </div>
  );
}

function ChartBody({
  width,
  height,
  sessions,
}: {
  width: number;
  height: number;
  sessions: Array<{
    capturedAt: number;
    trials: Array<{ response: string; promptLevel?: string }>;
  }>;
}) {
  const m = { top: 8, right: 16, bottom: 28, left: 8 };
  const innerW = Math.max(10, width - m.left - m.right);
  const innerH = Math.max(10, height - m.top - m.bottom);

  const rows = sessions.slice().sort((a, b) => a.capturedAt - b.capturedAt);
  const [xMin, xMax] = extent(rows, (r) => r.capturedAt) as [number, number];
  const xScale = scaleTime({ domain: [xMin, xMax], range: [0, innerW] });
  const yScale = scaleLinear({ domain: [0, 1], range: [innerH, 0] });

  // For each session, compute the share of each level among trials
  // that received a prompt level (correct trials with no level are
  // attributed to "independent" since "+" with no help defaults there).
  const shares = rows.map((r) => {
    const counts: Record<string, number> = Object.fromEntries(
      LEVEL_ORDER.map((l) => [l, 0]),
    );
    for (const t of r.trials) {
      const lv = t.promptLevel ?? (t.response === "+" ? "independent" : null);
      if (lv && lv in counts) counts[lv]! += 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
    const share: Record<string, number> = {};
    for (const l of LEVEL_ORDER) share[l] = counts[l]! / total;
    return { capturedAt: r.capturedAt, share };
  });

  // Build stacked polygons in display order: independent at the bottom
  // (desirable goal — independent share grows over time at the bottom).
  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label="Prompt level distribution"
      style={{ display: "block" }}
    >
      <Group left={m.left} top={m.top}>
        {LEVEL_ORDER.map((lv, idx) => {
          // Cumulative bottom at each x = sum of shares of *earlier* levels
          // (more independent) at that x. So independent has bottom=0.
          const pathPoints = shares.map((s) => {
            let bottom = 0;
            for (let i = 0; i < idx; i++) bottom += s.share[LEVEL_ORDER[i]!] ?? 0;
            const top = bottom + (s.share[lv] ?? 0);
            return { x: xScale(s.capturedAt), yTop: yScale(top), yBot: yScale(bottom) };
          });
          if (pathPoints.length < 2) return null;
          const dTop = pathPoints
            .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.yTop}`)
            .join(" ");
          const dBot = pathPoints
            .slice()
            .reverse()
            .map((p, i) => `${i === 0 ? "L" : "L"}${p.x},${p.yBot}`)
            .join(" ");
          return (
            <path key={lv} d={`${dTop} ${dBot} Z`} fill={LEVEL_FILL[lv]!} opacity={0.95} />
          );
        })}
        <AxisBottom
          top={innerH}
          scale={xScale}
          numTicks={Math.max(2, Math.floor(innerW / 100))}
          stroke="var(--color-hairline)"
          tickStroke="var(--color-hairline)"
          tickLabelProps={() => ({
            fill: "var(--color-muted)",
            fontSize: 10,
            fontFamily: "var(--font-geist-sans, system-ui)",
            textAnchor: "middle",
            dy: 12,
          })}
        />
      </Group>
    </svg>
  );
}
