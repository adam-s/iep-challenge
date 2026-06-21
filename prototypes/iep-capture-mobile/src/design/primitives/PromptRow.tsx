import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";
import { PROMPT_LEVELS, type PromptLevel } from "../../lib/types";

// 6-cell prompt-level picker. Was a horizontal-scroll Chip strip but the
// last two ("Partial physical", "Full physical") sat off-screen — too easy
// to forget Texas's full hierarchy exists. A 2×3 grid surfaces all six at
// once with equal-width cells, so the teacher's thumb knows exactly where
// every option lives.
//
// Visual order matches the chips' verbal hierarchy (independent → most
// supported), reading left-to-right top-to-bottom, which mirrors the
// "Texas codes ?" reference sheet.

const SHORT_LABEL: Record<PromptLevel, string> = {
  independent: "Independent",
  verbal: "Verbal",
  gestural: "Gestural",
  model: "Model",
  partial_physical: "Partial",
  full_physical: "Full",
};

const ROWS: ReadonlyArray<ReadonlyArray<PromptLevel>> = [
  ["independent", "verbal", "gestural"],
  ["model", "partial_physical", "full_physical"],
];

export function PromptRow({
  value,
  onChange,
}: {
  value: PromptLevel;
  onChange: (v: PromptLevel) => void;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      {ROWS.map((row, ri) => (
        <View key={ri} style={{ flexDirection: "row", gap: space.sm }}>
          {row.map((p) => (
            <PromptCell
              key={p}
              label={SHORT_LABEL[p]}
              selected={value === p}
              onPress={() => onChange(p)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

// Inline pill — equivalent to the Chip primitive, but with `flex: 1` so
// each row's three cells share width evenly without depending on the chip
// label length. Keeps the grid aligned even when "Independent" sits next
// to "Full".
function PromptCell({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          paddingVertical: space.sm,
          paddingHorizontal: space.sm,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primary : colors.bgElevated,
          alignItems: "center",
        }}
      >
        <Text
          variant="bodyStrong"
          color={selected ? colors.primaryText : colors.text}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
