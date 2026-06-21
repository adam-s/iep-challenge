// ESLint flat config (ESLint 9+).
//
// Baseline: TypeScript with the recommended-type-checked preset,
// plus three custom rules in `eslint-rules/` that encode the
// framework's architectural boundaries (D-0034, D-0036, D-0040 →
// the Tranche F lint rules — F.1 / F.2 / F.3):
//
//   F.1 — no-cross-plugin-imports
//   F.2 — no-hex-in-jsx
//   F.3 — explicit-component-return
//
// All three are scoped to the relevant file globs so editor-time
// noise stays low. The `__tests__/boundary.test.ts` walker is
// still the source of truth for F.1's "violation across the
// whole workspace" check at CI; the lint rule is the fast-fail
// guard at edit time.

import tseslint from "typescript-eslint";
import noCrossPluginImports from "./eslint-rules/no-cross-plugin-imports.js";
import noHexInJsx from "./eslint-rules/no-hex-in-jsx.js";
import explicitComponentReturn from "./eslint-rules/explicit-component-return.js";

// The plugin slot is `framework/<rule-name>` at the use site;
// inside this object the keys are bare rule names.
const frameworkRules = {
  "no-cross-plugin-imports": noCrossPluginImports,
  "no-hex-in-jsx": noHexInJsx,
  "explicit-component-return": explicitComponentReturn,
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/.docusaurus/**",
      "**/build/**",
      "**/coverage/**",
      "**/*.config.js",
      "**/*.config.mjs",
      "**/*.config.cjs",
      "**/next-env.d.ts",
      "pnpm-lock.yaml",
    ],
  },
  ...tseslint.configs.recommended,
  {
    // Single source of the `framework` plugin registration —
    // flat-config doesn't allow defining the same plugin slot in
    // multiple config blocks.
    plugins: { framework: { rules: frameworkRules } },
    languageOptions: {
      parserOptions: {
        projectService: false,
        ecmaVersion: 2022,
        sourceType: "module",
      },
    },
    rules: {
      // Be strict on unused variables; allow underscore-prefixed escape hatch
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // Surfaces are typed; explicit any is a code smell
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  // F.1 — no-cross-plugin-imports. Only applies inside plugin
  // source. Test files are exempt (cross-plugin composition is
  // their whole job).
  {
    files: ["plugins/*/src/**/*.{ts,tsx}"],
    ignores: ["plugins/*/src/**/*.test.{ts,tsx}"],
    rules: { "framework/no-cross-plugin-imports": "error" },
  },
  // F.2 — no-hex-in-jsx. Applies anywhere JSX renders (.tsx in
  // packages/ui, plugins/*, apps/host). The token file
  // (`tokens.css`) is the only legitimate place for hex literals;
  // it's CSS, not TSX, so the glob already skips it.
  {
    files: ["**/*.tsx"],
    ignores: ["**/*.test.tsx", "**/__tests__/**"],
    rules: { "framework/no-hex-in-jsx": "error" },
  },
  // F.3 — explicit-component-return. Applies to .tsx files
  // workspace-wide (test files exempt — they often define inline
  // dummies that don't need the discipline).
  {
    files: ["**/*.tsx"],
    ignores: ["**/*.test.tsx", "**/__tests__/**"],
    rules: { "framework/explicit-component-return": "error" },
  },
);
