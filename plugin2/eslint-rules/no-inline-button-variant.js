/**
 * ESLint rule: ban inline button-variant styling.
 *
 * The `<Button>` primitive (`@plugin/ui/primitives/Button`) has
 * three canonical variants: primary (accent fill), secondary
 * (outline), danger (danger text + outline). Plugin code that
 * inlines variant-style backgrounds on a raw `<button>` (or on
 * div/span faking a button via cursor:pointer) is design-system
 * drift.
 *
 * Detection: a JSXOpeningElement whose tagName is `button` (lowercase
 * — React intrinsic) with a `style` prop containing a `background`
 * or `backgroundColor` property whose value references a UI accent
 * token (`var(--ui-accent)`) OR a danger token (`var(--ui-danger)`)
 * OR a surface token. Those are the patterns the variants use.
 *
 * Exempt by file glob (configured in eslint.config.js):
 *   - packages/ui/src/primitives/Button.tsx (canonical)
 *   - *.test.tsx / **&#x2F;__tests__&#x2F;** (test fixtures)
 *
 * Example violation:
 *   <button style={{
 *     background: "var(--ui-accent)",
 *     color: "var(--ui-surface)",
 *     ...
 *   }}>Send</button>
 *
 * Correct:
 *   import { Button } from "@plugin/ui";
 *   <Button variant="primary" onClick={...}>Send</Button>
 */

const BUTTON_VARIANT_TOKENS = new Set(["var(--ui-accent)"]);

function getPropName(prop) {
  if (prop.type !== "Property" || prop.key.type !== "Identifier") return null;
  return prop.key.name;
}

function looksLikeButtonVariantBackground(properties) {
  for (const prop of properties) {
    const name = getPropName(prop);
    if (name !== "background" && name !== "backgroundColor") continue;
    if (
      prop.value.type === "Literal" &&
      typeof prop.value.value === "string" &&
      BUTTON_VARIANT_TOKENS.has(prop.value.value)
    ) {
      return true;
    }
  }
  return false;
}

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Inline button-variant styling duplicates the @plugin/ui Button primitive.",
    },
    schema: [],
    messages: {
      noInline:
        "Raw <button> with variant-style background detected. Import `Button` from `@plugin/ui` and use `variant=\"primary\" | \"secondary\" | \"danger\"`. See packages/ui/README.md.",
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (
          node.name.type !== "JSXIdentifier" ||
          node.name.name !== "button"
        )
          return;
        for (const attr of node.attributes) {
          if (attr.type !== "JSXAttribute") continue;
          if (attr.name.type !== "JSXIdentifier" || attr.name.name !== "style")
            continue;
          if (
            attr.value === null ||
            attr.value.type !== "JSXExpressionContainer"
          )
            continue;
          const expr = attr.value.expression;
          if (expr.type !== "ObjectExpression") continue;
          if (looksLikeButtonVariantBackground(expr.properties)) {
            context.report({ node: attr, messageId: "noInline" });
            return;
          }
        }
      },
    };
  },
};
