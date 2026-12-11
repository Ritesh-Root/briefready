import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [".next/**", "node_modules/**", "coverage/**", "playwright-report/**", "test-results/**", "astryx-themes.js", "themes/**/*.d.ts", "src/themes/**/*.d.ts"] },
  ...tseslint.configs.recommended,
  { files: ["*.config.js"], rules: { "@typescript-eslint/no-require-imports": "off" } },
);
