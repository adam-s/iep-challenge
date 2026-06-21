/**
 * Mustache-style {{path}} substitution.
 *
 * Lifted from apps/messages/src/lib/markdown/render.tsx (same
 * regex + lookup logic). Pure function; no React.
 *
 * Unknown paths → empty string (matches the messages app's behavior).
 * Whitespace inside `{{ ... }}` is tolerated.
 */
const PLACEHOLDER = /\{\{\s*([^}\s]+(?:\.[^}\s]+)*)\s*\}\}/g;

export function interpolate(
  template: string,
  vars: Record<string, unknown>,
): string {
  return template.replace(PLACEHOLDER, (_, path: string) => {
    const value = lookup(vars, path);
    return value === undefined || value === null ? "" : String(value);
  });
}

function lookup(root: unknown, path: string): unknown {
  const segments = path.split(".");
  let cur: unknown = root;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}
