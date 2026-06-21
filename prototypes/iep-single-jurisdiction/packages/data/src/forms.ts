// Helpers for translating HTML FormData into Zod-friendly objects.
// Lives at the @iep/data boundary because every server action that posts
// a form goes through this normalization before parsing.

// HTML forms post empty optional fields as empty strings, not as
// undefined. Zod's `.optional()` only treats undefined as missing, so a
// `.regex().optional()` on a blank `<input type="date">` fails before
// the optional semantics apply.
//
// Normalize at the FormData → object boundary: drop entries whose value
// is the empty string. Use this instead of
// `Object.fromEntries(formData.entries())` at every safeParse call site.
//
// Why drop instead of converting "" → undefined: Zod's discriminated
// unions and `.default()` semantics both treat missing keys and explicit
// `undefined` differently in some cases. Dropping is the conservative
// shape — the parser sees a clean object with only present fields.
//
// File values pass through unchanged (Playwright-driven file uploads
// land as a `File` instance, not a string).
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && value.length === 0) continue;
    out[key] = value;
  }
  return out;
}
