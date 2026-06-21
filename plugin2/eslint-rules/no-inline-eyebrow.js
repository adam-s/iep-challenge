/**
 * ESLint rule: ban inline uppercase-letter-spaced label styling.
 *
 * The `<Eyebrow>` primitive (`@plugin/ui/primitives/Eyebrow`)
 * absorbs the uppercase + letter-spaced + small label pattern that
 * appears 12+ times across plugin/. Inline copies are
 * design-system drift.
 *
 * Detection heuristic: an ObjectExpression in a JSX `style` prop
 * that contains BOTH `textTransform: "uppercase"` AND `letterSpacing`
 * (any value). That combination is the unique fingerprint — body
 * text doesn't use letter-spacing, and uppercase without
 * letter-spacing is a different pattern (a heading shouted).
 *
 * Exempt by file glob (configured in eslint.config.js):
 *   - packages/ui/src/primitives/Eyebrow.tsx (canonical)
 *   - packages/ui/src/primitives/KeyValueField.tsx (uses Eyebrow)
 *   - *.test.tsx / **&#x2F;__tests__&#x2F;** (test fixtures)
 *
 * Example violation:
 *   <span style={{
 *     textTransform: "uppercase",
 *     letterSpacing: "0.06em",
 *     fontSize: 11,
 *     color: "var(--ui-muted)",
 *   }}>PWN RETURN DUE</span>
 *
 * Correct:
 *   import { Eyebrow } from "@plugin/ui";
 *   <Eyebrow tone="warn">PWN RETURN DUE</Eyebrow>
 */

function getPropName(prop) {
  if (prop.type !== "Property" || prop.key.type !== "Identifier") return null;
  return prop.key.name;
}

function isStringLiteralValue(value, expected) {
  return (
    value.type === "Literal" &&
    typeof value.value === "string" &&
    value.value === expected
  );
}

function hasEyebrowFingerprint(properties) {
  let hasUppercase = false;
  let hasLetterSpacing = false;
  for (const prop of properties) {
    const name = getPropName(prop);
    if (name === "textTransform" && isStringLiteralValue(prop.value, "uppercase")) {
      hasUppercase = true;
    }
    if (name === "letterSpacing") {
      hasLetterSpacing = true;
    }
  }
  return hasUppercase && hasLetterSpacing;
}

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Inline uppercase + letter-spaced labels duplicate the @plugin/ui Eyebrow primitive.",
    },
    schema: [],
    messages: {
      noInline:
        "Inline eyebrow (textTransform: uppercase + letterSpacing) detected. Import `Eyebrow` from `@plugin/ui` and use it instead. See packages/ui/README.md.",
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== "JSXIdentifier" || node.name.name !== "style")
          return;
        if (
          node.value === null ||
          node.value.type !== "JSXExpressionContainer"
        )
          return;
        const expr = node.value.expression;
        if (expr.type !== "ObjectExpression") return;
        if (hasEyebrowFingerprint(expr.properties)) {
          context.report({ node, messageId: "noInline" });
        }
      },
    };
  },
};
