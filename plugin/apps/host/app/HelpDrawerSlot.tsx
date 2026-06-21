"use client";

/**
 * HelpDrawerSlot — client wrapper that picks the matching help block
 * by current pathname + active persona kind, then renders the
 * <HelpDrawer />. Mounted in the topbar via AppShell's helpSlot.
 *
 * The layout (server component) can't read the current pathname,
 * so this client wrapper passes ALL contributed help blocks down +
 * uses next/navigation's usePathname to pick the active one. Cheap
 * — there are <100 blocks total and the lookup runs once per render.
 */
import { useMemo, type ReactElement } from "react";
import { usePathname } from "next/navigation";
import {
  HelpDrawer,
  type PageHelpContent,
  type PageHelpData,
} from "@plugin/ui";

interface Props {
  readonly blocks: readonly PageHelpData[];
  readonly personaKind?: string;
  readonly personaName?: string;
}

function matchesPathPattern(pathname: string, pattern: string): boolean {
  // Exact match.
  if (pathname === pattern) return true;
  // Param-style match: split on /, compare segment-by-segment.
  // Pattern segments starting with `:` match any non-empty real
  // segment. Same matcher PageBlueprint uses (kept local to avoid
  // pulling matchRoute's heavier dependency tree into the client).
  const a = pathname.replace(/\/$/, "").split("/").filter(Boolean);
  const b = pattern.replace(/\/$/, "").split("/").filter(Boolean);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const seg = b[i] ?? "";
    if (seg.startsWith(":")) continue;
    if (a[i] !== seg) return false;
  }
  return true;
}

function pickContent(
  blocks: readonly PageHelpData[],
  pathname: string,
  personaKind: string | undefined,
): PageHelpContent | null {
  const match = blocks.find((b) => matchesPathPattern(pathname, b.pathPattern));
  if (match === undefined) return null;
  if (personaKind !== undefined && match.content[personaKind] !== undefined) {
    return match.content[personaKind];
  }
  return match.content.default;
}

export function HelpDrawerSlot(props: Props): ReactElement {
  const pathname = usePathname();
  const content = useMemo(
    () => pickContent(props.blocks, pathname ?? "/", props.personaKind),
    [props.blocks, props.personaKind, pathname],
  );
  return (
    <HelpDrawer
      content={content}
      {...(props.personaKind !== undefined ? { personaKind: props.personaKind } : {})}
      {...(props.personaName !== undefined ? { personaName: props.personaName } : {})}
    />
  );
}
