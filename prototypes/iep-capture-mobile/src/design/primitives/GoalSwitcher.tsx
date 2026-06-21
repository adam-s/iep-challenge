import { useEffect, useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { measurementLabel } from "../../lib/measurement";
import type { Goal } from "../../lib/types";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Horizontal chip strip of the student's goals, currently-selected goal
// highlighted. Mobile equivalent of the desktop's pickGoal action — lets
// teachers log a series of observations across goals without leaving the
// capture screen.
//
// On selection change, the active chip auto-scrolls into view.

const CHIP_WIDTH = 168;
const CHIP_GAP = 8;

export function GoalSwitcher({
  goals,
  selectedId,
  onSelect,
  testID,
}: {
  goals: Goal[];
  selectedId: string;
  onSelect: (goalId: string) => void;
  testID?: string;
}) {
  const { colors, space, radius } = useTheme();
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const idx = goals.findIndex((g) => g.id === selectedId);
    if (idx >= 0) {
      scrollRef.current?.scrollTo({
        x: idx * (CHIP_WIDTH + CHIP_GAP),
        animated: true,
      });
    }
  }, [selectedId, goals]);

  if (goals.length <= 1) return null;

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: space.lg,
        gap: CHIP_GAP,
      }}
      testID={testID}
    >
      {goals.map((g) => {
        const selected = g.id === selectedId;
        const { label } = measurementLabel(g.measurementType);
        return (
          <Pressable
            key={g.id}
            onPress={() => onSelect(g.id)}
            testID={`capture.goal-switcher.chip.${g.id}`}
            style={{
              width: CHIP_WIDTH,
              borderRadius: radius.md,
              padding: space.sm,
              backgroundColor: selected ? colors.text : colors.bgElevated,
              borderWidth: 1,
              borderColor: selected ? colors.text : colors.border,
              gap: 2,
            }}
          >
            <Text
              variant="label"
              color={selected ? colors.bg : colors.textMuted}
              numberOfLines={1}
              style={{ textTransform: "uppercase" }}
            >
              {label}
            </Text>
            <Text
              variant="caption"
              color={selected ? colors.bg : colors.text}
              numberOfLines={2}
            >
              {g.statement}
            </Text>
          </Pressable>
        );
      })}
      <View style={{ width: space.lg }} />
    </ScrollView>
  );
}
