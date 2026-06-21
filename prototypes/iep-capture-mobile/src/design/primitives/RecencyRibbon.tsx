import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme";

// Last-N quality strip. One dot per recent interaction (oldest left, newest
// right). Color encodes how close that observation came to the criterion:
//   green  ≥ 90% of criterion
//   blue   60-89%
//   amber  30-59%
//   red    < 30%
//
// Dots fade in with a stagger so the eye reads left → right, matching the
// time order. Same color vocabulary the rest of the app uses for trend, so
// a teacher already knows what green vs amber means.

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type RibbonPoint = {
  // 0..1 — fraction of criterion achieved on this observation.
  ratio: number;
};

export function RecencyRibbon({
  points,
  width,
  height = 18,
}: {
  points: RibbonPoint[];
  width: number;
  height?: number;
}) {
  const { colors } = useTheme();
  if (points.length === 0) {
    return <View style={{ width, height }} />;
  }
  const r = Math.min(7, Math.max(3, Math.floor(width / Math.max(1, points.length) / 2.5)));
  const stepX =
    points.length > 1 ? (width - r * 2) / (points.length - 1) : 0;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {points.map((p, i) => {
          const cx = r + i * stepX;
          const cy = height / 2;
          const color = ratioColor(p.ratio, colors);
          return (
            <Dot
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              color={color}
              delay={i * 40}
            />
          );
        })}
      </Svg>
    </View>
  );
}

function Dot({
  cx,
  cy,
  r,
  color,
  delay,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  delay: number;
}) {
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.value = withDelay(
      delay,
      withTiming(r, { duration: 260, easing: Easing.out(Easing.back(1.7)) }),
    );
  }, [scale, r, delay]);
  const props = useAnimatedProps(() => ({ r: scale.value }));
  return <AnimatedCircle cx={cx} cy={cy} fill={color} animatedProps={props} />;
}

function ratioColor(ratio: number, colors: { success: string; accent: string; warning: string; danger: string }): string {
  if (ratio >= 0.9) return colors.success;
  if (ratio >= 0.6) return colors.accent;
  if (ratio >= 0.3) return colors.warning;
  return colors.danger;
}
