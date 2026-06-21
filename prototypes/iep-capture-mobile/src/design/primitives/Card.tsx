import { Pressable, View, type ViewProps } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Card primitive — visual contract:
//   • Top-right            chevron iff onPress (the system's universal "tap me" signal)
//   • Body (children)      the load-bearing content — viz, primary data
//   • Footer (footer prop) metadata: domain chips, measurement type, counts,
//                          last-updated. Below a hairline divider.
//
// The teacher's eye lands hardest on the top (title + tap affordance) and
// the bottom (the meta strip), so those are reserved for the highest-value
// signals: "what is this thing, can I act on it" up top, "what kind / how
// many / when" at the bottom. The middle hosts the visualization that
// answers "how is this going" — the most interpretive surface.

export type CardProps = ViewProps & {
  onPress?: () => void;
  accent?: boolean;
  // ReactNode is intentionally broad: most footers are a row of meta chips
  // + a caption line, but a caller can drop in any layout.
  footer?: React.ReactNode;
};

export function Card({
  onPress,
  accent = false,
  footer,
  style,
  children,
  testID,
  ...rest
}: CardProps) {
  const { colors, radius, space } = useTheme();
  const inner = (
    <View
      {...rest}
      testID={onPress ? undefined : testID}
      style={[
        {
          backgroundColor: colors.bgElevated,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: accent ? colors.borderStrong : colors.border,
          padding: space.lg,
        },
        style,
      ]}
    >
      {/* Chevron rides in the top-right of the body. Absolutely positioned
          so it doesn't push the title text inward — the title can use the
          full width and the chevron sits over the gutter. */}
      {onPress ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: space.lg,
            right: space.lg,
          }}
        >
          <Chevron color={colors.textMuted} />
        </View>
      ) : null}
      {children}
      {footer != null ? (
        <View
          style={{
            marginTop: space.md,
            paddingTop: space.sm,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          {typeof footer === "string" ? (
            <Text variant="caption" color={colors.textMuted}>
              {footer}
            </Text>
          ) : (
            footer
          )}
        </View>
      ) : null}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {inner}
    </Pressable>
  );
}

function Chevron({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18l6-6-6-6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
