import { fileURLToPath } from "node:url"

// Workspace configs spread this one and run its commands in their own directory.
const checkSuppressions = fileURLToPath(new URL("./scripts/check-suppressions.ts", import.meta.url))

const gherkinSteps = [
  "gherkin-lint --config .gherkin-lintrc",
  "prettier --no-config --no-editorconfig --plugin prettier-plugin-gherkin --tab-width 2 --end-of-line lf --print-width 120 --write"
]

export default {
  "!(pnpm-lock).{json,jsonc,md,yaml,yml}": "dprint fmt",
  "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}": [
    `node "${checkSuppressions}"`,
    "oxlint --fix",
    "dprint fmt"
  ],
  "docs/spec/**/*.md": "cspell --no-progress --no-must-find-files",
  "tests/acceptance/**/*.feature": gherkinSteps,
  "tests/bdd/requirements/**/*.feature": gherkinSteps
}
