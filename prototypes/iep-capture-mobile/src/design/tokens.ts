// Design tokens — single source of truth for color, space, radius, type.
// Mirrors the iep-assessment palette spirit but rebuilt fresh for the
// 3-screen mobile flow.

export const palette = {
  zinc: {
    50: "#FAFAFA",
    100: "#F4F4F5",
    200: "#E4E4E7",
    300: "#D4D4D8",
    400: "#A1A1AA",
    500: "#71717A",
    600: "#52525B",
    700: "#3F3F46",
    800: "#27272A",
    900: "#18181B",
    950: "#09090B",
  },
  red: {
    500: "#EF4444",
    600: "#DC2626",
    700: "#B91C1C",
  },
  green: {
    500: "#22C55E",
    600: "#16A34A",
    700: "#15803D",
  },
  blue: {
    500: "#3B82F6",
    600: "#2563EB",
    700: "#1D4ED8",
  },
  amber: {
    500: "#F59E0B",
    600: "#D97706",
  },
} as const;

export const colors = {
  bg: palette.zinc[50],
  bgElevated: "#FFFFFF",
  bgMuted: palette.zinc[100],
  border: palette.zinc[200],
  borderStrong: palette.zinc[300],
  text: palette.zinc[900],
  textMuted: palette.zinc[500],
  textSubtle: palette.zinc[400],
  primary: palette.zinc[900],
  primaryText: palette.zinc[50],
  accent: palette.blue[600],
  accentSubtle: "#3B82F61A",
  success: palette.green[600],
  successSubtle: "#22C55E1A",
  danger: palette.red[600],
  dangerSubtle: "#EF44441A",
  warning: palette.amber[500],
  trackOff: palette.zinc[200],
  trackOn: palette.green[500],
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
  full: 9999,
} as const;

import { Platform } from "react-native";

const iosShadow = (opacity: number, radius: number, offsetY: number) =>
  Platform.OS === "ios"
    ? {
        shadowColor: "#000",
        shadowOpacity: opacity,
        shadowRadius: radius,
        shadowOffset: { width: 0, height: offsetY },
      }
    : {};

const androidElevation = (elevation: number) =>
  Platform.OS === "android" ? { elevation } : {};

export const shadow = {
  sm: { ...iosShadow(0.04, 2, 1), ...androidElevation(1) },
  md: { ...iosShadow(0.08, 8, 2), ...androidElevation(3) },
  lg: { ...iosShadow(0.12, 16, 4), ...androidElevation(6) },
} as const;

export const fontFamily = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
  monoMedium: "GeistMono_500Medium",
  monoSemibold: "GeistMono_600SemiBold",
} as const;

export type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "body"
  | "bodyStrong"
  | "caption"
  | "micro"
  | "label"
  | "number"
  | "numberLg";

export const typography: Record<
  TextVariant,
  { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }
> = {
  display: { fontFamily: fontFamily.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  title: { fontFamily: fontFamily.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  heading: { fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 22 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 },
  micro: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  number: { fontFamily: fontFamily.monoSemibold, fontSize: 20, lineHeight: 24 },
  numberLg: { fontFamily: fontFamily.monoSemibold, fontSize: 56, lineHeight: 60 },
};
