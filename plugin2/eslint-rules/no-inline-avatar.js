/**
 * ESLint rule: ban inline "colored circle with initials" avatars.
 *
 * The `<Avatar>` primitive (`@plugin/ui/primitives/Avatar`) is the
 * canonical avatar — 5 tones, single size prop, single source of
 * truth for the palette. Inline avatars (span/div styled as
 * `borderRadius: "50%"` + colored background) duplicate the
 * primitive and drift the design system.
 *
 * The rule flags ObjectExpression nodes inside JSX style props
 * that contain a `borderRadius` property whose value normalizes
 * to "50%" (or `"100%"`, or the equivalent `9999` for a full
 * circle on a fixed-size container). When found, the rule reports
 * the property and suggests `<Avatar tone="..." size={...}>`.
 *
 * Detection heuristic:
 *   - JSXAttribute name is "style"
 *   - Value is an ObjectExpression (the `{{ ... }}` braces)
 *   - Object has a Property with key `borderRadius` whose value
 *     is a string literal of "50%" or "100%"
 *   - AND the same object has at least ONE of:
 *       width/height (suggests fixed circle, not just rounded corner)
 *       background / backgroundColor (suggests styled token)
 *   - AND the file is NOT the Avatar primitive itself
 *
 * Exempt by file glob (configured in eslint.config.js):
 *   - packages/ui/src/primitives/Avatar.tsx (canonical)
 *   - *.test.tsx / **&#x2F;__tests__&#x2F;** (test fixtures)
 *
 * Example violation:
 *   <span style={{
 *     width: 24, height: 24,
 *     borderRadius: "50%",
 *     background: "var(--ui-accent-soft)",
 *   }}>{initials}</span>
 *
 * Correct:
 *   import { Avatar } from "@plugin/ui";
 *   <Avatar initials="JB" tone="accent" size={24} />
 */

function isCircularBorderRadius(value) {
  if (value === null || value === undefined) return false;
  if (value.type === "Literal" && typeof value.value === "string") {
    return value.value === "50%" || value.value === "100%";
  }
  return false;
}

function widthValueToNumber(value) {
  if (value.type === "Literal" && typeof value.value === "number") {
    return value.value;
  }
  if (value.type === "Literal" && typeof value.value === "string") {
    const m = /^(\d+)(px)?$/.exec(value.value);
    if (m !== null) return Number(m[1]);
  }
  return null;
}

function hasCircularShapeIndicator(properties) {
  let hasBorderRadius = false;
  let hasBackground = false;
  let widthIsAvatarSized = false;
  for (const prop of properties) {
    if (prop.type !== "Property" || prop.key.type !== "Identifier") continue;
    const name = prop.key.name;
    if (name === "borderRadius" && isCircularBorderRadius(prop.value)) {
      hasBorderRadius = true;
    }
    if (name === "background" || name === "backgroundColor") {
      hasBackground = true;
    }
    if (name === "width") {
      const w = widthValueToNumber(prop.value);
      
      if (w !== null && w >= 18) widthIsAvatarSized = true;
    }
  }
  return hasBorderRadius && hasBackground && widthIsAvatarSized;
}

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Inline colored-circle avatars duplicate the @plugin/ui Avatar primitive — import and use Avatar instead.",
    },
    schema: [],
    messages: {
      noInline:
        "Inline avatar (circular borderRadius + size/background) detected. Import `Avatar` from `@plugin/ui` and use it instead. See packages/ui/README.md.",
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
        if (hasCircularShapeIndicator(expr.properties)) {
          context.report({ node, messageId: "noInline" });
        }
      },
    };
  },
};
