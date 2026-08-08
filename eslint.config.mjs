// Not: eslint-config-next'in bu paket sürümü, ESLint 9 flat config köprüsüyle
// (FlatCompat) bir uyumluluk sorunu çıkarıyor (circular plugin reference).
// Bu yüzden burada hafif, doğrudan çalışan bir temel yapı kullanılıyor.
// Asıl kod kalitesi kontrolü "npm run build" sırasındaki TypeScript
// tip denetiminden geçer; bu dosya yalnızca temel JS/TS/React Hooks
// kurallarını uygular.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: [".next/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    files: ["*.config.js", "*.config.mjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
];
