// The inferred TypeScript project that lints this file loads no ambient types.
/// <reference types="node" />

/**
 * The lint configuration of every workspace. `packages/frontend-services` and `packages/frontend` have nested
 * configurations that extend it with their own rules.
 */
import { defineConfig } from "oxlint"
import { fileURLToPath } from "node:url"

import { effectFnRestriction, restrictedSyntax } from "./lint/selectors.ts"

// Absolute, so a nested configuration that extends this one loads the same plugin files.
const effectConventions = fileURLToPath(new URL("./lint/effect-conventions.js", import.meta.url))
const restrictedSyntaxPlugin = fileURLToPath(new URL("./lint/restricted-syntax.js", import.meta.url))

/**
 * The Fallow and Effect suppression directives (AGENTS.md#no-check-suppressions). Declared before any glob: the
 * suppression check reads a glob's slash-star as a comment opener and would report these names.
 */
const suppressionDirectives = ["fallow-ignore", "@effect-diagnostics"]

const natural = ["error", { order: "asc", type: "natural" }] as const

/** Every `recommended-natural` rule except `sort-imports`. */
const perfectionistRules = Object.fromEntries(
  [
    "sort-array-includes",
    "sort-classes",
    "sort-decorators",
    "sort-enums",
    "sort-export-attributes",
    "sort-exports",
    "sort-heritage-clauses",
    "sort-import-attributes",
    "sort-interfaces",
    "sort-intersection-types",
    "sort-jsx-props",
    "sort-maps",
    "sort-modules",
    "sort-named-exports",
    "sort-named-imports",
    "sort-object-types",
    "sort-objects",
    "sort-sets",
    "sort-switch-case",
    "sort-union-types",
    "sort-variable-declarations"
  ].map((name) => [`perfectionist/${name}`, [...natural]])
)

export default defineConfig({
  // Only the rules listed here run.
  categories: { correctness: "off" },
  env: { builtin: true, node: true },
  ignorePatterns: [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/coverage/**",
    "**/.next/**",
    "**/.vitest/**",
    "**/reports/**"
  ],
  jsPlugins: ["eslint-plugin-perfectionist", effectConventions, restrictedSyntaxPlugin],
  options: {
    denyWarnings: true,
    reportUnusedDisableDirectives: "error",
    respectEslintDisableDirectives: false,
    typeAware: true
  },
  overrides: [
    {
      // TypeScript's compiler covers the JavaScript-only rules below, so they are split by file type.
      files: ["**/*.{js,mjs,cjs}"],
      rules: {
        "constructor-super": "error",
        "getter-return": ["error", { allowImplicit: false }],
        "no-class-assign": "error",
        "no-const-assign": "error",
        "no-dupe-class-members": "error",
        "no-dupe-keys": "error",
        "no-func-assign": "error",
        "no-import-assign": "error",
        "no-new-native-nonconstructor": "error",
        "no-obj-calls": "error",
        "no-redeclare": ["error", { builtinGlobals: true }],
        "no-setter-return": "error",
        "no-this-before-super": "error",
        "no-undef": ["error", { typeof: false }],
        "no-unreachable": "error",
        "no-unsafe-negation": ["error", { enforceForOrderingRelations: false }],
        "no-unused-vars": ["error", {
          args: "after-used",
          caughtErrors: "all",
          ignoreRestSiblings: false,
          vars: "all"
        }],
        "no-with": "error"
      }
    },
    {
      files: ["**/*.{ts,tsx}"],
      rules: {
        "no-array-constructor": "error",
        "no-empty-function": ["error", { allow: [] }],
        "no-unused-expressions": [
          "error",
          { allowShortCircuit: false, allowTaggedTemplates: false, allowTernary: false }
        ],
        "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
        "no-useless-constructor": "error",
        "no-var": "error",
        "pathable-syntax/no-restricted-syntax": ["error", ...restrictedSyntax, effectFnRestriction],
        "prefer-const": ["error", { destructuring: "any", ignoreReadBeforeAssign: false }],
        "prefer-rest-params": "error",
        "prefer-spread": "error",
        "typescript/adjacent-overload-signatures": "error",
        "typescript/array-type": "error",
        "typescript/await-thenable": "error",
        "typescript/ban-tslint-comment": "error",
        "typescript/class-literal-property-style": "error",
        "typescript/consistent-generic-constructors": "error",
        "typescript/consistent-indexed-object-style": "error",
        "typescript/consistent-type-assertions": "error",
        "typescript/consistent-type-definitions": "error",
        "typescript/consistent-type-imports": [
          "error",
          { fixStyle: "inline-type-imports", prefer: "type-imports" }
        ],
        "typescript/dot-notation": [
          "error",
          {
            allowIndexSignaturePropertyAccess: false,
            allowKeywords: true,
            allowPattern: "",
            allowPrivateClassPropertyAccess: false,
            allowProtectedClassPropertyAccess: false
          }
        ],
        "typescript/no-array-delete": "error",
        "typescript/no-base-to-string": "error",
        "typescript/no-confusing-non-null-assertion": "error",
        "typescript/no-confusing-void-expression": "error",
        "typescript/no-deprecated": "error",
        "typescript/no-duplicate-enum-values": "error",
        "typescript/no-duplicate-type-constituents": "error",
        "typescript/no-dynamic-delete": "error",
        "typescript/no-empty-object-type": "error",
        "typescript/no-explicit-any": "error",
        "typescript/no-extra-non-null-assertion": "error",
        "typescript/no-extraneous-class": "error",
        "typescript/no-floating-promises": "error",
        "typescript/no-for-in-array": "error",
        "typescript/no-generated-empty-object-type": "error",
        "typescript/no-implied-eval": "error",
        "typescript/no-import-type-side-effects": "error",
        "typescript/no-inferrable-types": "error",
        "typescript/no-invalid-void-type": "error",
        "typescript/no-meaningless-void-operator": "error",
        "typescript/no-misused-new": "error",
        "typescript/no-misused-promises": "error",
        "typescript/no-misused-spread": "error",
        "typescript/no-mixed-enums": "error",
        "typescript/no-namespace": "error",
        "typescript/no-non-null-asserted-nullish-coalescing": "error",
        "typescript/no-non-null-asserted-optional-chain": "error",
        "typescript/no-non-null-assertion": "error",
        "typescript/no-redundant-type-constituents": "error",
        "typescript/no-require-imports": "error",
        "typescript/no-this-alias": "error",
        "typescript/no-unnecessary-boolean-literal-compare": "error",
        "typescript/no-unnecessary-condition": "error",
        "typescript/no-unnecessary-template-expression": "error",
        "typescript/no-unnecessary-type-arguments": "error",
        "typescript/no-unnecessary-type-assertion": "error",
        "typescript/no-unnecessary-type-constraint": "error",
        "typescript/no-unnecessary-type-conversion": "error",
        "typescript/no-unnecessary-type-parameters": "error",
        "typescript/no-unsafe-argument": "error",
        "typescript/no-unsafe-assignment": "error",
        "typescript/no-unsafe-call": "error",
        "typescript/no-unsafe-class-instance-assignment": "error",
        "typescript/no-unsafe-declaration-merging": "error",
        "typescript/no-unsafe-enum-assignment": "error",
        "typescript/no-unsafe-enum-comparison": "error",
        "typescript/no-unsafe-function-type": "error",
        "typescript/no-unsafe-member-access": "error",
        "typescript/no-unsafe-return": "error",
        "typescript/no-unsafe-unary-minus": "error",
        "typescript/no-useless-default-assignment": "error",
        "typescript/no-wrapper-object-types": "error",
        "typescript/non-nullable-type-assertion-style": "error",
        "typescript/only-throw-error": "error",
        "typescript/prefer-as-const": "error",
        "typescript/prefer-find": "error",
        "typescript/prefer-for-of": "error",
        "typescript/prefer-function-type": "error",
        "typescript/prefer-includes": "error",
        "typescript/prefer-literal-enum-member": "error",
        "typescript/prefer-namespace-keyword": "error",
        "typescript/prefer-nullish-coalescing": "error",
        "typescript/prefer-optional-chain": "error",
        "typescript/prefer-promise-reject-errors": "error",
        "typescript/prefer-reduce-type-parameter": "error",
        "typescript/prefer-regexp-exec": "error",
        "typescript/prefer-return-this-type": "error",
        "typescript/prefer-string-starts-ends-with": "error",
        "typescript/related-getter-setter-pairs": "error",
        "typescript/require-await": "error",
        "typescript/restrict-plus-operands": [
          "error",
          {
            allowAny: false,
            allowBoolean: false,
            allowNullish: false,
            allowNumberAndString: false,
            allowRegExp: false
          }
        ],
        "typescript/restrict-template-expressions": [
          "error",
          {
            allowAny: false,
            allowBoolean: false,
            allowNever: false,
            allowNullish: false,
            allowNumber: false,
            allowRegExp: false
          }
        ],
        "typescript/return-await": ["error", "error-handling-correctness-only"],
        "typescript/triple-slash-reference": "error",
        "typescript/unbound-method": "error",
        "typescript/unified-signatures": "error",
        "typescript/use-unknown-in-catch-callback-variable": "error"
      }
    },
    {
      // Rule options are replaced, not merged, so tests restate the list without the production-only entry.
      files: ["**/tests/**/*.{ts,tsx}", "**/e2e/**/*.{ts,tsx}"],
      rules: {
        "pathable-syntax/no-restricted-syntax": ["error", ...restrictedSyntax]
      }
    },
    {
      files: ["**/*.ts"],
      rules: { "pathable-effect/identifier-matches-class": "error" }
    },
    {
      files: [
        "cucumber.mjs",
        "**/oxlint.config.ts",
        "**/lint-staged.config.js",
        "lint/**",
        "**/scripts/**",
        "**/tests/**"
      ],
      rules: { "no-console": "off" }
    }
  ],
  plugins: ["typescript"],
  rules: {
    "for-direction": "error",
    "no-async-promise-executor": "error",
    "no-case-declarations": "error",
    "no-compare-neg-zero": "error",
    "no-cond-assign": ["error", "except-parens"],
    "no-console": "error",
    "no-constant-binary-expression": ["error", { checkRelationalComparisons: false }],
    "no-constant-condition": ["error", { checkLoops: "allExceptWhileTrue" }],
    "no-control-regex": "error",
    "no-debugger": "error",
    "no-delete-var": "error",
    "no-dupe-else-if": "error",
    "no-duplicate-case": "error",
    "no-empty": ["error", { allowEmptyCatch: false }],
    "no-empty-character-class": "error",
    "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: false }],
    "no-empty-static-block": "error",
    "no-ex-assign": "error",
    "no-extra-boolean-cast": "error",
    "no-fallthrough": ["error", { allowEmptyCase: false, reportUnusedFallthroughComment: false }],
    "no-global-assign": ["error", { exceptions: [] }],
    "no-invalid-regexp": "error",
    "no-irregular-whitespace": [
      "error",
      { skipComments: false, skipJSXText: false, skipRegExps: false, skipStrings: true, skipTemplates: false }
    ],
    "no-loss-of-precision": "error",
    "no-misleading-character-class": ["error", { allowEscape: false }],
    "no-nonoctal-decimal-escape": "error",
    "no-prototype-builtins": "error",
    "no-regex-spaces": "error",
    "no-self-assign": ["error", { props: true }],
    "no-shadow-restricted-names": ["error", { reportGlobalThis: true }],
    "no-sparse-arrays": "error",
    "no-unassigned-vars": "error",
    "no-unexpected-multiline": "error",
    "no-unsafe-finally": "error",
    "no-unsafe-optional-chaining": ["error", { disallowArithmeticOperators: false }],
    "no-unused-labels": "error",
    "no-unused-private-class-members": "error",
    "no-useless-assignment": "error",
    "no-useless-backreference": "error",
    "no-useless-catch": "error",
    "no-useless-escape": ["error", { allowRegexCharacters: [] }],
    "no-warning-comments": ["error", { location: "anywhere", terms: suppressionDirectives }],
    "preserve-caught-error": ["error", { requireCatchParameter: false }],
    "require-yield": "error",
    // Refuses TypeScript suppression comments in every source file.
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    "use-isnan": ["error", { enforceForIndexOf: false, enforceForSwitchCase: true }],
    "valid-typeof": ["error", { requireStringLiterals: false }],
    ...perfectionistRules
  }
})
