/**
 * ESLint rule: no-route-visual-utilities
 *
 * Enforces the visual contract. Routes under `src/app/**` may only use layout
 * utilities + SPACE-scale paddings/margins. Color / typography / radius /
 * shadow / font-weight / arbitrary `[…]` values / `style={…}` belong in
 * primitives, not route code.
 *
 * Primitives (src/components/primitives/**), ui (src/components/ui/**), viz
 * (src/components/viz/**), and tests are exempt.
 *
 * The rule reads `className` string literals on JSX elements (or
 * `cn(...)`/`clsx(...)`/template literal args) and flags utility tokens that
 * don't belong in routes. The full vocabulary is in
 * docs/design/visual-contract.md.
 */

// Token classification — kept small and explicit so the rule is auditable.
const DISALLOWED_EXACT = new Set([
  // Typography sizes (must use Heading/Body/Caption/Micro)
  "text-xs",
  "text-sm",
  "text-base",
  "text-lg",
  "text-xl",
  "text-2xl",
  "text-3xl",
  "text-4xl",
  "text-5xl",
  "text-6xl",
  "text-micro",
  "text-label",
  "text-body",
  "text-title",
  "text-hero",
  // Font weight / heading family
  "font-medium",
  "font-semibold",
  "font-bold",
  "font-heading",
  "font-numeric",
]);

// Disallowed prefixes — anything starting with these is rejected in routes.
const DISALLOWED_PREFIXES = [
  "leading-",
  "tracking-",
  "shadow-",
  "rounded-",
  // Border weight (border-2, border-4) — bare `border` and `border-t`/`border-b` are allowed
  // for layout dividers in primitives only, but in routes we keep things tighter.
];

// Foreground / background color prefixes that *aren't* the surface ladder.
// Routes are allowed `bg-bg-canvas|surface|surface-muted|surface-sunk` plus
// `text-fg-default|muted|subtle`; anything else is rejected.
const ALLOWED_BG = new Set([
  "bg-bg-canvas",
  "bg-bg-surface",
  "bg-bg-surface-muted",
  "bg-bg-surface-sunk",
  "bg-transparent",
]);
const ALLOWED_TEXT_COLOR = new Set([
  "text-fg-default",
  "text-fg-muted",
  "text-fg-subtle",
  // Alignment is layout, not color
  "text-left",
  "text-center",
  "text-right",
  "text-justify",
  "text-balance",
  "text-pretty",
  "text-wrap",
  "text-nowrap",
]);

// Border color tokens allowed in routes (only used to compose a status accent
// when wrapping a primitive that doesn't expose it). Keep tight.
const ALLOWED_BORDER_COLOR = new Set([
  "border-border-hairline",
  "border-border-default",
  "border-transparent",
]);

const SPACE_VALUES = new Set(["0", "px", "1", "2", "3", "4", "6", "8", "12", "auto"]);
const SPACE_PREFIXES = ["p-", "px-", "py-", "pt-", "pr-", "pb-", "pl-", "m-", "mx-", "my-", "mt-", "mr-", "mb-", "ml-"];

function classifyToken(raw) {
  // Strip leading variants like sm:, md:, lg:, hover:, focus:, dark:, group-*:
  let token = raw;
  let stripped = false;
  while (true) {
    const m = token.match(/^[a-z][a-z0-9-]*(\[[^\]]+\])?:(.+)$/);
    if (!m) break;
    token = m[2];
    stripped = true;
  }
  if (!token) return null;

  // Arbitrary value usage `something-[…]` — disallowed.
  if (/\[[^\]]+\]/.test(token)) {
    return {
      ok: false,
      reason: `arbitrary value '${raw}' is forbidden in route files; primitives own visual decisions`,
    };
  }

  if (DISALLOWED_EXACT.has(token)) {
    return {
      ok: false,
      reason: `'${raw}' is forbidden in route files; use a typography primitive (Heading/Body/Caption/Micro/Label/Eyebrow)`,
    };
  }

  for (const prefix of DISALLOWED_PREFIXES) {
    if (token.startsWith(prefix)) {
      return {
        ok: false,
        reason: `'${raw}' is forbidden in route files; this is a primitive's concern`,
      };
    }
  }

  // border-{n} weights
  if (/^border-\d+$/.test(token)) {
    return { ok: false, reason: `border weight '${raw}' is forbidden in route files` };
  }

  // bg-*
  if (token.startsWith("bg-") && !ALLOWED_BG.has(token)) {
    return {
      ok: false,
      reason: `'${raw}' background is not in the allow-list (use bg-bg-canvas/surface/surface-muted/surface-sunk); status colors belong in a primitive`,
    };
  }

  // text-* — distinguish allowed alignment + fg-* from forbidden sizes/colors
  if (token.startsWith("text-") && !ALLOWED_TEXT_COLOR.has(token)) {
    // status text — disallowed in routes
    if (token.startsWith("text-status-")) {
      return {
        ok: false,
        reason: `status color '${raw}' belongs in a primitive (e.g. StatusPill, ActionRow); routes must not author status colors directly`,
      };
    }
    // any other text-* not classified by DISALLOWED_EXACT — also forbidden
    return {
      ok: false,
      reason: `'${raw}' is forbidden in route files`,
    };
  }

  // border-* color
  if (
    token.startsWith("border-") &&
    !/^border-(t|r|b|l|x|y|s|e)$/.test(token) &&
    !/^border-(t|r|b|l|x|y|s|e)-(0|px|2|4)$/.test(token) &&
    !ALLOWED_BORDER_COLOR.has(token)
  ) {
    if (token.startsWith("border-status-")) {
      return {
        ok: false,
        reason: `status border '${raw}' belongs in a primitive; routes must not author status colors directly`,
      };
    }
    // Allow side-only border markers (`border-t`, `border-b`) and `border` itself.
    if (token === "border") return null;
    return {
      ok: false,
      reason: `'${raw}' border is not in the allow-list (use border-border-hairline/default)`,
    };
  }

  // Spacing prefixes — must be SPACE-scale values
  for (const prefix of SPACE_PREFIXES) {
    if (token.startsWith(prefix)) {
      const value = token.slice(prefix.length);
      if (!SPACE_VALUES.has(value)) {
        return {
          ok: false,
          reason: `'${raw}' uses non-SPACE-scale value '${value}'; allowed: ${[...SPACE_VALUES].join(", ")}`,
        };
      }
    }
  }

  // ring-* color
  if (token.startsWith("ring-") && !token.match(/^ring-(0|1|2|4|8|inset)$/)) {
    return {
      ok: false,
      reason: `'${raw}' focus ring belongs in a primitive`,
    };
  }

  void stripped;
  return null;
}

function checkClassNameString(node, context, raw) {
  if (typeof raw !== "string") return;
  const tokens = raw.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const verdict = classifyToken(token);
    if (verdict && verdict.ok === false) {
      context.report({ node, message: verdict.reason });
    }
  }
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid color, typography, radius, shadow, border-weight, and arbitrary Tailwind utilities in route files; routes only compose primitives.",
    },
    schema: [],
    messages: {},
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name?.name !== "className") return;
        const value = node.value;
        if (!value) return;
        if (value.type === "Literal" && typeof value.value === "string") {
          checkClassNameString(value, context, value.value);
          return;
        }
        if (value.type === "JSXExpressionContainer") {
          walkExpression(value.expression, context);
        }
      },
      // Inline style={...} — disallowed except when expression is a function call
      // or member access (escape hatch for dynamic positioning). String/object
      // literal styles get flagged.
      JSXOpeningElement(node) {
        for (const attr of node.attributes) {
          if (
            attr.type === "JSXAttribute" &&
            attr.name?.name === "style" &&
            attr.value?.type === "JSXExpressionContainer" &&
            attr.value.expression.type === "ObjectExpression"
          ) {
            const properties = attr.value.expression.properties;
            const allowed = new Set([
              "top",
              "left",
              "right",
              "bottom",
              "width",
              "height",
              "transform",
              "zIndex",
              "minWidth",
              "maxWidth",
              "minHeight",
              "maxHeight",
            ]);
            for (const p of properties) {
              if (p.type !== "Property") continue;
              const key =
                p.key.type === "Identifier"
                  ? p.key.name
                  : p.key.type === "Literal"
                    ? String(p.key.value)
                    : null;
              if (key && !allowed.has(key)) {
                context.report({
                  node: p,
                  message: `inline style '${key}' is forbidden in route files; primitives own visual decisions`,
                });
              }
            }
          }
        }
      },
    };
  },
};

function walkExpression(expr, context) {
  if (!expr) return;
  if (expr.type === "Literal" && typeof expr.value === "string") {
    checkClassNameString(expr, context, expr.value);
    return;
  }
  if (expr.type === "TemplateLiteral") {
    for (const quasi of expr.quasis) {
      checkClassNameString(quasi, context, quasi.value.cooked);
    }
    for (const e of expr.expressions) walkExpression(e, context);
    return;
  }
  if (expr.type === "CallExpression") {
    // cn(...) / clsx(...) / classnames(...) — recurse into args
    for (const arg of expr.arguments) walkExpression(arg, context);
    return;
  }
  if (expr.type === "ConditionalExpression") {
    walkExpression(expr.consequent, context);
    walkExpression(expr.alternate, context);
    return;
  }
  if (expr.type === "LogicalExpression") {
    walkExpression(expr.left, context);
    walkExpression(expr.right, context);
    return;
  }
  if (expr.type === "ArrayExpression") {
    for (const el of expr.elements) walkExpression(el, context);
    return;
  }
  if (expr.type === "ObjectExpression") {
    // cn({ 'class-name': cond }) — keys carry the class
    for (const p of expr.properties) {
      if (p.type !== "Property") continue;
      if (p.key.type === "Literal" && typeof p.key.value === "string") {
        checkClassNameString(p.key, context, p.key.value);
      }
    }
    return;
  }
}

export default {
  rules: {
    "no-route-visual-utilities": rule,
  },
};
