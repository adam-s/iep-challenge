/**
 * Path matcher for plugin route contributions.
 *
 * Each plugin contributes one or more `RouteData` entries via
 * `PageBlueprint.create({ path, element, ... })`. The host's
 * catch-all (`apps/host/app/[[...path]]/page.tsx`) resolves the
 * incoming pathname against this table and renders the matching
 * element.
 *
 * Supported path patterns:
 *   - Static: `/admin`
 *   - Single dynamic segment: `/feed/:threadId`
 *   - Multiple dynamic segments: `/meetings/:meetingId/pwn`
 *   - Trailing wildcard splat: `/admin/*` (matched as one segment
 *     under the synthetic key `*`)
 *
 * Specificity order: more-specific patterns win — fewer dynamic
 * segments rank higher; longer literal prefixes break ties. The
 * caller does not need to sort.
 */
import type { RouteData } from "./coreExtensionData.js";

export interface RouteMatch {
  readonly route: RouteData;
  readonly params: Readonly<Record<string, string>>;
}

interface ParsedPattern {
  readonly segments: readonly PatternSegment[];
  readonly hasSplat: boolean;
}

type PatternSegment =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "param"; readonly name: string }
  | { readonly kind: "splat" };

function parse(pattern: string): ParsedPattern {
  const segments = pattern
    .split("/")
    .filter((s) => s.length > 0)
    .map((s): PatternSegment => {
      if (s === "*") return { kind: "splat" };
      if (s.startsWith(":")) return { kind: "param", name: s.slice(1) };
      return { kind: "literal", value: s };
    });
  return {
    segments,
    hasSplat:
      segments.length > 0 && segments[segments.length - 1]?.kind === "splat",
  };
}

/**
 * Specificity score — lower is more specific (literal segments).
 * Used to sort competing matches.
 */
function score(p: ParsedPattern): number {
  let s = 0;
  for (const seg of p.segments) {
    s = s * 10 + (seg.kind === "literal" ? 0 : seg.kind === "param" ? 1 : 2);
  }
  return s;
}

function tryMatch(
  parsed: ParsedPattern,
  pathSegments: readonly string[],
): Readonly<Record<string, string>> | undefined {
  const { segments, hasSplat } = parsed;
  if (hasSplat) {
    if (pathSegments.length < segments.length - 1) return undefined;
  } else if (pathSegments.length !== segments.length) {
    return undefined;
  }
  const params: Record<string, string> = {};
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (seg.kind === "literal") {
      if (pathSegments[i] !== seg.value) return undefined;
    } else if (seg.kind === "param") {
      const v = pathSegments[i];
      if (v === undefined) return undefined;
      params[seg.name] = decodeURIComponent(v);
    } else {
      params["*"] = pathSegments.slice(i).map(decodeURIComponent).join("/");
      break;
    }
  }
  return params;
}

/**
 * Match `pathname` against the registry's contributions; return the
 * most-specific match or `undefined`. Pathnames are normalized
 * (leading/trailing slashes stripped to compare cleanly).
 */
export function matchRoute(
  pathname: string,
  routes: readonly RouteData[],
): RouteMatch | undefined {
  const pathSegments = pathname.split("/").filter((s) => s.length > 0);
  const ranked: { route: RouteData; parsed: ParsedPattern }[] = routes.map(
    (route) => ({ route, parsed: parse(route.path) }),
  );
  // Sort ascending by specificity so the first hit is the most
  // specific. Tie-breaker: longer pattern wins (more literal anchors).
  ranked.sort((a, b) => {
    const sa = score(a.parsed);
    const sb = score(b.parsed);
    if (sa !== sb) return sa - sb;
    return b.parsed.segments.length - a.parsed.segments.length;
  });
  for (const { route, parsed } of ranked) {
    const params = tryMatch(parsed, pathSegments);
    if (params !== undefined) return { route, params };
  }
  return undefined;
}
