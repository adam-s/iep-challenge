import * as React from "react";
import { cn } from "../../lib/cn";

// Inline-SVG sparkline. Renders a polyline of normalized values inside a
// fixed-aspect box. No axes, no tooltip, no animation — designed to sit
// in a card header or a row trailing slot. Color comes from currentColor
// so callers govern via Tailwind text-* utilities; the default is the
// muted-foreground token so a card full of sparklines reads quietly.

export interface SparklinePoint {
  value: number;
  label?: string;
}

export interface SparklineProps extends React.ComponentPropsWithoutRef<"svg"> {
  data: SparklinePoint[];
  width?: number;
  height?: number;
  emptyLabel?: string;
}

export const Sparkline = React.forwardRef<SVGSVGElement, SparklineProps>(
  (
    {
      data,
      width = 120,
      height = 28,
      emptyLabel = "no data",
      className,
      ...props
    },
    ref,
  ) => {
    if (data.length === 0) {
      return (
        <span
          className="text-micro text-fg-muted"
          aria-label={emptyLabel}
          role="img"
        >
          —
        </span>
      );
    }

    const padding = 1.5;
    const innerW = width - padding * 2;
    const innerH = height - padding * 2;

    if (data.length === 1) {
      return (
        <svg
          ref={ref}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className={cn("text-fg-muted", className)}
          role="img"
          aria-label={`single value ${data[0].value}`}
          {...props}
        >
          <circle
            cx={width / 2}
            cy={height / 2}
            r={2}
            fill="currentColor"
          />
        </svg>
      );
    }

    const values = data.map((d) => d.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;
    const stepX = innerW / (data.length - 1);
    // Flat series (every value identical) renders along the midline,
    // not the baseline — otherwise three equal values look like a
    // descent to zero. Pick midline only when there's no spread.
    const normalize = (v: number): number =>
      range === 0 ? 0.5 : (v - min) / range;

    const points = data
      .map((d, i) => {
        const x = padding + i * stepX;
        const y = padding + innerH - normalize(d.value) * innerH;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");

    const last = data[data.length - 1];
    const lastX = padding + (data.length - 1) * stepX;
    const lastY = padding + innerH - normalize(last.value) * innerH;

    return (
      <svg
        ref={ref}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("text-fg-muted", className)}
        role="img"
        aria-label={`trend across ${data.length} buckets, latest ${last.value.toFixed(1)}`}
        {...props}
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        <circle cx={lastX} cy={lastY} r={1.75} fill="currentColor" />
      </svg>
    );
  },
);
Sparkline.displayName = "Sparkline";
