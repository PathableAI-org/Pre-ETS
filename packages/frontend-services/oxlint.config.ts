import { defineConfig } from "oxlint"

import effectDiagnostics from "../../lint/effect-diagnostics.ts"
import rootConfig from "../../oxlint.config.ts"

const configMessage =
  "Only src/config and src/runtime.ts read configuration. Take the decoded settings as a layer factory argument."

/**
 * Decode once, pass values: startup parses StartupConfig and hands plain settings to layer factories.
 * A layer that reads `Config` decodes the environment again, puts `ConfigError` in its error channel and needs a
 * `ConfigProvider` layer in every test, so settings are decoded once and passed as plain values.
 */
const configReads = {
  paths: [{ importNames: ["Config", "ConfigProvider"], message: configMessage, name: "effect" }],
  patterns: [{ message: configMessage, regex: "^effect/(Config|ConfigProvider)$" }]
}

/** Only the Next host adapters (src/next.ts and src/next/) import the Next.js runtime modules. */
const nextHost = {
  paths: ["next/server", "next/navigation"].map((name) => ({
    message: "Next.js imports belong in src/next.ts or src/next/. Keep services framework-free.",
    name
  }))
}

/** The startup pipeline may name a `ConfigProvider` type, such as for its environment record, but reads nothing. */
const startupConfigReads = {
  paths: configReads.paths.map((path) => ({ ...path, allowTypeImports: true })),
  patterns: configReads.patterns
}

const configAndRuntime = ["src/config.ts", "src/config/**", "src/runtime.ts"]
const nextAdapters = ["src/next.ts", "src/next/**"]
const startupPipeline = ["src/startup.ts", "src/startup/**"]

export default defineConfig({
  extends: [rootConfig, effectDiagnostics],
  overrides: [
    {
      excludeFiles: [...configAndRuntime, ...nextAdapters, ...startupPipeline],
      files: ["src/**/*.ts"],
      rules: {
        "no-restricted-imports": ["error", {
          paths: [...configReads.paths, ...nextHost.paths],
          patterns: configReads.patterns
        }]
      }
    },
    {
      files: startupPipeline,
      rules: {
        "no-restricted-imports": ["error", {
          paths: [...startupConfigReads.paths, ...nextHost.paths],
          patterns: startupConfigReads.patterns
        }]
      }
    },
    { files: configAndRuntime, rules: { "no-restricted-imports": ["error", nextHost] } },
    { files: nextAdapters, rules: { "no-restricted-imports": ["error", configReads] } },
    {
      files: ["src/authentication/provider.ts"],
      rules: {
        // Maintainer-approved local HTTP opt-in; the adapter still enforces loopback-only URLs.
        "typescript/no-deprecated": ["error", {
          allow: [{ from: "package", name: "allowInsecureRequests", package: "openid-client" }]
        }]
      }
    }
  ]
})
