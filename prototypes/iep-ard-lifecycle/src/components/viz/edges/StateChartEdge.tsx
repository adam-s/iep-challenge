"use client";

import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import type { ElkEdgeSection } from "@/lib/viz/elk-layout";
import type { StateChartEdge as MachineEdge } from "@/lib/viz/extractMachineGraph";
import { THEME } from "../theme";

export interface StateChartEdgeData extends Record<string, unknown> {
  edge: MachineEdge;
  sections: ElkEdgeSection[];
  label?: { x: number; y: number; width: number; height: number };
  labelAnchor?: { x: number; y: number; width: number; height: number };
  sourceBounds: Bounds;
  targetBounds: Bounds;
  allNodeBounds: Bounds[];
  isCurrent: boolean;
  isVisited: boolean;
  isLatest: boolean;
  loopIndex: number;
  parallelIndex: number;
  parallelCount: number;
}

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

type FlowStateChartEdge = Edge<StateChartEdgeData, "statechart">;

function StateChartEdgeImpl(props: EdgeProps<FlowStateChartEdge>) {
  const render = props.data;
  const isSelfLoop = props.source === props.target;
  const fallback = getSmoothStepPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    sourcePosition: props.sourcePosition,
    targetX: props.targetX,
    targetY: props.targetY,
    targetPosition: props.targetPosition,
    borderRadius: 14,
    offset: 18,
  });
  const section = render?.sections[0];
  const points = section
    ? [section.startPoint, ...(section.bendPoints ?? []), section.endPoint]
    : [];
  const loop = isSelfLoop ? selfLoopPath(props, render?.loopIndex ?? 0) : null;
  const canUseElkPath =
    !isSelfLoop &&
    !!render &&
    points.length >= 2 &&
    pointInsideBounds(points[0], render.sourceBounds) &&
    pointInsideBounds(points[points.length - 1], render.targetBounds);
  const edgePath = loop?.path ?? (canUseElkPath ? roundedPath(points, 12) : fallback[0]);
  const labelPoint =
    render?.labelAnchor ??
    loop?.labelPoint ??
    chooseLabelPoint({
      render,
      points: canUseElkPath ? points : [],
      fallbackPoint: { x: fallback[1], y: fallback[2] },
    });
  const tone = edgeTone(render);

  return (
    <>
      <BaseEdge
        id={props.id}
        path={edgePath}
        markerEnd={props.markerEnd}
        interactionWidth={28}
        style={{
          ...props.style,
          stroke: tone.stroke,
          strokeWidth: tone.strokeWidth,
          opacity: tone.opacity,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        }}
      />
      {render?.edge.event ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelPoint.x}px, ${labelPoint.y}px)`,
              zIndex: labelZIndex(render),
              pointerEvents: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              maxWidth: 360,
              borderRadius: 999,
              border: `1px solid ${tone.labelBorder}`,
              background: tone.labelFill,
              boxShadow: "0 5px 16px rgba(15,23,42,0.08)",
              color: tone.labelText,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1,
              padding: "6px 9px",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                minWidth: 0,
              }}
            >
              {render.edge.event}
            </span>
            {render.edge.guard ? (
              <span
                style={{
                  color: tone.guardText,
                  fontWeight: 600,
                  minWidth: 0,
                }}
              >
                if {render.edge.guard}
              </span>
            ) : null}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

function labelZIndex(render: StateChartEdgeData | undefined): number {
  if (render?.isLatest) return 24;
  if (render?.isCurrent) return 22;
  if (render?.isVisited) return 18;
  return 14;
}

function selfLoopPath(
  props: EdgeProps<FlowStateChartEdge>,
  index: number,
): { path: string; labelPoint: { x: number; y: number } } {
  const lift = 42 + index * 26;
  const spread = 70 + index * 30;
  const sourceX = props.sourceX;
  const sourceY = props.sourceY;
  const targetX = props.targetX;
  const targetY = props.targetY;
  const rightX = Math.max(sourceX, targetX) + spread;
  const topY = Math.min(sourceY, targetY) - lift;
  const midX = (sourceX + targetX) / 2;

  return {
    path:
      `M ${sourceX} ${sourceY}` +
      ` C ${rightX} ${sourceY}, ${rightX} ${topY}, ${midX} ${topY}` +
      ` C ${targetX} ${topY}, ${targetX} ${targetY}, ${targetX} ${targetY}`,
    labelPoint: { x: midX + 34, y: topY },
  };
}

function chooseLabelPoint({
  render,
  points,
  fallbackPoint,
}: {
  render: StateChartEdgeData | undefined;
  points: Array<{ x: number; y: number }>;
  fallbackPoint: { x: number; y: number };
}): { x: number; y: number } {
  if (!render) return fallbackPoint;

  const labelSize = estimateRenderedLabelSize(render.edge);
  const candidates: LabelCandidate[] = [];
  const laneOffset = parallelLabelOffset(render.parallelIndex, render.parallelCount);

  if (render.label) {
    candidates.push({
      x: render.label.x + render.label.width / 2,
      y: render.label.y + render.label.height / 2,
      rank: 0,
      offset: 0,
    });
  }
  if (points.length >= 2) {
    candidates.push(...pathLabelCandidates(points, laneOffset));
  }
  candidates.push(...fallbackLabelCandidates(fallbackPoint, laneOffset));

  let best = candidates[0] ?? { ...fallbackPoint, rank: 0, offset: 0 };
  const nodeBounds = render.allNodeBounds ?? [render.sourceBounds, render.targetBounds];
  let bestScore = scoreLabelCandidate(best, labelSize, nodeBounds);
  for (const candidate of candidates.slice(1)) {
    const score = scoreLabelCandidate(candidate, labelSize, nodeBounds);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return { x: best.x, y: best.y };
}

interface LabelCandidate {
  x: number;
  y: number;
  rank: number;
  offset: number;
}

function pathLabelCandidates(
  points: Array<{ x: number; y: number }>,
  laneOffset: number,
): LabelCandidate[] {
  const ratios = [0.5, 0.42, 0.58, 0.32, 0.68, 0.22, 0.78, 0.12, 0.88];
  const offsets = labelOffsets(laneOffset);
  const candidates: LabelCandidate[] = [];

  ratios.forEach((ratio, ratioIndex) => {
    const sample = pointAtPathRatio(points, ratio);
    const normal = segmentNormal(sample.start, sample.end);
    offsets.forEach((offset, offsetIndex) => {
      candidates.push({
        x: sample.point.x + normal.x * offset,
        y: sample.point.y + normal.y * offset,
        rank: ratioIndex * 12 + offsetIndex,
        offset,
      });
    });
  });

  return candidates;
}

function fallbackLabelCandidates(
  point: { x: number; y: number },
  laneOffset: number,
): LabelCandidate[] {
  return labelOffsets(laneOffset).map((offset, index) => ({
    x: point.x,
    y: point.y + offset,
    rank: 200 + index,
    offset,
  }));
}

function labelOffsets(laneOffset: number): number[] {
  const base = [laneOffset, laneOffset - 22, laneOffset + 22, -34, 34, -52, 52, 0];
  const seen = new Set<number>();
  return base.filter((value) => {
    const rounded = Math.round(value);
    if (seen.has(rounded)) return false;
    seen.add(rounded);
    return true;
  });
}

function parallelLabelOffset(index: number, count: number): number {
  if (count <= 1) return 0;
  return (index - (count - 1) / 2) * 30;
}

function pointAtPathRatio(
  points: Array<{ x: number; y: number }>,
  ratio: number,
): {
  point: { x: number; y: number };
  start: { x: number; y: number };
  end: { x: number; y: number };
} {
  const segments = points.slice(1).map((point, index) => ({
    start: points[index],
    end: point,
    length: distance(points[index], point),
  }));
  const total = segments.reduce((sum, segment) => sum + segment.length, 0);
  let remaining = total * ratio;

  for (const segment of segments) {
    if (remaining <= segment.length || segment === segments[segments.length - 1]) {
      const segmentRatio = segment.length === 0 ? 0 : remaining / segment.length;
      return {
        point: {
          x: segment.start.x + (segment.end.x - segment.start.x) * segmentRatio,
          y: segment.start.y + (segment.end.y - segment.start.y) * segmentRatio,
        },
        start: segment.start,
        end: segment.end,
      };
    }
    remaining -= segment.length;
  }

  return {
    point: points[Math.floor(points.length / 2)],
    start: points[0],
    end: points[points.length - 1],
  };
}

function segmentNormal(
  start: { x: number; y: number },
  end: { x: number; y: number },
): { x: number; y: number } {
  const direction = unit(end.x - start.x, end.y - start.y);
  if (direction.x === 0 && direction.y === 0) return { x: 0, y: -1 };
  return { x: -direction.y, y: direction.x };
}

function scoreLabelCandidate(
  candidate: LabelCandidate,
  size: { width: number; height: number },
  nodeBounds: Bounds[],
): number {
  const rect = {
    x: candidate.x - size.width / 2,
    y: candidate.y - size.height / 2,
    width: size.width,
    height: size.height,
  };
  let score = candidate.rank * 6 + Math.abs(candidate.offset) * 0.4;

  for (const bounds of nodeBounds) {
    const node = inflate(bounds, 10);
    if (intersects(rect, node)) {
      score += 10_000 + overlapArea(rect, node);
      continue;
    }
    const gap = rectGap(rect, node);
    if (gap < 10) score += (10 - gap) * 28;
  }

  return score;
}

function estimateRenderedLabelSize(edge: MachineEdge): { width: number; height: number } {
  const text = edge.guard ? `${edge.event} if ${edge.guard}` : edge.event;
  return {
    width: Math.min(360, Math.max(82, text.length * 7 + 28)),
    height: 26,
  };
}

function inflate(bounds: Bounds, amount: number): Bounds {
  return {
    x: bounds.x - amount,
    y: bounds.y - amount,
    width: bounds.width + amount * 2,
    height: bounds.height + amount * 2,
  };
}

function intersects(a: Bounds, b: Bounds): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function overlapArea(a: Bounds, b: Bounds): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
}

function rectGap(a: Bounds, b: Bounds): number {
  const dx = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width), 0);
  const dy = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height), 0);
  return Math.hypot(dx, dy);
}

function edgeTone(render: StateChartEdgeData | undefined) {
  if (render?.isLatest) {
    return {
      stroke: THEME.edge.latest,
      strokeWidth: 2.4,
      opacity: 1,
      labelFill: THEME.edge.latest,
      labelBorder: THEME.edge.latest,
      labelText: "#FFFFFF",
      guardText: "rgba(255,255,255,0.82)",
    };
  }
  if (render?.isCurrent) {
    return {
      stroke: THEME.edge.current,
      strokeWidth: 2.2,
      opacity: 0.98,
      labelFill: THEME.edge.current,
      labelBorder: THEME.edge.current,
      labelText: "#FFFFFF",
      guardText: "rgba(255,255,255,0.82)",
    };
  }
  if (render?.isVisited) {
    return {
      stroke: THEME.edge.visited,
      strokeWidth: 2,
      opacity: 0.95,
      labelFill: "#F1FBF7",
      labelBorder: "#B7E8D6",
      labelText: "#075E46",
      guardText: "#047857",
    };
  }
  return {
    stroke: THEME.edge.default,
    strokeWidth: 1.6,
    opacity: render?.edge.global ? 0.46 : 0.62,
    labelFill: THEME.pill.fill,
    labelBorder: THEME.pill.stroke,
    labelText: THEME.pill.text,
    guardText: THEME.pill.mutedText,
  };
}

function roundedPath(points: Array<{ x: number; y: number }>, radius: number): string {
  const [first, ...rest] = points;
  let d = `M ${first.x} ${first.y}`;

  for (let i = 0; i < rest.length; i++) {
    const current = rest[i];
    const next = rest[i + 1];
    const prev = points[i];
    if (!next) {
      d += ` L ${current.x} ${current.y}`;
      continue;
    }

    const incoming = unit(current.x - prev.x, current.y - prev.y);
    const outgoing = unit(next.x - current.x, next.y - current.y);
    const incomingLength = distance(prev, current);
    const outgoingLength = distance(current, next);
    const corner = Math.min(radius, incomingLength / 2, outgoingLength / 2);

    const before = {
      x: current.x - incoming.x * corner,
      y: current.y - incoming.y * corner,
    };
    const after = {
      x: current.x + outgoing.x * corner,
      y: current.y + outgoing.y * corner,
    };

    d += ` L ${before.x} ${before.y} Q ${current.x} ${current.y} ${after.x} ${after.y}`;
  }

  return d;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointInsideBounds(point: { x: number; y: number }, bounds: Bounds): boolean {
  const tolerance = 8;
  return (
    point.x >= bounds.x - tolerance &&
    point.x <= bounds.x + bounds.width + tolerance &&
    point.y >= bounds.y - tolerance &&
    point.y <= bounds.y + bounds.height + tolerance
  );
}

function unit(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
}

export const StateChartEdge = memo(StateChartEdgeImpl);
