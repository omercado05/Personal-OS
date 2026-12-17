import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import pluginVue from "eslint-plugin-vue";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "coverage/**", "node_modules/**", "android/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  pluginVue.configs["flat/recommended"],
  {
    files: ["**/*.js", "**/*.mjs", "**/*.ts", "**/*.vue"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.browser },
    },
  },
  {
    // Los .vue se analizan con el parser de Vue y, dentro de <script lang="ts">, con el de TS.
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser, extraFileExtensions: [".vue"] },
    },
    rules: {
      // Los componentes de Ionic son web components: `slot="end"` es el slot nativo del
      // Shadow DOM, no la sintaxis vieja de slots de Vue 2.
      "vue/no-deprecated-slot-attribute": ["error", { ignore: ["/^ion-/", "/^Ion/"] }],
    },
  },
  {
    // Archivos de configuración que corren en Node (Vite, Vitest).
    files: ["*.config.ts", "*.config.mjs"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["**/*.ts", "**/*.vue"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  prettier,
);
