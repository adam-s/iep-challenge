import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { useTheme } from "../theme";
import type { TextVariant } from "../tokens";

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: string;
  align?: "left" | "center" | "right";
};

export function Text({
  variant = "body",
  color,
  align,
  style,
  ...rest
}: TextProps) {
  const { typography, colors } = useTheme();
  const t = typography[variant];
  return (
    <RNText
      {...rest}
      style={[
        {
          color: color ?? colors.text,
          fontFamily: t.fontFamily,
          fontSize: t.fontSize,
          lineHeight: t.lineHeight,
          letterSpacing: t.letterSpacing,
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
