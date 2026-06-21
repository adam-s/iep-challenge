/**
 * Frontend projection — the split-process safety net. plugin/ and plugin2
 * were single-process; plugin3 is a Vite SPA + a backend, so config must
 * NOT leak to the browser bundle by default. Rule (fail closed):
 *   - default visibility is `backend`; a leaf reaches the SPA only if it
 *     (or an ancestor) is explicitly `.frontend()`,
 *   - `.secret()` / `.backend()` on a node overrides a `frontend` ancestor
 *     back off (secret is also a redaction signal elsewhere),
 *   - objects/lists are projected structurally: a `frontend` object keeps
 *     only its non-excluded fields; a `frontend` list of objects strips
 *     secret/backend fields from each item.
 * `projectFrontend(schema, value)` runs on the already-validated (defaults
 * applied) value, so the SPA receives defaulted frontend config.
 */
import type { FormDescriptor, SchemaNode, Visibility } from "./schema.js";

const OMIT = Symbol("omit");

export function projectFrontend(schema: SchemaNode, value: unknown): unknown {
  const projected = project(schema.describe(), value, "backend");
  return projected === OMIT ? {} : projected;
}

function project(
  desc: FormDescriptor,
  value: unknown,
  inherited: Visibility,
): unknown | typeof OMIT {
  // `.secret()` SEALS its whole subtree: nothing beneath a secret node ever
  // ships, even a descendant explicitly marked `.frontend()`. (Plain backend
  // — the default or `.backend()` — is weaker: a descendant may still opt a
  // single leaf back into `frontend`.) Secret is the authoritative "off".
  if (desc.visibility === "secret") return OMIT;
  const effective: Visibility = desc.visibility ?? inherited;

  if (desc.kind === "object") {
    const fields = desc.fields ?? {};
    const obj = typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
    const out: Record<string, unknown> = {};
    let kept = false;
    for (const [key, childDesc] of Object.entries(fields)) {
      const child = project(childDesc, obj[key], effective);
      if (child !== OMIT) {
        out[key] = child;
        kept = true;
      }
    }
    // An object survives only if it carries at least one frontend-visible leaf.
    return kept ? out : OMIT;
  }

  if (desc.kind === "list") {
    if (effective !== "frontend") return OMIT;
    if (!Array.isArray(value)) return OMIT;
    const itemDesc = desc.itemDescriptor;
    if (itemDesc?.kind === "object") {
      // Project each item so secret/backend item-fields are stripped.
      const items = value.map((el) => project(itemDesc, el, effective));
      return items.map((it) => (it === OMIT ? {} : it));
    }
    return value; // frontend list of scalars — ship as-is
  }

  // scalar leaf
  return effective === "frontend" ? value : OMIT;
}
