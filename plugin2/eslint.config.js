// ESLint flat config (ESLint 9+).

import tseslint from "typescript-eslint";
import noHexInJsx from "./eslint-rules/no-hex-in-jsx.js";
import explicitComponentReturn from "./eslint-rules/explicit-component-return.js";
import noInlineAvatar from "./eslint-rules/no-inline-avatar.js";
import noInlineEyebrow from "./eslint-rules/no-inline-eyebrow.js";
import noInlineButtonVariant from "./eslint-rules/no-inline-button-variant.js";

const frameworkRules = {
  "no-hex-in-jsx": noHexInJsx,
  "explicit-component-return": explicitComponentReturn,
  "no-inline-avatar": noInlineAvatar,
  "no-inline-eyebrow": noInlineEyebrow,
  "no-inline-button-variant": noInlineButtonVariant,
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
    plugins: { framework: { rules: frameworkRules } },
    languageOptions: {
      parserOptions: {
        projectService: false,
        ecmaVersion: 2022,
        sourceType: "module",
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    files: ["**/*.tsx"],
    ignores: ["**/*.test.tsx", "**/__tests__/**"],
    rules: { "framework/no-hex-in-jsx": "error" },
  },
  {
    files: ["**/*.tsx"],
    ignores: ["**/*.test.tsx", "**/__tests__/**"],
    rules: { "framework/explicit-component-return": "error" },
  },

  {
    files: ["**/*.tsx"],
    ignores: [
      "**/*.test.tsx",
      "**/*.stories.tsx",
      "**/__tests__/**",
      "packages/ui/src/primitives/Avatar.tsx",
    ],
    rules: { "framework/no-inline-avatar": "error" },
  },

  {
    files: ["**/*.tsx"],
    ignores: [
      "**/*.test.tsx",
      "**/*.stories.tsx",
      "**/__tests__/**",
      "packages/ui/src/primitives/Eyebrow.tsx",
      "packages/ui/src/primitives/KeyValueField.tsx",
    ],
    rules: { "framework/no-inline-eyebrow": "error" },
  },

  {
    files: ["**/*.tsx"],
    ignores: [
      "**/*.test.tsx",
      "**/*.stories.tsx",
      "**/__tests__/**",
      "packages/ui/src/primitives/Button.tsx",
    ],
    rules: { "framework/no-inline-button-variant": "error" },
  },
);
