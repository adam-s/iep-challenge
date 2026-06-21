import type { CSSProperties, ElementType, ReactNode } from "react";
import {
  type TypographyRole,
  typographyStyle,
} from "../typography.js";

interface TextProps {
  readonly role: TypographyRole;
  readonly children: ReactNode;
   
  readonly as?: ElementType;
   
  readonly color?: string;
   
  readonly className?: string | undefined;
   
  readonly style?: Pick<
    CSSProperties,
    | "margin"
    | "marginTop"
    | "marginBottom"
    | "marginLeft"
    | "marginRight"
    | "maxWidth"
    | "textAlign"
    | "whiteSpace"
    | "overflow"
    | "textOverflow"
    | "wordBreak"
    | "display"
  >;
}

function defaultTagFor(role: TypographyRole): ElementType {
  if (role === "prose" || role === "body") return "p";
  return "span";
}

export function Text(props: TextProps): ReactNode {
  const Tag = props.as ?? defaultTagFor(props.role);
  const baseStyle = typographyStyle(
    props.role,
    props.color !== undefined ? { colorVar: props.color } : {},
  );
  return (
    <Tag
      className={props.className}
      style={{
        margin: 0,
        ...baseStyle,
        ...(props.style ?? {}),
      }}
    >
      {props.children}
    </Tag>
  );
}
