import * as Haptics from "expo-haptics";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
} from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

export type ButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "lg" | "md" | "sm";
  loading?: boolean;
  haptic?: "selection" | "impact" | "none";
  fullWidth?: boolean;
};

export function Button({
  label,
  variant = "primary",
  size = "md",
  loading = false,
  haptic = "selection",
  fullWidth,
  disabled,
  onPress,
  style,
  ...rest
}: ButtonProps) {
  const { colors, radius, space } = useTheme();

  const heights = { sm: 36, md: 44, lg: 56 } as const;
  const paddingsH = { sm: space.md, md: space.lg, lg: space.xl } as const;
  const textVariant = size === "lg" ? "heading" : "bodyStrong";

  const bg =
    variant === "primary"
      ? colors.primary
      : variant === "secondary"
        ? colors.bgElevated
        : variant === "danger"
          ? colors.danger
          : "transparent";
  const fg =
    variant === "primary"
      ? colors.primaryText
      : variant === "danger"
        ? "#FFFFFF"
        : colors.text;
  const borderColor =
    variant === "secondary" ? colors.border : "transparent";

  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...rest}
      disabled={isDisabled}
      onPress={(e) => {
        if (haptic === "selection") Haptics.selectionAsync();
        if (haptic === "impact")
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height: heights[size],
          paddingHorizontal: paddingsH[size],
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === "secondary" ? StyleSheet.hairlineWidth : 0,
          borderRadius: radius.lg,
          opacity: isDisabled ? 0.4 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style as object,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          <Text variant={textVariant} color={fg}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
