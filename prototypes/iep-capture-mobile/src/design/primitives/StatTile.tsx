import { View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Compact at-a-glance metric. Used in the Caseload header (Active / Goals /
// Trending up 7d / Stale ≥14d). `highlight` adds an amber border + tint when
// the metric represents a "needs attention" state (the stale tile when count
// > 0).

export function StatTile({
  glyph,
  glyphColor,
  label,
  value,
  description,
  highlight,
  testID,
}: {
  glyph: string;
  glyphColor?: string;
  label: string;
  value: number | string;
  description?: string;
  highlight?: boolean;
  testID?: string;
}) {
  const { colors, space, radius, shadow } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flex: 1,
        minWidth: 140,
        padding: space.md,
        gap: 4,
        borderWidth: 1,
        borderColor: highlight ? colors.warning : colors.border,
        borderRadius: radius.lg,
        backgroundColor: highlight ? "#F59E0B14" : colors.bgElevated,
        ...shadow.sm,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Text style={{ fontSize: 14, color: glyphColor ?? colors.textMuted }}>{glyph}</Text>
        <Text
          variant="micro"
          color={highlight ? colors.warning : colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          {label}
        </Text>
      </View>
      <Text variant="display" style={{ fontSize: 28, lineHeight: 32 }}>
        {value}
      </Text>
      {description ? (
        <Text variant="micro" color={colors.textMuted}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}
