"use client";

import {
  forwardRef,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import styles from "./TextInput.module.css";

interface TextInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly type?: "text" | "search";
  readonly leadingIcon?: ReactNode;
  readonly trailingIcon?: ReactNode;
  readonly onClear?: () => void;
  readonly onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  readonly autoFocus?: boolean;
  readonly ariaLabel?: string;
  readonly name?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  function TextInput(props, ref): ReactNode {
    const showClear =
      props.onClear !== undefined && props.value.length > 0;
    return (
      <div className={styles.shell} data-component="text-input">
        {props.leadingIcon !== undefined && (
          <span aria-hidden="true" className={styles.leadingSlot}>
            {props.leadingIcon}
          </span>
        )}
        <input
          ref={ref}
          data-component="text-input-field"
          type={props.type ?? "text"}
          value={props.value}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            props.onChange(e.target.value)
          }
          placeholder={props.placeholder}
          className={styles.input}
          {...(props.onKeyDown !== undefined ? { onKeyDown: props.onKeyDown } : {})}
          {...(props.autoFocus === true ? { autoFocus: true } : {})}
          {...(props.ariaLabel !== undefined ? { "aria-label": props.ariaLabel } : {})}
          {...(props.name !== undefined ? { name: props.name } : {})}
        />
        {showClear ? (
          <button
            type="button"
            aria-label="Clear"
            data-component="text-input-clear"
            className={styles.clearButton}
            onClick={() => {
              props.onClear?.();
            }}
          >
            ×
          </button>
        ) : (
          props.trailingIcon !== undefined && (
            <span aria-hidden="true" className={styles.trailingSlot}>
              {props.trailingIcon}
            </span>
          )
        )}
      </div>
    );
  },
);
