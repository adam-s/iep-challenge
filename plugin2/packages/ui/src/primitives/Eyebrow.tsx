import type { CSSProperties, ReactNode } from "react";
import { typographyStyle } from "../typography.js";

export type EyebrowTone = "default" | "muted" | "subtle" | "warn" | "info";

interface EyebrowProps {
  readonly children: ReactNode;
  readonly tone?: EyebrowTone;
   
  readonly as?: "h2" | "h3" | "div" | "span";
  readonly style?: CSSProperties;
}

const TONE_COLOR_VAR: Record<EyebrowTone, string> = {
  default: "var(--ui-ink-soft)",
  muted: "var(--ui-muted)",
  subtle: "var(--ui-subtle)",
  warn: "var(--ui-warn)",
  info: "var(--ui-data)",
};

export function Eyebrow(props: EyebrowProps): ReactNode {
  const Tag = props.as ?? "h3";
  const tone = props.tone ?? "muted";
  const baseStyle: CSSProperties = {
    margin: 0,
    ...typographyStyle("eyebrow", {
      colorVar: TONE_COLOR_VAR[tone],
    }),
    ...(props.style ?? {}),
  };
  return (
    <Tag data-component="eyebrow" data-component-tone={tone} style={baseStyle}>
      {props.children}
    </Tag>
  );
}
