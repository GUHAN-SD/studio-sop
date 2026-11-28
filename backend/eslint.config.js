// Lint = a safety net for async code: a forgotten `await` on a database call would silently skip a write.
import tseslint from "typescript-eslint";

export default tseslint.config(
  { files: ["src/**/*.ts", "scripts/**/*.ts", "tests/**/*.ts"], extends: [tseslint.configs.base],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/require-await": "off",
    } },
  // node:test's test() returns a promise the runner tracks itself
  { files: ["tests/**/*.ts"], rules: { "@typescript-eslint/no-floating-promises": "off" } },
);
