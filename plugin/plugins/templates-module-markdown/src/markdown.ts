/**
 * Minimal Markdown → HTML transform for template bodies.
 *
 * Supported (deliberately small):
 *   **bold**, *italic*, `code` inline
 *   [text](url) — anchor with target="_blank" rel="noopener"
 *   - bullet (contiguous lines become one <ul>)
 *   blank lines separate paragraphs
 *
 * Anything else renders as plain escaped text. No HTML in input is
 * preserved; everything is escaped first. Safe to render as
 * trusted-string into a sanitization-aware UI surface.
 */

const ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPE_MAP[c] ?? c);
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}

function inline(s: string): string {
  // Order matters: escape first, then apply patterns to the escaped
  // string (the inline patterns don't need raw HTML).
  let out = escapeHtml(s);
  // Links: [text](url)
  out = out.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, text: string, url: string) =>
      `<a href="${escapeAttr(url)}" target="_blank" rel="noopener">${text}</a>`,
  );
  // Bold: **...**
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic: *...*
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // Inline code: `...`
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  return out;
}

export function markdownToHtml(src: string): string {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let para: string[] = [];
  let ul: string[] | null = null;

  const flushPara = (): void => {
    if (para.length > 0) {
      out.push(`<p>${inline(para.join(" "))}</p>`);
      para = [];
    }
  };
  const flushList = (): void => {
    if (ul !== null) {
      const items = ul.map((item) => `<li>${inline(item)}</li>`).join("");
      out.push(`<ul>${items}</ul>`);
      ul = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line.length === 0) {
      flushPara();
      flushList();
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      flushPara();
      if (ul === null) ul = [];
      ul.push(line.slice(2));
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return out.join("");
}
