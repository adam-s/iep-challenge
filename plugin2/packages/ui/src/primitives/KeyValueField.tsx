import type { CSSProperties, ReactNode } from "react";
import { Eyebrow, type EyebrowTone } from "./Eyebrow.js";
import styles from "./KeyValueField.module.css";

interface KeyValueFieldProps {
  readonly label: string;
   
  readonly value: ReactNode;
  readonly mono?: boolean;
  readonly prose?: boolean;
  readonly labelTone?: EyebrowTone;
  readonly style?: CSSProperties;
}

function variantOf(props: KeyValueFieldProps): "default" | "mono" | "prose" {
  if (props.prose === true) return "prose";
  if (props.mono === true) return "mono";
  return "default";
}

export function KeyValueField(props: KeyValueFieldProps): ReactNode {
  const variant = variantOf(props);
  return (
    <div
      data-component="key-value-field"
      data-component-variant={variant}
      className={styles.root}
      style={props.style}
    >
      <Eyebrow {...(props.labelTone !== undefined ? { tone: props.labelTone } : {})}>
        {props.label}
      </Eyebrow>
      <div className={styles.value}>{props.value}</div>
    </div>
  );
}
