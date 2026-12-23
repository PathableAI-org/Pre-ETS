/**
 * The Effect diagnostics that oxlint enforces in the Effect workspaces, run through `effect-tsgo oxlint --type-aware`.
 * The `@effect/language-service` entry in their tsconfig.json stays for editors and must list the same settings.
 *
 * The preset's "error" and "warn" rules that the diagnostic's own default also reports as an error or a warning stay as
 * they are. Each rule raised to "error" below is an opt-in rule, raised after confirming it reports a deliberate
 * violation. `effectSucceedWithUndefined` is what reports `Effect.succeed(undefined)` on Effect v4.
 *
 * The preset also warns for diagnostics whose own default is only a suggestion, which does not fail a check, so those
 * are off here. Among them, `effectFnOpportunity` and `schemaSyncInEffect` report nothing in this Effect version (lint
 * selectors in lint/selectors.ts cover both cases). `unsafeEffectTypeAssertion` also reports nothing and is off by
 * default. `cryptoRandomUUIDInEffect` is off by default because bearer references and telemetry IDs come from `crypto`
 * inside `Effect.sync`; it was turned off when the rule advised Effect's seeded `Random`, and `@effect/tsgo` now advises
 * `SecureRandom` from `effect/crypto`, which has not been evaluated. Re-probe the inert rules when `@effect/tsgo` is
 * upgraded.
 *
 * `unstableApiUsage` warns by default and is off because the repository uses unstable Effect APIs, such as
 * `@effect/vitest` and `effect/persistence`, by design. `genericEffectServices` reports only on Effect v3, so nothing
 * reports generic services in these v4 projects.
 */
import { recommended } from "@effect/tsgo/oxlint-presets"
import { defineConfig } from "oxlint"

// The package does not export its schema, so it is imported by path.
import schema from "../node_modules/@effect/tsgo/schema.json" with { type: "json" }

/** Opt-in diagnostics this repository enforces. */
const enforced = [
  "catch-all-to-map-error",
  "effect-fn-iife",
  "effect-map-void",
  "effect-succeed-with-undefined",
  "effect-succeed-with-void",
  "global-date-in-effect",
  "global-random-in-effect",
  "global-timers-in-effect",
  "instance-of-schema",
  "return-effect-in-gen",
  "run-effect-inside-effect",
  "try-catch-in-effect-gen",
  "unnecessary-effect-gen",
  "unnecessary-pipe"
]

const kebabCase = (name: string) => name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** Diagnostics the preset warns for although their own default, read from the shipped schema, is a suggestion. */
const suggestionsOnly = Object.entries(
  schema.definitions.effectLanguageServicePluginDiagnosticSeverityDefinition.properties
)
  .filter(([, diagnostic]) => diagnostic.default === "suggestion")
  .map(([name]) => kebabCase(name))

const severities = (rules: readonly string[], severity: "error" | "off") =>
  Object.fromEntries(rules.map((rule) => [`effecttsgo/${rule}`, severity] as const))

/** The diagnostics check TypeScript projects, so the JavaScript files that no tsconfig.json includes are left out. */
const javaScriptOff = {
  files: ["**/*.{js,mjs,cjs}"],
  rules: severities(
    [...Object.keys(recommended.rules ?? {}).map((rule) => rule.replace("effecttsgo/", "")), ...enforced],
    "off"
  )
}

export default defineConfig({
  extends: [recommended],
  overrides: [javaScriptOff],
  rules: {
    ...severities(suggestionsOnly, "off"),
    ...severities(enforced, "error"),
    "effecttsgo/unstable-api-usage": "off"
  }
})

/** A lint-staged configuration whose oxlint command loads the Effect rules, which plain `oxlint` cannot. */
export const effectLintStaged = (config: Readonly<Record<string, string | readonly string[]>>) =>
  Object.fromEntries(
    Object.entries(config).map(([glob, commands]) => [
      glob,
      typeof commands === "string"
        ? commands
        : commands.map((command) => command === "oxlint --fix" ? "effect-tsgo oxlint --type-aware --fix" : command)
    ])
  )
