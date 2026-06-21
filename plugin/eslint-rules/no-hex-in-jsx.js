/**
 * ESLint rule: ban hex color literals in JSX.
 *
 * The framework's color contract (D-0031) says every color lives
 * in `packages/ui/src/tokens.css` as a CSS custom property. JSX
 * reads them via `var(--ui-*)`. Hardcoded hex literals like
 * `"#5e6ad2"` in a style prop or a CSS-in-TS string bypass the
 * token system — the design starts to drift.
 *
 * The rule flags any string Literal inside a JSX subtree whose
 * value contains a 3- or 6-digit hex color (`#abc` / `#abcdef`,
 * optionally with alpha — `#abcd` / `#abcdef12`). Comments are
 * ignored (ESLint doesn't walk them).
 *
 * Exempt by file glob (configured in eslint.config.js):
 *   - tokens.css         — the canonical source
 *   - *.test.tsx         — test fixtures sometimes inline values
 *
 * Example violations:
 *   <div style={{ color: "#5e6ad2" }} />          // ERROR — use var(--ui-accent)
 *   <div style={{ background: "#fff" }} />        // ERROR — use var(--ui-surface)
 *   `box-shadow: 0 0 0 2px #e6e7ea`               // ERROR — use var(--ui-hairline)
 */
const HEX_COLOR_RE = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{1}|[0-9a-fA-F]{3}|[0-9a-fA-F]{5})?\b/;

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Hex color literals in JSX subtrees bypass the token system — use var(--ui-*) instead.",
    },
    schema: [],
    messages: {
      noHex:
        'Hex color "{{hex}}" in JSX bypasses the token system. Use a CSS custom property declared in `tokens.css` (e.g. `var(--ui-accent)`).',
    },
  },
  create(context) {
    let jsxDepth = 0;

    function checkLiteral(node, value) {
      const m = HEX_COLOR_RE.exec(value);
      if (m !== null) {
        context.report({
          node,
          messageId: "noHex",
          data: { hex: m[0] },
        });
      }
    }

    return {
      JSXElement() {
        jsxDepth += 1;
      },
      "JSXElement:exit"() {
        jsxDepth -= 1;
      },
      JSXFragment() {
        jsxDepth += 1;
      },
      "JSXFragment:exit"() {
        jsxDepth -= 1;
      },
      Literal(node) {
        if (jsxDepth === 0) return;
        if (typeof node.value !== "string") return;
        checkLiteral(node, node.value);
      },
      TemplateElement(node) {
        if (jsxDepth === 0) return;
        const raw = node.value.cooked ?? node.value.raw;
        if (typeof raw !== "string") return;
        checkLiteral(node, raw);
      },
    };
  },
};
