import { useEffect, useMemo } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Horizontal mastery indicator. Shows baseline ⟶ current ⟶ criterion as a
// continuous track with a moving marker. The marker animates in from the
// baseline position so the teacher's eye gets pulled along the trajectory
// the way a learning curve actually feels.
//
// Design relationship: criterion color is the success green when the student
// has crossed the threshold, otherwise the same accent blue used by the
// sparkline. A teacher sees "blue is climbing → green is achieved" without
// needing a legend.

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function MasteryBar({
  width,
  baseline,
  current,
  criterion,
  unit,
  height = 14,
}: {
  width: number;
  baseline: number;
  current: number;
  criterion: number;
  unit?: string;
  height?: number;
}) {
  const { colors, space } = useTheme();
  const safeWidth = Math.max(40, width);

  // Map values to x. Domain extends slightly beyond criterion so the
  // teacher can see "we're past target" when the student has overshot.
  const domainMax = Math.max(criterion * 1.1, current * 1.05, baseline * 1.1, 1);
  const xFor = (v: number) => (Math.max(0, Math.min(domainMax, v)) / domainMax) * safeWidth;

  const baseX = xFor(baseline);
  const critX = xFor(criterion);
  const currentX = xFor(current);

  // Animate the marker + the filled span from baseline to current.
  const markerX = useSharedValue(baseX);
  useEffect(() => {
    markerX.value = baseX;
    markerX.value = withTiming(currentX, {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [baseX, currentX, markerX]);

  const fillProps = useAnimatedProps(() => ({
    width: Math.max(0, markerX.value - baseX),
  }));
  const dotProps = useAnimatedProps(() => ({ cx: markerX.value }));

  const achieved = current >= criterion;
  const fillColor = achieved ? colors.success : colors.accent;

  // Labels under the track give context without crowding the bar itself.
  const trackY = 6;
  const svgH = height + 14;

  const formatted = useMemo(
    () => ({
      baseline: formatVal(baseline, unit),
      current: formatVal(current, unit),
      criterion: formatVal(criterion, unit),
    }),
    [baseline, current, criterion, unit],
  );

  return (
    <View>
      <Svg width={safeWidth} height={svgH}>
        {/* Empty track */}
        <Rect
          x={0}
          y={trackY}
          width={safeWidth}
          height={height - 6}
          rx={(height - 6) / 2}
          ry={(height - 6) / 2}
          fill={colors.bgMuted}
        />

        {/* Filled span — animates from baseline → current */}
        <AnimatedRect
          x={baseX}
          y={trackY}
          height={height - 6}
          rx={(height - 6) / 2}
          ry={(height - 6) / 2}
          fill={fillColor}
          opacity={0.85}
          animatedProps={fillProps}
        />

        {/* Criterion line — the destination */}
        <Line
          x1={critX}
          y1={trackY - 3}
          x2={critX}
          y2={trackY + height - 3}
          stroke={colors.success}
          strokeWidth={2}
        />

        {/* Baseline tick — the starting point */}
        <Line
          x1={baseX}
          y1={trackY - 2}
          x2={baseX}
          y2={trackY + height - 4}
          stroke={colors.textSubtle}
          strokeWidth={1}
        />

        {/* Current marker (animated) */}
        <AnimatedCircle
          cy={trackY + (height - 6) / 2}
          r={5}
          fill={fillColor}
          stroke={colors.bg}
          strokeWidth={2}
          animatedProps={dotProps}
        />
      </Svg>

      {/* Three equal-width columns with per-column alignment. Each cell is
          flex:1 + numberOfLines=1 so a long unit name (e.g. "seconds") gets
          ellipsized in its own column instead of running into its
          neighbor's text. The full unit still renders in the card footer
          ("target 600 seconds"), so truncation here is non-lossy. */}
      <View
        style={{
          flexDirection: "row",
          marginTop: space.xs,
        }}
      >
        <View style={{ flex: 1, alignItems: "flex-start" }}>
          <Text variant="micro" color={colors.textMuted} numberOfLines={1}>
            baseline {formatted.baseline}
          </Text>
        </View>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text
            variant="micro"
            color={achieved ? colors.success : colors.text}
            numberOfLines={1}
          >
            current {formatted.current}
          </Text>
        </View>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text variant="micro" color={colors.textMuted} numberOfLines={1}>
            target {formatted.criterion}
          </Text>
        </View>
      </View>
    </View>
  );
}

function formatVal(v: number, unit?: string): string {
  // 0 decimals when the value is large enough that decimal noise dominates,
  // 1 decimal for small values where it actually matters. Keeps the label
  // tight on the row regardless of magnitude.
  const s = Number.isInteger(v) ? `${v}` : Math.abs(v) >= 10 ? `${Math.round(v)}` : v.toFixed(1);
  return unit ? `${s}${SPACED_UNIT_SET.has(unit) ? " " : ""}${unit}` : s;
}

// Units that should sit flush against the number ("50%") vs. spaced
// ("50 s"). Symbols flush, words spaced.
const SPACED_UNIT_SET = new Set([
  "s",
  "min",
  "hr",
  "ms",
  "trials",
  "steps",
  "iv",
  "intervals",
  "obs",
]);
