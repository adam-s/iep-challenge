"use client";

import { useEffect, useMemo, useState } from "react";
import { scaleTime } from "@visx/scale";
import { AxisBottom } from "@visx/axis";
import { Group } from "@visx/group";
import { timeFormat } from "d3-time-format";
import { cn } from "@/lib/utils";
import { useDevClock } from "./DevClockProvider";

/**
 * Dev-only time machine. A horizontal visx scaleTime + d3 axis with a
 * draggable handle. Sliding writes the `iep_rg_clock` cookie and refreshes
 * the route so server components re-render with the new "as of".
 *
 * Mounted in the sidebar; auto-hides outside development. Pointer events stop
 * at the panel so dragging the handle never accidentally drags the sidebar.
 */
// ±90 days around the real wall clock. Plenty of headroom for "what does
// 3 weeks from now look like" and "show me last quarter's overdue."
const DAY = 86_400_000;
const WINDOW_BEFORE = 90 * DAY;
const WINDOW_AFTER = 90 * DAY;

export function TimeMachine({ collapsed }: { collapsed?: boolean }) {
  const { overrideMs, setOverride, clearOverride } = useDevClock();
  const wallNow = useWallClockTick();

  // Snapshot the wall-clock anchor on the client only — `Date.now()` differs
  // between SSR and the first client render, so reading it during render or
  // in useState's lazy initializer produces a hydration mismatch on the
  // visx scale's tick positions. Render nothing until we have a stable
  // client-side anchor.
  const [anchorMs, setAnchorMs] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setAnchorMs(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const domainStart = useMemo(
    () => (anchorMs == null ? null : new Date(anchorMs - WINDOW_BEFORE)),
    [anchorMs],
  );
  const domainEnd = useMemo(
    () => (anchorMs == null ? null : new Date(anchorMs + WINDOW_AFTER)),
    [anchorMs],
  );

  // Live value: during a drag, this beats the committed override so the
  // readout + handle position track the pointer smoothly. Cleared on
  // drag-end (which writes the override).
  const [dragMs, setDragMs] = useState<number | null>(null);
  const effectiveMs = dragMs ?? overrideMs ?? wallNow;

  // Pre-anchor render: nothing client-rendered uses the scale yet. Keep the
  // server HTML and the first client render visually identical (just a
  // skeleton placeholder) so React doesn't trip over its hydration check.
  if (anchorMs == null || domainStart == null || domainEnd == null) {
    return <div className="h-[120px] rounded-md border border-border-hairline bg-bg-surface-muted" />;
  }

  // Layout — collapsed sidebar (icon mode) renders just a date chip.
  if (collapsed) {
    return (
      <div className="px-2">
        <DateChip ms={effectiveMs} overridden={overrideMs != null} />
      </div>
    );
  }

  const WIDTH = 220;
  const HEIGHT = 48;
  const PAD_X = 8;
  const TRACK_Y = 22;

  const scale = scaleTime({
    domain: [domainStart, domainEnd],
    range: [PAD_X, WIDTH - PAD_X],
  });

  const handleX = scale(new Date(effectiveMs));
  const realNowX = scale(new Date(anchorMs));

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    updateFromPointer(e);
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.buttons !== 1) return;
    updateFromPointer(e);
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.target as Element).releasePointerCapture(e.pointerId);
    if (dragMs != null) {
      setOverride(dragMs);
      setDragMs(null);
    }
  };

  function updateFromPointer(e: React.PointerEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(PAD_X, Math.min(WIDTH - PAD_X, e.clientX - rect.left));
    const d = scale.invert(x);
    setDragMs(snapToSixHours(d.getTime()));
  }

  const onKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const step =
      e.shiftKey ? 7 * DAY : e.altKey ? DAY / 24 : DAY; // shift = week, alt = hour, default = day
    let delta = 0;
    if (e.key === "ArrowLeft") delta = -step;
    else if (e.key === "ArrowRight") delta = step;
    else return;
    e.preventDefault();
    setOverride(snapToSixHours((overrideMs ?? wallNow) + delta));
  };

  return (
    <div
      className="flex flex-col gap-1.5 rounded-md border border-border-hairline bg-bg-surface-muted px-2 py-2"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-microtext uppercase tracking-wide text-fg-muted">
          Time machine
        </span>
        {overrideMs != null ? (
          <button
            type="button"
            onClick={clearOverride}
            className="text-microtext text-fg-muted underline-offset-2 hover:text-fg-default hover:underline"
          >
            Reset
          </button>
        ) : (
          <span className="text-microtext text-fg-muted">live</span>
        )}
      </div>

      <DateChip ms={effectiveMs} overridden={overrideMs != null} />

      <svg
        role="slider"
        aria-label="Set effective date"
        aria-valuemin={domainStart.getTime()}
        aria-valuemax={domainEnd.getTime()}
        aria-valuenow={effectiveMs}
        aria-valuetext={formatLong(new Date(effectiveMs))}
        tabIndex={0}
        width={WIDTH}
        height={HEIGHT}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={onKeyDown}
        style={{ touchAction: "none", cursor: "ew-resize" }}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-info-solid"
      >
        {/* Track */}
        <line
          x1={PAD_X}
          y1={TRACK_Y}
          x2={WIDTH - PAD_X}
          y2={TRACK_Y}
          stroke="var(--border-default)"
          strokeWidth={2}
          strokeLinecap="round"
        />
        {/* Real-now tick */}
        <line
          x1={realNowX}
          y1={TRACK_Y - 6}
          x2={realNowX}
          y2={TRACK_Y + 6}
          stroke="var(--fg-muted)"
          strokeWidth={1}
        />
        {/* Axis ticks (month boundaries) */}
        <Group>
          <AxisBottom
            scale={scale}
            top={TRACK_Y + 8}
            stroke="var(--border-hairline)"
            tickStroke="var(--border-hairline)"
            tickLength={3}
            numTicks={4}
            tickLabelProps={() => ({
              fill: "var(--fg-subtle)",
              fontSize: 9,
              textAnchor: "middle",
              dy: "0.4em",
            })}
            tickFormat={(d) =>
              tickFormatter(d instanceof Date ? d : new Date(Number(d)))
            }
          />
        </Group>
        {/* Handle */}
        <circle
          cx={handleX}
          cy={TRACK_Y}
          r={7}
          fill="var(--bg-surface)"
          stroke="var(--status-info-solid)"
          strokeWidth={2}
        />
        <circle
          cx={handleX}
          cy={TRACK_Y}
          r={2.5}
          fill="var(--status-info-solid)"
        />
      </svg>

      <div className="flex items-center justify-between gap-1 text-microtext text-fg-muted">
        <QuickButton label="−1d" onClick={() => bump(-DAY)} />
        <QuickButton label="−1h" onClick={() => bump(-DAY / 24)} />
        <QuickButton label="Now" onClick={clearOverride} disabled={overrideMs == null} />
        <QuickButton label="+1h" onClick={() => bump(DAY / 24)} />
        <QuickButton label="+1d" onClick={() => bump(DAY)} />
      </div>
    </div>
  );

  function bump(deltaMs: number) {
    const base = overrideMs ?? wallNow;
    setOverride(snapToSixHours(base + deltaMs));
  }
}

function QuickButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "rounded-sm border border-border-hairline bg-bg-surface px-1.5 py-0.5 transition-colors",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "hover:border-status-info-border hover:bg-status-info-surface hover:text-status-info-fg",
      )}
    >
      {label}
    </button>
  );
}

function DateChip({ ms, overridden }: { ms: number; overridden: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-sm border px-2 py-1 text-label",
        overridden
          ? "border-status-info-border bg-status-info-surface text-status-info-fg"
          : "border-border-hairline bg-bg-surface text-fg-default",
      )}
    >
      <span className="font-mono text-microtext">
        {formatShortDate(new Date(ms))}
      </span>
      <span className="text-microtext text-fg-muted">
        {formatTime(new Date(ms))} · {overridden ? "overridden" : "wall clock"}
      </span>
    </div>
  );
}

function useWallClockTick(): number {
  // Re-render once a minute so the "live" readout doesn't go stale. No effect
  // on render cost for the rest of the tree since this is local state.
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return tick;
}

const formatShortDate = timeFormat("%a %b %-d, %Y");
const formatTime = timeFormat("%-I:%M %p");
const formatLong = timeFormat("%a %b %-d %Y at %-I:%M %p");

function tickFormatter(d: Date): string {
  // Show year on January, month name otherwise.
  return d.getMonth() === 0 ? d.getFullYear().toString() : timeFormat("%b")(d);
}

function snapToSixHours(ms: number): number {
  const ONE_HOUR = 60 * 60 * 1000;
  return Math.round(ms / ONE_HOUR) * ONE_HOUR;
}
