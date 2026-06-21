/**
 * rewriteForViewer — second-person rewrite helper.
 *
 * Family-persona surfaces (homepage stream, per-student
 * Feed tab, /feed thread detail) read better when the
 * parent's own name in body copy is swapped to "you".
 * The system stores ONE body per post (cm-voiced) and
 * consumers opt into the rewrite at render time.
 *
 * Encoding:
 *   - Returns the original string when `viewerNames` is
 *     empty (every non-family persona).
 *   - Names processed longest-first so a 2-token full name
 *     rewrites before a 1-token first name (otherwise the
 *     short token would partially rewrite the long one).
 *   - Word-boundary regex (\b…\b) so "Pat" doesn't bleed
 *     into "Patrick" or "Pat's" — but does match "Pat" at
 *     the start, middle, end of a sentence.
 */
export function rewriteForViewer(
  text: string,
  viewerNames: ReadonlySet<string>,
): string {
  if (viewerNames.size === 0) return text;
  const ordered = [...viewerNames].sort((a, b) => b.length - a.length);
  let out = text;
  for (const name of ordered) {
    if (name.length === 0) continue;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${escaped}\\b`, "g"), "you");
  }
  return out;
}

/**
 * Build the viewer-name set for a persona. Family personas
 * get their display name (with and without role parens) +
 * their first name; other personas return an empty set
 * (no rewrite).
 */
export function viewerNamesFor(persona: {
  readonly kind: string;
  readonly displayName: string;
}): ReadonlySet<string> {
  if (persona.kind !== "family") return new Set();
  const cleaned = persona.displayName.replace(/\([^)]*\)/g, "").trim();
  const first = cleaned.split(/\s+/)[0] ?? "";
  return new Set(
    [persona.displayName, cleaned, first].filter((n) => n.length > 0),
  );
}
