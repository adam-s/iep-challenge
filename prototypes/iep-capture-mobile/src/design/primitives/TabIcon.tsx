import Svg, { Circle, Path } from "react-native-svg";

// Tab-bar icons. Inline SVG paths from the Lucide icon set (MIT) so we
// don't drag in a 200-icon library for three glyphs. Names map to the
// concept the tab represents:
//   today    → clock        (now / time / schedule)
//   caseload → users        (the people you serve)
//   settings → gear         (configuration)
//
// React Navigation's BottomTabs gives us the focused state + the active
// tint color via the `color` prop; we just paint the stroke accordingly.

export type TabIconName = "today" | "caseload" | "settings";

const STROKE_WIDTH = 2;

export function TabIcon({
  name,
  color,
  size = 24,
}: {
  name: TabIconName;
  color: string;
  size?: number;
}) {
  switch (name) {
    case "today":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle
            cx={12}
            cy={12}
            r={9}
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
          <Path
            d="M12 7v5l3 2"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );
    case "caseload":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {/* Two-people icon: a left figure (head + shoulders) and a
              right figure offset slightly behind. */}
          <Path
            d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Circle
            cx={9}
            cy={7}
            r={4}
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
          <Path
            d="M22 21v-2a4 4 0 0 0-3-3.87"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M16 3.13a4 4 0 0 1 0 7.75"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );
    case "settings":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {/* 8-tooth gear + center circle. The cog "d" string is a single
              continuous path; pasted from Lucide so the geometry is exact. */}
          <Path
            d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );
  }
}
