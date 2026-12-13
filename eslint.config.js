import eslint from "@eslint/js"
import perfectionist from "eslint-plugin-perfectionist"
import { defineConfig, globalIgnores } from "eslint/config"
import globals from "globals"
import tseslint from "typescript-eslint"

import { effectConventions, effectFnRestriction, effectRestrictedSyntax } from "./eslint.effect.js"

/** JavaScript globals that a local binding must not shadow. Effect exports modules with several of these names. */
const shadowedGlobals =
  "/^(Array|BigInt|Boolean|Date|Error|Function|JSON|Map|Math|Number|Object|Promise|RegExp|Request|Response|Set|String|Symbol|URL)$/"

/**
 * Error messages are human-readable text. Branch on a tag, a reason, or another structured field instead.
 * Message text changes without notice and a library may reword or wrap it, so classification matches structure:
 * a `_tag`, a `reason._tag`, or a schema issue's `_tag`. If the needed structure is missing, change the error or its
 * boundary so it carries it.
 */
const messageText = "[property.name='message']"

const restrictedSyntax = [
  {
    message: "Do not branch on error message text; match a `_tag`, a `reason`, or another structured field.",
    selector: [
      `CallExpression[callee.property.name=/^(includes|startsWith|endsWith|match|matchAll|indexOf|search)$/] > MemberExpression.callee > MemberExpression.object${messageText}`,
      `CallExpression[callee.property.name=/^(test|exec)$/] > MemberExpression.arguments${messageText}`,
      `BinaryExpression[operator=/^[!=]==?$/] > MemberExpression${messageText}`,
      `SwitchStatement > MemberExpression.discriminant${messageText}`
    ].join(", ")
  },
  {
    message:
      "Do not shadow a JavaScript global. Alias the import (`import { String as Str } from \"effect\"`) or rename the binding.",
    selector: [
      "ImportSpecifier",
      "ImportDefaultSpecifier",
      "ImportNamespaceSpecifier"
    ].map((node) => `${node} > Identifier.local[name=${shadowedGlobals}]`).concat(
      [
        "VariableDeclarator > Identifier.id",
        "FunctionDeclaration > Identifier.id",
        "ClassDeclaration > Identifier.id"
      ].map((node) => `${node}[name=${shadowedGlobals}]`)
    ).join(", ")
  },
  {
    message:
      "Type the optional property `?: T | undefined` and pass the value directly instead of spreading `x === undefined ? {} : { x }`.",
    selector:
      "SpreadElement > ConditionalExpression[test.type='BinaryExpression'][test.operator=/^[!=]==$/][test.right.type='Identifier'][test.right.name='undefined']"
  },
  ...effectRestrictedSyntax
]

export default defineConfig([
  // Refuses ESLint inline configuration comments; every lint script runs with --max-warnings=0.
  { linterOptions: { noInlineConfig: true } },
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/coverage/**",
    "**/.next/**",
    "**/.vitest/**",
    "**/reports/**"
  ]),
  {
    extends: [eslint.configs.recommended, perfectionist.configs["recommended-natural"]],
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-console": "error",
      // Refuses the Fallow and Effect suppression directives (AGENTS.md#no-check-suppressions).
      "no-warning-comments": ["error", { location: "anywhere", terms: ["fallow-ignore", "@effect-diagnostics"] }]
    }
  },
  {
    files: [
      "cucumber.mjs",
      "eslint.config.js",
      "lint-staged.config.js",
      "packages/*/eslint.config.js",
      "packages/*/lint-staged.config.js",
      "scripts/**",
      "tests/**",
      "packages/*/tests/**"
    ],
    rules: {
      "no-console": "off"
    }
  },
  {
    extends: [
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked
    ],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: { projectService: true }
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "inline-type-imports", prefer: "type-imports" }
      ],
      "@typescript-eslint/no-import-type-side-effects": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
      ],
      "no-restricted-syntax": ["error", ...restrictedSyntax, effectFnRestriction]
    }
  },
  {
    // Flat config replaces rule options per block, so tests restate the list without the production-only entry.
    files: ["tests/**/*.{ts,tsx}", "**/tests/**/*.{ts,tsx}", "e2e/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", ...restrictedSyntax]
    }
  },
  ...effectConventions,
  {
    // Refuses TypeScript suppression comments in every source file. Last, so no preset's options replace it.
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      "@typescript-eslint/ban-ts-comment": ["error", {
        "ts-expect-error": true,
        "ts-ignore": true,
        "ts-nocheck": true
      }]
    }
  }
])
