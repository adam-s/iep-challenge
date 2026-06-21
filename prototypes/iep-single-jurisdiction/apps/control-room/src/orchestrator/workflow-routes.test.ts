import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseWorkflow } from "./workflow-schema";

// CI check: every `navigate` step in every checked-in workflow JSON
// must point at a real route in apps/web. Without this, the harness
// only catches "missing route" at workflow run time — a 30-second
// Playwright timeout instead of a fast vitest fail.
//
// The route check walks apps/web/src/app for every page.tsx and
// builds a list of matchers that account for Next.js dynamic
// segments (`[id]`, `[slug]`, `[...rest]`, `[[...optional]]`).
// A workflow path matches if every segment matches the
// corresponding segment in some page.tsx route.

const WORKFLOWS_DIR = path.resolve(__dirname, "../../workflows");
const APP_ROOT = path.resolve(__dirname, "../../../web/src/app");

type RouteMatcher = {
  // Number of path segments after the leading slash.
  segments: string[];
  // Source file (for error messages).
  source: string;
};

function listRoutes(root: string): RouteMatcher[] {
  const out: RouteMatcher[] = [];
  function walk(dir: string, relPathParts: string[]): void {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        // Skip route-group folders `(name)` — they don't add a path segment.
        if (entry.startsWith("(") && entry.endsWith(")")) {
          walk(full, relPathParts);
          continue;
        }
        // Skip private folders `_name`.
        if (entry.startsWith("_")) continue;
        // Skip api routes (workflows don't navigate to those).
        if (entry === "api" && relPathParts.length === 0) continue;
        walk(full, [...relPathParts, entry]);
      } else if (entry === "page.tsx" || entry === "page.ts") {
        out.push({
          segments: relPathParts,
          source: path.relative(APP_ROOT, full),
        });
      }
    }
  }
  walk(root, []);
  return out;
}

function segmentMatches(routeSeg: string, navSeg: string): boolean {
  // Catch-all `[[...rest]]` — matches zero-or-more remaining segments.
  // Handled at the caller because it changes arity.
  // `[...rest]` — matches one-or-more remaining segments. Same.
  // `[id]` — matches exactly one segment.
  // `literal` — matches exactly one literal segment.
  if (routeSeg.startsWith("[") && routeSeg.endsWith("]")) {
    return true;
  }
  return routeSeg === navSeg;
}

function pathMatchesRoute(
  navSegments: string[],
  route: RouteMatcher,
): boolean {
  const { segments } = route;
  // Catch-all segment handling.
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.startsWith("[[...") && seg.endsWith("]]")) {
      // Optional catch-all: matches the rest of navSegments (including
      // none). All earlier segments must have matched.
      return navSegments.length >= i;
    }
    if (seg.startsWith("[...") && seg.endsWith("]")) {
      // Required catch-all: matches one or more remaining segments.
      return navSegments.length > i;
    }
    if (i >= navSegments.length) return false;
    if (!segmentMatches(seg, navSegments[i])) return false;
  }
  // All route segments matched; nav must have no extras.
  return navSegments.length === segments.length;
}

function navPathToSegments(navPath: string): string[] {
  // Strip query string / fragment if present; workflows shouldn't use
  // them today but be defensive.
  const clean = navPath.split("?")[0].split("#")[0];
  return clean.split("/").filter((s) => s.length > 0);
}

function workflowNavPaths(): Array<{ workflow: string; stepId: string; path: string }> {
  const out: Array<{ workflow: string; stepId: string; path: string }> = [];
  const files = readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    const raw = JSON.parse(readFileSync(path.join(WORKFLOWS_DIR, file), "utf8"));
    const wf = parseWorkflow(raw);
    for (const step of wf.steps) {
      if (step.kind === "navigate") {
        out.push({ workflow: file, stepId: step.id, path: step.path });
      }
    }
  }
  return out;
}

describe("workflow navigate paths resolve to apps/web routes", () => {
  const routes = listRoutes(APP_ROOT);

  it("apps/web is reachable from this test (sanity)", () => {
    expect(routes.length).toBeGreaterThan(20);
  });

  const navs = workflowNavPaths();

  for (const nav of navs) {
    it(`${nav.workflow}#${nav.stepId} → ${nav.path}`, () => {
      const segments = navPathToSegments(nav.path);
      const matched = routes.some((r) => pathMatchesRoute(segments, r));
      if (!matched) {
        // Build a helpful error: show the closest-prefix routes the
        // tree did have, so the author can correct the workflow
        // quickly.
        const candidates = routes
          .filter((r) =>
            r.segments[0] === segments[0] ||
            (r.segments[0] && segments[0]?.startsWith(r.segments[0])),
          )
          .map((r) => "/" + r.segments.join("/"))
          .sort();
        expect(matched, [
          `Workflow ${nav.workflow} step ${nav.stepId} navigates to ${nav.path}`,
          `but no page.tsx in apps/web/src/app matches.`,
          "",
          "Nearest existing routes under the same root:",
          ...candidates.slice(0, 8).map((c) => `  ${c}`),
        ].join("\n")).toBe(true);
      }
    });
  }
});
