/**
 * Stately/XState-style palette for the lifecycle chart. Light mode only.
 * Hex values are explicit so SVG fills resolve regardless of which CSS-token
 * system the host app uses.
 */
interface NodeTone {
  fill: string; // body background
  titleBar: string; // title-strip background
  stroke: string; // outer border
  text: string; // primary text
  mutedText: string; // secondary text (state-key mono)
}

interface FinalTone {
  fill: string;
  stroke: string;
  innerFill: string;
}

interface EdgePalette {
  default: string;
  current: string;
  visited: string;
  latest: string;
  muted: string;
}

interface Theme {
  default: NodeTone;
  current: NodeTone;
  visited: NodeTone;
  final: FinalTone;
  edge: EdgePalette;
  initial: { stroke: string; fill: string };
  background: { canvas: string; grid: string; frame: string };
  pill: { fill: string; stroke: string; text: string; mutedText: string };
}

export const THEME: Theme = {
  default: {
    fill: "#FFFFFF",
    titleBar: "#F7F8FA",
    stroke: "#CBD5E1",
    text: "#111827",
    mutedText: "#64748B",
  },
  current: {
    fill: "#FFFFFF",
    titleBar: "#F3F8FF",
    stroke: "#2F80ED",
    text: "#123B77",
    mutedText: "#1D5FBF",
  },
  visited: {
    fill: "#FFFFFF",
    titleBar: "#F1FBF7",
    stroke: "#10B981",
    text: "#075E46",
    mutedText: "#047857",
  },
  final: {
    fill: "#FFFFFF",
    stroke: "#334155",
    innerFill: "#334155",
  },
  edge: {
    default: "#94A3B8",
    current: "#2F80ED",
    visited: "#10B981",
    latest: "#059669",
    muted: "#CBD5E1",
  },
  initial: {
    stroke: "#334155",
    fill: "#334155",
  },
  background: {
    canvas: "#FCFCFD",
    grid: "#E7ECF3",
    frame: "#D7DEE8",
  },
  pill: {
    fill: "#FFFFFF",
    stroke: "#C9D2DF",
    text: "#111827",
    mutedText: "#64748B",
  },
};
