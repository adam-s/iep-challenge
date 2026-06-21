import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Auto-dismissing toast. Anchored to the bottom of the screen above the safe-
// area; renders nothing when `message` is null. Used for "Logged 7/10 · 3:42pm"
// after a save; replaces the navigation.pop() flow so capture stays on screen.
//
// Caller owns the message state; Toast just animates in/out + auto-clears
// after `durationMs` (default 2200ms).
export type ToastTone = "success" | "danger" | "info";

export function Toast({
  message,
  tone = "success",
  durationMs = 2200,
  onClear,
  testID,
}: {
  message: string | null;
  tone?: ToastTone;
  durationMs?: number;
  onClear: () => void;
  testID?: string;
}) {
  const { colors, space, radius, shadow } = useTheme();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClear, durationMs);
    return () => clearTimeout(t);
  }, [message, durationMs, onClear]);

  if (!message) return null;

  const palette =
    tone === "success"
      ? { bg: colors.text, fg: colors.bg }
      : tone === "danger"
        ? { bg: colors.danger, fg: "#FFFFFF" }
        : { bg: colors.bgElevated, fg: colors.text };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: space.xxxl,
        alignItems: "center",
        paddingHorizontal: space.lg,
      }}
    >
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(140)}
        style={{
          backgroundColor: palette.bg,
          paddingVertical: space.md,
          paddingHorizontal: space.lg,
          borderRadius: radius.pill,
          maxWidth: 360,
          ...shadow.md,
        }}
      >
        <Pressable onPress={onClear} testID={testID}>
          <Text variant="bodyStrong" color={palette.fg}>
            {message}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// Slide variant for richer messages — uses SlideInDown / SlideOutDown.
export function ToastSlide({
  message,
  tone = "success",
  durationMs = 2200,
  onClear,
  testID,
}: {
  message: string | null;
  tone?: ToastTone;
  durationMs?: number;
  onClear: () => void;
  testID?: string;
}) {
  const { colors, space, radius, shadow } = useTheme();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClear, durationMs);
    return () => clearTimeout(t);
  }, [message, durationMs, onClear]);
  if (!message) return null;
  const palette =
    tone === "success"
      ? { bg: colors.text, fg: colors.bg }
      : tone === "danger"
        ? { bg: colors.danger, fg: "#FFFFFF" }
        : { bg: colors.bgElevated, fg: colors.text };
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: space.xxxl,
        alignItems: "center",
        paddingHorizontal: space.lg,
      }}
    >
      <Animated.View
        entering={SlideInDown.duration(220)}
        exiting={SlideOutDown.duration(160)}
        style={{
          backgroundColor: palette.bg,
          paddingVertical: space.md,
          paddingHorizontal: space.lg,
          borderRadius: radius.pill,
          maxWidth: 360,
          ...shadow.md,
        }}
      >
        <Pressable onPress={onClear} testID={testID}>
          <Text variant="bodyStrong" color={palette.fg}>
            {message}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
