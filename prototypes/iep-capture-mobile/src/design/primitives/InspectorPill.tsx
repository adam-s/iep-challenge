import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Collapsed-by-default one-line summary of "what will be saved." Mirrors the
// desktop's Inspector column but compressed to a phone-friendly chip.
//
// Tap to expand inline; one more tap to collapse.

export function InspectorPill({
  summary,
  details,
  testID,
}: {
  summary: string;
  details?: string[];
  testID?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const { colors, space, radius } = useTheme();
  return (
    <Pressable
      onPress={() => setExpanded((v) => !v)}
      testID={testID}
      style={{
        backgroundColor: colors.bgMuted,
        borderRadius: radius.md,
        paddingVertical: space.sm,
        paddingHorizontal: space.md,
        gap: space.xs,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          Preview
        </Text>
        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
          {summary}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          {expanded ? "−" : "+"}
        </Text>
      </View>
      {expanded && details && details.length > 0 ? (
        <View style={{ gap: space.xxs, marginTop: space.xs }}>
          {details.map((d, i) => (
            <Text key={i} variant="caption" color={colors.textMuted}>
              {d}
            </Text>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
