import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import visualContract from "./eslint-rules/no-route-visual-utilities.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  // Visual-contract enforcement: only route files under src/app/** are
  // subject to the rule. Primitives, ui/, viz/, tests, and print routes are
  // exempt because they ARE the source of visual decisions or have their own
  // document grammar.
  {
    files: ["src/app/**/*.{ts,tsx}"],
    ignores: [
      "src/app/**/*.test.{ts,tsx}",
      "src/app/**/print/**",
      "src/app/**/*.stories.tsx",
    ],
    plugins: { "visual-contract": visualContract },
    rules: {
      "visual-contract/no-route-visual-utilities": "error",
    },
  },
]);

export default eslintConfig;
