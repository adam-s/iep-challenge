/**
 * ESLint rule: exported React components must declare their
 * return type explicitly.
 *
 * Per D-0034 every exported function whose name starts with an
 * uppercase letter is treated as a React component and must
 * annotate `: ReactNode` (or `ReactElement` / `JSX.Element` —
 * any concrete React return type). The annotation:
 *   1. is faster to read than walking the body
 *   2. catches accidental Promise returns / async components
 *   3. surfaces the convention at the call site
 *
 * Only fires in `.tsx` files (configured via the `files` glob in
 * eslint.config.js). Pure utility functions in `.ts` files aren't
 * affected.
 *
 * Allowed return type names: ReactNode, ReactElement, JSX.Element,
 * Element. Anything else with a return type annotation passes
 * silently — author may have a specific reason. Missing annotation
 * is the violation.
 */
const ACCEPTED_RETURN_TYPES = new Set([
  "ReactNode",
  "ReactElement",
  "Element",
]);

function isUppercaseName(name) {
  return typeof name === "string" && name.length > 0 && /^[A-Z]/.test(name);
}

function describeReturnType(node) {
  const rt = node.returnType?.typeAnnotation;
  if (rt === undefined || rt === null) return null;
  if (rt.type === "TSTypeReference") {
    if (rt.typeName?.type === "Identifier") {
      return rt.typeName.name;
    }
    if (rt.typeName?.type === "TSQualifiedName") {
      // JSX.Element
      return `${rt.typeName.left.name}.${rt.typeName.right.name}`;
    }
  }
  return "<other>";
}

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Exported function components (uppercase name in .tsx) must declare a return type — typically `: ReactNode`.",
    },
    schema: [],
    messages: {
      missing:
        'Exported component "{{name}}" must declare a return type. Add `: ReactNode` (or `ReactElement` / `JSX.Element`).',
    },
  },
  create(context) {
    function check(node, name) {
      if (!isUppercaseName(name)) return;
      const rt = describeReturnType(node);
      if (rt === null) {
        context.report({
          node,
          messageId: "missing",
          data: { name },
        });
        return;
      }
      // Only error on MISSING annotation. If the author wrote any
      // return type, trust them. (We'd warn on weird types but that's
      // too noisy — leave to typecheck.)
      if (rt === "<other>") return;
      if (rt.includes(".")) return; // JSX.Element etc.
      if (!ACCEPTED_RETURN_TYPES.has(rt)) {
        // Still typed, just not from our canonical list. No-op.
      }
    }

    return {
      // export function Foo(...) { ... }
      "ExportNamedDeclaration > FunctionDeclaration"(node) {
        if (node.id?.name !== undefined) check(node, node.id.name);
      },
      // export default function Foo(...) { ... }
      "ExportDefaultDeclaration > FunctionDeclaration"(node) {
        if (node.id?.name !== undefined) check(node, node.id.name);
      },
    };
  },
};
