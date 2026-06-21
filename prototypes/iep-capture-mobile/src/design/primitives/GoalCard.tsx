import { View } from "react-native";
import { measurementLabel } from "../../lib/measurement";
import type { Goal, GoalProgress } from "../../lib/types";
import { useTheme } from "../theme";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Sparkline } from "./Sparkline";
import { Text } from "./Text";

// Compact goal card. Lives on CaptureRoot ("Continue last session") and
// any other surface that needs a one-glance summary of an IEP goal.
//
// Anatomy mirrors the system Card contract:
//   • Top-right    auto chevron (when onPress is set)
//   • Body         the title + the at-a-glance visualization (a small
//                  trend sparkline). The body holds what the eye should
//                  read first.
//   • Footer       metadata: domain chip + measurement form + criterion +
//                  weeks-of-data. Reference info, not the focus.

export function GoalCard({
  goal,
  progress,
  onPress,
  testID,
  selected,
}: {
  goal: Goal;
  progress?: GoalProgress;
  onPress?: () => void;
  testID?: string;
  selected?: boolean;
}) {
  const { colors, space } = useTheme();
  const { label } = measurementLabel(goal.measurementType);
  const criterion = goal.criterionValue
    ? `${goal.criterionValue}${goal.criterionUnit ? ` ${goal.criterionUnit}` : ""}`
    : null;
  const points = (progress?.weeks ?? []).map((w) => ({ value: w.value }));
  const hasData = points.length > 0;

  return (
    <Card
      onPress={onPress}
      accent={selected}
      testID={testID}
      footer={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: space.sm,
          }}
        >
          <Chip label={goal.domain} />
          <Text variant="caption" color={colors.textMuted}>
            {label}
            {criterion ? ` · target ${criterion}` : ""}
            {hasData ? ` · ${points.length} weeks` : " · no data yet"}
          </Text>
        </View>
      }
    >
      <View style={{ gap: space.sm, paddingRight: space.lg }}>
        <Text variant="bodyStrong">{goal.statement}</Text>
        {hasData ? (
          <Sparkline points={points} width={280} height={32} />
        ) : null}
      </View>
    </Card>
  );
}
