import js from "@eslint/js";
import tseslint from "typescript-eslint";
import nextWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

/**
 * One flat config for the whole monorepo. Prettier comes last so formatting
 * rules never fight the formatter. Next.js rules apply globally but are
 * harmless on server-only files.
 */
export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "**/next-env.d.ts",
      "package-lock.json",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextWebVitals,
  ...nextTypescript,
  prettier,
  {
    rules: {
      // App Router only — this rule assumes a legacy pages/ directory.
      "@next/next/no-html-link-for-pages": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
);
