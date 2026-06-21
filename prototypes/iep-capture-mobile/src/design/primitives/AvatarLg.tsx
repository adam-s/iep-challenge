import { View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Circular avatar with initials. Used in CaptureRoot, Caseload rows, and the
// editable header on StudentDetail. No image variant for now — initials only,
// derived from a pair of name parts.

export function AvatarLg({
  name,
  size = 64,
  tone = "default",
  testID,
}: {
  name: string;
  size?: number;
  tone?: "default" | "muted";
  testID?: string;
}) {
  const { colors, fontFamily } = useTheme();
  const initials = (name || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("");
  const bg = tone === "muted" ? colors.bgMuted : colors.text;
  const fg = tone === "muted" ? colors.text : colors.bg;
  return (
    <View
      testID={testID}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        variant="title"
        color={fg}
        style={{ fontFamily: fontFamily.semibold, fontSize: size * 0.36 }}
      >
        {initials || "?"}
      </Text>
    </View>
  );
}
