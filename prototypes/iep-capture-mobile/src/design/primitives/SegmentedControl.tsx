import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Single-row tab-bar control. Used on StudentDetail (Goals / Supports /
// Recent / Progress). Visual model: pill track with the selected segment
// painted as a solid card. Designed to feel one-step-removed from the global
// bottom-tab bar — same conceptual gesture (tap a label, swap the panel)
// but inset, smaller, and clearly local to the screen above.

export type SegmentedControlOption<T extends string> = {
  value: T;
  label: string;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: ReadonlyArray<SegmentedControlOption<T>>;
  value: T;
  onChange: (v: T) => void;
  testID?: string;
}) {
  const { colors, space, radius } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: "row",
        backgroundColor: colors.bgMuted,
        borderRadius: radius.md,
        padding: 3,
        gap: 2,
      }}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            testID={testID ? `${testID}.${opt.value}` : undefined}
            style={({ pressed }) => ({
              flex: 1,
              paddingVertical: space.sm,
              paddingHorizontal: space.sm,
              borderRadius: radius.sm,
              backgroundColor: selected ? colors.bgElevated : "transparent",
              opacity: pressed && !selected ? 0.7 : 1,
              alignItems: "center",
            })}
          >
            <Text
              variant={selected ? "bodyStrong" : "body"}
              color={selected ? colors.text : colors.textMuted}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
