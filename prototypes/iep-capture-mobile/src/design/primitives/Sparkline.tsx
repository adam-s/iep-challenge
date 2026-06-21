import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line as SvgLine, Path } from "react-native-svg";
import { useTheme } from "../theme";

// Animated SVG sparkline. Draws the line in on mount via stroke-dashoffset
// (the classic SVG path-reveal trick) and fades the data points in. The
// motion is purposeful — a static line of dots could be a printed report; a
// line that *grows* tells a teacher "this is real progress, look at the
// shape." Animation runs on the UI thread via Reanimated worklets.

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type SparklinePoint = { value: number };

export function Sparkline({
  points,
  width = 96,
  height = 28,
  max,
  showDots = false,
  trendColor,
}: {
  points: SparklinePoint[];
  width?: number;
  height?: number;
  max?: number;
  showDots?: boolean;
  trendColor?: string; // override stroke (e.g. green if rising)
}) {
  const { colors } = useTheme();

  // Derive geometry once per points change. Path string + total length used
  // to drive the dash-offset reveal animation.
  const geom = useMemo(() => computeGeometry(points, width, height, max), [
    points,
    width,
    height,
    max,
  ]);

  const reveal = useSharedValue(geom.length);
  // Re-trigger the reveal animation when the path changes (e.g. switching
  // tabs that mount fresh data).
  const [animKey, setAnimKey] = useState(0);
  useEffect(() => {
    reveal.value = geom.length;
    reveal.value = withTiming(0, {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
    setAnimKey((n) => n + 1);
  }, [geom.length, geom.path, reveal]);

  const animatedPathProps = useAnimatedProps(() => ({
    strokeDashoffset: reveal.value,
  }));

  if (points.length === 0 || geom.path === "") {
    return <View style={{ width, height }} />;
  }

  const stroke = trendColor ?? colors.accent;
  const lastPoint = geom.coords[geom.coords.length - 1];

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {/* Faint baseline so a single-point series still has visual weight */}
        <SvgLine
          x1={0}
          y1={height - 1}
          x2={width}
          y2={height - 1}
          stroke={colors.border}
          strokeWidth={1}
        />

        <AnimatedPath
          d={geom.path}
          stroke={stroke}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={geom.length}
          animatedProps={animatedPathProps}
        />

        {showDots ? (
          <>
            {geom.coords.map((c, i) => (
              <DataDot
                key={`${animKey}-${i}`}
                cx={c.x}
                cy={c.y}
                color={stroke}
                delay={(i / Math.max(1, geom.coords.length)) * 700 + 200}
                isLast={i === geom.coords.length - 1}
              />
            ))}
          </>
        ) : lastPoint ? (
          // Always pulse the latest data point — even with dots-off, it's
          // the most useful focal anchor ("most recent log" = "most relevant").
          <PulseDot cx={lastPoint.x} cy={lastPoint.y} color={stroke} />
        ) : null}
      </Svg>
    </View>
  );
}

function DataDot({
  cx,
  cy,
  color,
  delay,
  isLast,
}: {
  cx: number;
  cy: number;
  color: string;
  delay: number;
  isLast: boolean;
}) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withTiming(isLast ? 3.5 : 2.5, {
      duration: 220,
      easing: Easing.out(Easing.back(1.5)),
    });
  }, [r, isLast, delay]);
  const props = useAnimatedProps(() => ({ r: r.value }));
  return (
    <AnimatedCircle cx={cx} cy={cy} fill={color} animatedProps={props} />
  );
}

function PulseDot({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withTiming(3.5, { duration: 220, easing: Easing.out(Easing.back(1.5)) });
  }, [r]);
  const props = useAnimatedProps(() => ({ r: r.value }));
  return <AnimatedCircle cx={cx} cy={cy} fill={color} animatedProps={props} />;
}

function computeGeometry(
  points: SparklinePoint[],
  width: number,
  height: number,
  maxOverride?: number,
) {
  if (points.length === 0) {
    return { path: "", length: 0, coords: [] as { x: number; y: number }[] };
  }
  const peak = maxOverride ?? Math.max(...points.map((p) => p.value), 1);
  const padX = 1;
  const padY = 3;
  const drawW = Math.max(0, width - padX * 2);
  const drawH = Math.max(0, height - padY * 2);
  const stepX = points.length > 1 ? drawW / (points.length - 1) : 0;
  const coords = points.map((p, i) => {
    const x = padX + i * stepX;
    const ratio = peak > 0 ? p.value / peak : 0;
    const y = padY + drawH - ratio * drawH;
    return { x, y };
  });
  // SVG path commands. `M` + a series of `L`s. Smooth curves would be
  // prettier but with 12 weekly buckets a polyline reads cleanly.
  const path = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(" ");
  // Approximate the path length by summing segment distances. Good enough
  // for a stroke-dashoffset reveal — exact getTotalLength() isn't free on
  // the JS thread.
  let length = 0;
  for (let i = 1; i < coords.length; i++) {
    const dx = coords[i].x - coords[i - 1].x;
    const dy = coords[i].y - coords[i - 1].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return { path, length, coords };
}
