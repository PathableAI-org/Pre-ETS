import { defineConfig } from "oxlint"

import effectDiagnostics from "../../lint/effect-diagnostics.ts"
import rootConfig from "../../oxlint.config.ts"

export default defineConfig({
  // `extends` does not carry `env` or `ignorePatterns`, so restate the root's.
  env: rootConfig.env,
  extends: [rootConfig, effectDiagnostics],
  ignorePatterns: rootConfig.ignorePatterns
})
