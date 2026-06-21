/**
 * Typography primitives — Eyebrow / Heading / Text / PageHeader.
 *
 * On the Teal/shadcn token system (Tailwind utilities + `--foreground`/
 * `--muted-foreground`), NOT the legacy `--ui-*` inline styles they used to carry.
 * Eyebrow is the same treatment as `SectionLabel` (one uppercase micro-label role).
 * Public APIs are unchanged.
 */
import type { ReactNode } from "react";
import { SectionLabel } from "../atoms/section.js";

const HEADING_SIZE: Record<1 | 2 | 3, string> = {
  1: "text-2xl",
  2: "text-xl",
  3: "text-base",
};

// Eyebrow is just the page-level name for the ONE uppercase micro-label role —
// it delegates to SectionLabel so there is a single implementation, never a copy.
export function Eyebrow(props: { readonly children: ReactNode }) {
  return <SectionLabel>{props.children}</SectionLabel>;
}

export function Heading(props: { readonly children: ReactNode; readonly level?: 1 | 2 | 3 }) {
  const level = props.level ?? 1;
  const Tag = `h${level}` as "h1" | "h2" | "h3";
  return (
    <Tag className={`m-0 font-semibold leading-tight text-foreground ${HEADING_SIZE[level]}`}>
      {props.children}
    </Tag>
  );
}

export function Text(props: { readonly children: ReactNode; readonly tone?: "default" | "muted" }) {
  return (
    <p className={`m-0 text-sm ${props.tone === "muted" ? "text-muted-foreground" : "text-foreground"}`}>
      {props.children}
    </p>
  );
}

export function PageHeader(props: {
  /** A breadcrumb trail above the title (the path back up). On a detail page it
   * replaces the eyebrow; pass one OR the other, not both. */
  readonly breadcrumb?: ReactNode;
  readonly eyebrow?: ReactNode;
  readonly title: ReactNode;
  readonly description?: ReactNode;
}) {
  return (
    <header className="mb-6 grid gap-1.5">
      {props.breadcrumb !== undefined ? props.breadcrumb : null}
      {props.eyebrow !== undefined ? <Eyebrow>{props.eyebrow}</Eyebrow> : null}
      <Heading>{props.title}</Heading>
      {props.description !== undefined ? <Text tone="muted">{props.description}</Text> : null}
    </header>
  );
}
