import type { LayoutedEdge } from "./elk-layout";
import type { StateChartEdge } from "./extractMachineGraph";

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EdgeLabelState {
  isCurrent: boolean;
  isVisited: boolean;
  isLatest: boolean;
  loopIndex: number;
  parallelIndex: number;
  parallelCount: number;
}

export interface EdgeLabelPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LabelCandidate {
  x: number;
  y: number;
  rank: number;
  offset: number;
}

export function placeEdgeLabels(
  edges: LayoutedEdge[],
  stateByEdgeId: Map<string, EdgeLabelState>,
  nodeBounds: Map<string, Bounds>,
  /**
   * Obstacles that label rectangles should not overlap. Defaults to every
   * value in `nodeBounds`. Callers can pass a filtered list (e.g. excluding
   * compound parent frames) so labels are free to sit inside a subchart
   * without being scored as colliding with its container.
   */
  collisionBounds?: Bounds[],
): Map<string, EdgeLabelPlacement> {
  const placements = new Map<string, EdgeLabelPlacement>();
  const obstacles = collisionBounds ?? Array.from(nodeBounds.values());
  const claimed: Bounds[] = [];
  const items = edges
    .filter((edge) => edge.data.event)
    .map((edge, order) => ({
      edge,
      order,
      state: stateByEdgeId.get(edge.id) ?? {
        isCurrent: false,
        isVisited: false,
        isLatest: false,
        loopIndex: 0,
        parallelIndex: 0,
        parallelCount: 1,
      },
    }))
    .sort((a, b) => {
      const byPriority = placementPriority(a.state) - placementPriority(b.state);
      if (byPriority !== 0) return byPriority;
      return estimatedEdgeY(a.edge) - estimatedEdgeY(b.edge) || a.order - b.order;
    });

  for (const item of items) {
    const size = estimateRenderedLabelSize(item.edge.data);
    const candidates = labelCandidates(item.edge, item.state, nodeBounds, size);
    let best = candidates[0] ?? {
      x: estimatedEdgeX(item.edge),
      y: estimatedEdgeY(item.edge),
      rank: 0,
      offset: 0,
    };
    let bestScore = scoreLabelCandidate(best, size, obstacles, claimed);

    for (const candidate of candidates.slice(1)) {
      const score = scoreLabelCandidate(candidate, size, obstacles, claimed);
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }

    const placement = { x: best.x, y: best.y, ...size };
    placements.set(item.edge.id, placement);
    claimed.push(inflate(toRect(placement), 5));
  }

  return placements;
}

function placementPriority(state: EdgeLabelState): number {
  if (state.isLatest) return 0;
  if (state.isCurrent) return 1;
  if (state.isVisited) return 2;
  return 3;
}

function labelCandidates(
  edge: LayoutedEdge,
  state: EdgeLabelState,
  nodeBounds: Map<string, Bounds>,
  size: { width: number; height: number },
): LabelCandidate[] {
  const candidates: LabelCandidate[] = [];
  const sourceBounds = nodeBounds.get(edge.source);
  const targetBounds = nodeBounds.get(edge.target);
  const section = edge.sections[0];
  const points = section
    ? [section.startPoint, ...(section.bendPoints ?? []), section.endPoint]
    : [];

  if (edge.source === edge.target && sourceBounds) {
    candidates.push(...selfLoopLabelCandidates(sourceBounds, state.loopIndex, size));
  }

  if (edge.label) {
    candidates.push({
      x: edge.label.x + edge.label.width / 2,
      y: edge.label.y + edge.label.height / 2,
      rank: edge.source === edge.target ? 18 : 0,
      offset: 0,
    });
  }

  if (
    edge.source !== edge.target &&
    sourceBounds &&
    targetBounds &&
    points.length >= 2 &&
    pointInsideBounds(points[0], sourceBounds) &&
    pointInsideBounds(points[points.length - 1], targetBounds)
  ) {
    candidates.push(
      ...pathLabelCandidates(points, parallelLabelOffset(state.parallelIndex, state.parallelCount)),
    );
  }

  if (points.length >= 2) {
    const middle = pointAtPathRatio(points, 0.5).point;
    candidates.push({ x: middle.x, y: middle.y, rank: 220, offset: 0 });
  }

  return candidates;
}

function selfLoopLabelCandidates(
  bounds: Bounds,
  index: number,
  size: { width: number; height: number },
): LabelCandidate[] {
  const centerX = bounds.x + bounds.width / 2;
  const topY = bounds.y - 32 - index * 32;
  const rightX = bounds.x + bounds.width + size.width / 2 + 32 + index * 10;
  const leftX = bounds.x - size.width / 2 - 32 - index * 10;

  return [
    { x: centerX + 34, y: topY, rank: 0, offset: 0 },
    { x: rightX, y: bounds.y + bounds.height / 2 - 10 + index * 28, rank: 2, offset: 0 },
    { x: centerX, y: topY - 26, rank: 3, offset: 0 },
    { x: leftX, y: bounds.y + bounds.height / 2 - 10 + index * 28, rank: 5, offset: 0 },
  ];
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
        rank: ratioIndex * 14 + offsetIndex + 6,
        offset,
      });
    });
  });

  return candidates;
}

function labelOffsets(laneOffset: number): number[] {
  const base = [laneOffset, laneOffset - 26, laneOffset + 26, -44, 44, -64, 64, 0];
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
  return (index - (count - 1) / 2) * 34;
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
  claimedLabels: Bounds[],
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
      score += 12_000 + overlapArea(rect, node);
      continue;
    }
    const gap = rectGap(rect, node);
    if (gap < 10) score += (10 - gap) * 28;
  }

  for (const label of claimedLabels) {
    if (intersects(rect, label)) {
      score += 9_000 + overlapArea(rect, label);
      continue;
    }
    const gap = rectGap(rect, label);
    if (gap < 5) score += (5 - gap) * 40;
  }

  return score;
}

function estimateRenderedLabelSize(edge: StateChartEdge): { width: number; height: number } {
  const text = edge.guard ? `${edge.event} if ${edge.guard}` : edge.event;
  return {
    width: Math.min(360, Math.max(82, text.length * 7 + 28)),
    height: 26,
  };
}

function estimatedEdgeX(edge: LayoutedEdge): number {
  if (edge.label) return edge.label.x + edge.label.width / 2;
  const section = edge.sections[0];
  if (!section) return 0;
  return (section.startPoint.x + section.endPoint.x) / 2;
}

function estimatedEdgeY(edge: LayoutedEdge): number {
  if (edge.label) return edge.label.y + edge.label.height / 2;
  const section = edge.sections[0];
  if (!section) return 0;
  return (section.startPoint.y + section.endPoint.y) / 2;
}

function toRect(placement: EdgeLabelPlacement): Bounds {
  return {
    x: placement.x - placement.width / 2,
    y: placement.y - placement.height / 2,
    width: placement.width,
    height: placement.height,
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
