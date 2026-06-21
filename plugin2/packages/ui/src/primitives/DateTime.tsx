import type { CSSProperties, ReactNode } from "react";
import { typographyStyle, type TypographyRole } from "../typography.js";

export type DateTimeFormat =
  | "datetime" 
  | "date" 
  | "day" 
  | "time" 
  | "relative" 
  | "iso"; 

interface DateTimeProps {
   
  readonly iso: string | Date;
  readonly format?: DateTimeFormat;
   
  readonly role?: TypographyRole;
   
  readonly color?: string;
   
  readonly liveNow?: boolean;
   
  readonly tabular?: boolean;
   
  readonly style?: Pick<
    CSSProperties,
    "margin" | "marginTop" | "marginLeft" | "marginRight" | "marginBottom" | "whiteSpace"
  >;
}

const DAY_MS = 86_400_000;

function asDate(iso: string | Date): Date {
  return iso instanceof Date ? iso : new Date(iso);
}

function isoString(iso: string | Date): string {
  if (iso instanceof Date) return iso.toISOString();
  return iso;
}

function formatDay(d: Date): string {
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDatetime(d: Date): string {
  const now = new Date();
  const sameDay =
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() ===
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (sameDay) return `Today ${formatTime(d)}`;
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${formatTime(d)}`;
}

function formatRelative(d: Date): string {
  const now = Date.now();
  const ms = now - d.getTime();
  if (ms < 0) return formatDatetime(d);
  if (ms < 60_000) return "just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${String(mins)}m ago`;
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 24) return `${String(hours)}h ago`;
  const days = Math.floor(ms / DAY_MS);
  if (days < 7) return `${String(days)}d ago`;
  return formatDay(d);
}

function render(iso: string | Date, format: DateTimeFormat): string {
  const d = asDate(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  switch (format) {
    case "iso":
      return isoString(iso);
    case "time":
      return formatTime(d);
    case "date":
    case "day":
      return formatDay(d);
    case "relative":
      return formatRelative(d);
    case "datetime":
    default:
      return formatDatetime(d);
  }
}

export function DateTime(props: DateTimeProps): ReactNode {
  const format = props.format ?? "datetime";
  const role = props.role ?? "meta";

  
  
  if (props.liveNow === true) {
    return (
      <span
        style={{
          ...typographyStyle(role, props.color !== undefined ? { colorVar: props.color } : {}),
          fontVariantNumeric: props.tabular !== false ? "tabular-nums" : undefined,
          whiteSpace: "nowrap",
          ...(props.style ?? {}),
        }}
      >
        NOW
      </span>
    );
  }

  const text = render(props.iso, format);
  const machine = (() => {
    const d = asDate(props.iso);
    if (Number.isNaN(d.getTime())) return String(props.iso);
    return d.toISOString();
  })();

  return (
    <time
      dateTime={machine}
      style={{
        ...typographyStyle(role, props.color !== undefined ? { colorVar: props.color } : {}),
        fontVariantNumeric: props.tabular !== false ? "tabular-nums" : undefined,
        whiteSpace: "nowrap",
        ...(props.style ?? {}),
      }}
    >
      {text}
    </time>
  );
}
