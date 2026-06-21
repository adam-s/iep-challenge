import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Animated SVG primitives. Reanimated's `createAnimatedComponent` lets us
// drive SVG props from worklets, so the "now" line can pulse on the UI
// thread without the JS bridge.
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export type TimelineBlock = {
  id: string;
  label: string; // 1-3 chars: a student's initials
  startMin: number; // minutes since midnight
  endMin: number;
  // Visual dial: warning blocks paint amber (a stale student), past blocks
  // dim, current block emphasizes (handled internally by `nowMin`).
  warning?: boolean;
};

// Day-strip for the Today landing. SVG over a fixed `width` (caller passes
// the screen width). Hour ticks 1-per-hour, blocks rendered as rounded
// rectangles, "now" is a pulsing vertical line.
export function TimelineStrip({
  width,
  startMin,
  endMin,
  blocks,
  nowMin,
  onPressBlock,
}: {
  width: number;
  startMin: number;
  endMin: number;
  blocks: TimelineBlock[];
  nowMin: number;
  onPressBlock?: (block: TimelineBlock) => void;
}) {
  const { colors } = useTheme();
  const height = 80;
  const labelStripH = 18; // hours row at the top
  const blockTop = labelStripH + 6;
  const blockH = 36;

  const totalMin = endMin - startMin;
  const minToX = (m: number) => ((m - startMin) / totalMin) * width;

  // Pulse the "now" indicator: opacity oscillates 0.5 ↔ 1 every 1.4s. The
  // animation lives entirely on the UI thread and idles when the component
  // unmounts (the cancel in the cleanup below is defensive — Reanimated
  // disposes shared values automatically).
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);
  const animatedNowProps = useAnimatedProps(() => ({ opacity: pulse.value }));
  const animatedNowDotProps = useAnimatedProps(() => ({ opacity: pulse.value }));

  const nowX = minToX(Math.max(startMin, Math.min(endMin, nowMin)));
  const nowVisible = nowMin >= startMin && nowMin <= endMin;

  // Hour ticks: one short tick per hour boundary inside the day.
  const firstHour = Math.ceil(startMin / 60);
  const lastHour = Math.floor(endMin / 60);
  const hours: number[] = [];
  for (let h = firstHour; h <= lastHour; h++) hours.push(h);

  return (
    <View>
      <Svg width={width} height={height}>
        {/* Hour labels (top) */}
        <G>
          {hours.map((h) => {
            const x = minToX(h * 60);
            const label = formatHourLabel(h);
            return (
              <SvgText
                key={`hl-${h}`}
                x={x}
                y={12}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="middle"
                fontFamily="Geist_500Medium"
              >
                {label}
              </SvgText>
            );
          })}
        </G>

        {/* Hour ticks (just below the label strip) */}
        <G>
          {hours.map((h) => {
            const x = minToX(h * 60);
            return (
              <Line
                key={`tk-${h}`}
                x1={x}
                y1={labelStripH - 2}
                x2={x}
                y2={labelStripH + 2}
                stroke={colors.border}
                strokeWidth={1}
              />
            );
          })}
        </G>

        {/* Baseline */}
        <Line
          x1={0}
          y1={labelStripH}
          x2={width}
          y2={labelStripH}
          stroke={colors.border}
          strokeWidth={1}
        />

        {/* Blocks */}
        <G>
          {blocks.map((b) => {
            const x = minToX(b.startMin);
            const w = Math.max(8, minToX(b.endMin) - x);
            const past = b.endMin <= nowMin;
            const current = nowMin >= b.startMin && nowMin < b.endMin;
            const fill = b.warning ? colors.warning : colors.accent;
            const opacity = past ? 0.18 : current ? 1 : 0.55;
            return (
              <G key={b.id}>
                <Rect
                  x={x + 1}
                  y={blockTop}
                  width={w - 2}
                  height={blockH}
                  rx={6}
                  ry={6}
                  fill={fill}
                  opacity={opacity}
                  onPressIn={onPressBlock ? () => onPressBlock(b) : undefined}
                />
                <SvgText
                  x={x + w / 2}
                  y={blockTop + blockH / 2 + 4}
                  fontSize={11}
                  fill={current ? "#FFFFFF" : colors.bgElevated}
                  textAnchor="middle"
                  fontFamily="Geist_600SemiBold"
                  pointerEvents="none"
                >
                  {b.label}
                </SvgText>
              </G>
            );
          })}
        </G>

        {/* Now indicator */}
        {nowVisible ? (
          <G>
            <AnimatedLine
              x1={nowX}
              y1={labelStripH - 4}
              x2={nowX}
              y2={blockTop + blockH + 4}
              stroke={colors.danger}
              strokeWidth={2}
              animatedProps={animatedNowProps}
            />
            <AnimatedRect
              x={nowX - 4}
              y={labelStripH - 8}
              width={8}
              height={8}
              rx={4}
              ry={4}
              fill={colors.danger}
              animatedProps={animatedNowDotProps}
            />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

function formatHourLabel(h: number): string {
  const ampm = h >= 12 ? "p" : "a";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}${ampm}`;
}
