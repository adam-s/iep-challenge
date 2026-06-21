import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: "sm" | "md";
};

export function Chip({ label, selected, onPress, size = "sm" }: ChipProps) {
  const { colors, radius, space } = useTheme();
  const bg = selected ? colors.primary : colors.bgElevated;
  const fg = selected ? colors.primaryText : colors.text;
  const border = selected ? colors.primary : colors.border;
  const padV = size === "sm" ? space.xs : space.sm;
  const padH = size === "sm" ? space.sm : space.md;

  const inner = (
    <View
      style={{
        paddingVertical: padV,
        paddingHorizontal: padH,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: bg,
      }}
    >
      <Text variant={size === "sm" ? "caption" : "bodyStrong"} color={fg}>
        {label}
      </Text>
    </View>
  );

  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {inner}
    </Pressable>
  );
}
