import type { CSSProperties } from "react";

export type TypographyRole =
  | "display" 
  | "heading" 
  | "eyebrow" 
  | "body" 
  | "body-row" 
  | "meta" 
  | "prose"; 

interface TypographySpec {
  readonly fontSize: number;
  readonly fontWeight: 400 | 500 | 600;
  readonly lineHeight: number;
  readonly letterSpacing: string;
  readonly textTransform?: "uppercase";
   
  readonly defaultColorVar: string;
}

export const TYPOGRAPHY: Record<TypographyRole, TypographySpec> = {
  display: {
    fontSize: 22,
    fontWeight: 600,
    lineHeight: 1.2,
    letterSpacing: "-0.01em",
    defaultColorVar: "var(--ui-ink)",
  },
  heading: {
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacing: "normal",
    defaultColorVar: "var(--ui-ink)",
  },
  eyebrow: {

    

    

    fontSize: 11,
    fontWeight: 600,
    lineHeight: 1.27,
    letterSpacing: "0.04em",
    defaultColorVar: "var(--ui-muted)",
  },
  body: {
    fontSize: 14,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacing: "normal",
    defaultColorVar: "var(--ui-ink)",
  },
  "body-row": {
    fontSize: 14,
    fontWeight: 500,
    lineHeight: 1.5,
    letterSpacing: "normal",
    defaultColorVar: "var(--ui-ink)",
  },
  meta: {
    fontSize: 12,
    fontWeight: 400,
    lineHeight: 1.4,
    letterSpacing: "normal",
    defaultColorVar: "var(--ui-muted)",
  },
  prose: {
    fontSize: 13,
    fontWeight: 400,
    lineHeight: 1.6,
    letterSpacing: "normal",
    defaultColorVar: "var(--ui-ink-soft)",
  },
};

export function typographyStyle(
  role: TypographyRole,
  options: { readonly colorVar?: string } = {},
): CSSProperties {
  const spec = TYPOGRAPHY[role];
  const style: CSSProperties = {
    fontSize: spec.fontSize,
    fontWeight: spec.fontWeight,
    lineHeight: spec.lineHeight,
    letterSpacing: spec.letterSpacing,
    color: options.colorVar ?? spec.defaultColorVar,
  };
  if (spec.textTransform !== undefined) {
    style.textTransform = spec.textTransform;
  }
  return style;
}
