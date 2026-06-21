/**
 * The print-faithful renderer — a MODELED document (P6 schema + the model's
 * sectionLabels) becomes a standalone, print-CSS HTML instrument: header,
 * labeled body sections in model order, the §300.321(a)(4) signature block
 * from the acts record. This is the "Create PDF" parity seam: browsers print
 * it to PDF today; a server-side HTML→PDF engine swaps in behind the same
 * function later. PURE — callers gate access (document.read) first.
 *
 * Escaping: every interpolated value passes esc(). The artifact must never
 * execute content — a section body is text, period (the same reason the
 * upload allowlist refuses SVG/HTML).
 */
import type { Document, DocumentModel, DocumentSignature } from "@keystone/plugin-document-common";

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const POSTURE_TEXT: Readonly<Record<string, string>> = {
  agree: "Agree",
  agree_with_exceptions: "Agree, with noted exceptions",
  disagree: "Do not agree",
};

export interface RenderInput {
  readonly doc: Document;
  readonly model: DocumentModel;
  /** The matter's display title (the student), resolved by the caller. */
  readonly matterTitle: string;
  readonly signatures: readonly DocumentSignature[];
  /** Render THIS body snapshot (an executed version) instead of the live profile. */
  readonly profileOverride?: Readonly<Record<string, unknown>>;
  /** Stamped under the header for executed artifacts ("Executed version 3"). */
  readonly executionNote?: string;
}

/** The document's body record per the model's bodyKey convention. */
function bodyOf(model: DocumentModel, profile: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  if (model.bodyKey === undefined) return profile;
  const nested = profile[model.bodyKey];
  return typeof nested === "object" && nested !== null ? (nested as Readonly<Record<string, unknown>>) : {};
}

export function renderDocumentHtml(input: RenderInput): string {
  const { doc, model, matterTitle, signatures } = input;
  const profile = input.profileOverride ?? doc.profile;
  const body = bodyOf(model, profile);
  const labels = model.sectionLabels ?? {};
  // ALLOWLIST by the model's declared sections — never render an unmodeled key.
  // A document-read grant is all-or-nothing per document; the renderer must not
  // surface an internal/scratch field the model didn't declare (it would ship
  // to a family viewer of a post-share doc). A model with NO labels falls back
  // to its declared body keys, never arbitrary profile contents.
  const orderedKeys = Object.keys(labels).length > 0 ? Object.keys(labels) : Object.keys(body);

  const sections = orderedKeys
    .map((key) => {
      const value = body[key];
      if (typeof value !== "string" || value.trim() === "") return "";
      return `<section><h2>${esc(labels[key] ?? key)}</h2><p>${esc(value)}</p></section>`;
    })
    .join("");

  const signatureRows = signatures
    .map((s) => {
      const status =
        s.signedAt !== null
          ? `Signed ${esc(s.signedAt.slice(0, 10))}${s.posture !== null ? ` — ${esc(POSTURE_TEXT[s.posture] ?? s.posture)}` : ""}${s.stale ? " (covers an earlier version)" : ""}`
          : "Not signed";
      return `<tr><td>${esc(s.role.replace(/_/g, " "))}</td><td>${esc(s.partyId)}</td><td>${status}</td></tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(doc.title)}</title>
<style>
  @page { margin: 2cm; }
  body { font: 13px/1.55 Georgia, 'Times New Roman', serif; color: #111; max-width: 46rem; margin: 2rem auto; padding: 0 1rem; }
  header { border-bottom: 2px solid #111; padding-bottom: .75rem; margin-bottom: 1.25rem; }
  h1 { font-size: 1.35rem; margin: 0 0 .25rem; }
  .meta { color: #444; font-size: .85rem; }
  .note { margin-top: .4rem; font-size: .85rem; font-style: italic; }
  h2 { font-size: .95rem; text-transform: uppercase; letter-spacing: .04em; margin: 1.1rem 0 .25rem; }
  section p { margin: 0; white-space: pre-wrap; }
  table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; font-size: .9rem; }
  th, td { text-align: left; border-top: 1px solid #999; padding: .45rem .3rem; }
  th { font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; }
  footer { margin-top: 2rem; color: #666; font-size: .75rem; }
  @media print { body { margin: 0; max-width: none; } }
</style>
</head>
<body>
<header>
  <h1>${esc(doc.title)}</h1>
  <div class="meta">${esc(model.label)} · ${esc(matterTitle)} · Status: ${esc(doc.state.replace(/_/g, " "))} · ${esc(doc.updatedAt.slice(0, 10))}</div>
  ${input.executionNote !== undefined ? `<div class="note">${esc(input.executionNote)}</div>` : ""}
</header>
${sections === "" ? "<p><em>No content recorded yet.</em></p>" : sections}
${
  signatures.length > 0
    ? `<table><thead><tr><th>Role</th><th>Signer</th><th>Status</th></tr></thead><tbody>${signatureRows}</tbody></table>`
    : ""
}
<footer>Generated by Keystone · document ${esc(doc.id)} · this record is maintained with a full audit history.</footer>
</body>
</html>`;
}
