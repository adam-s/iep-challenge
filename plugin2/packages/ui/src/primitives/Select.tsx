"use client";

import { forwardRef, type ChangeEvent, type ReactNode } from "react";
import styles from "./Select.module.css";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface SelectProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly SelectOption[];
  readonly disabled?: boolean;
  readonly name?: string;
  readonly ariaLabel?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(props, ref): ReactNode {
    return (
      <span className={styles.shell} data-component="select">
        <select
          ref={ref}
          data-component="select-field"
          className={styles.select}
          value={props.value}
          onChange={(e: ChangeEvent<HTMLSelectElement>) =>
            props.onChange(e.target.value)
          }
          {...(props.disabled === true ? { disabled: true } : {})}
          {...(props.name !== undefined ? { name: props.name } : {})}
          {...(props.ariaLabel !== undefined
            ? { "aria-label": props.ariaLabel }
            : {})}
        >
          {props.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          className={styles.chevron}
          width="12"
          height="12"
          viewBox="0 0 12 12"
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  },
);
