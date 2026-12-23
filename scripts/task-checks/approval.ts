/**
 * The changed paths that configure a check, so `check:task` can say a person must approve them
 * (AGENTS.md#no-check-suppressions).
 */
import { basename } from "node:path/posix"

const configurationNames = new Set([
  ".gherkin-lintrc",
  "dprint.json",
  "lint-staged.config.js",
  "oxlint.config.ts",
  "package.json"
])
const configurationPatterns = [/^tsconfig.*\.json$/, /^\.fallowrc.*\.json$/]

const configuresCheck = (path: string): boolean => {
  const name = basename(path)
  return configurationNames.has(name)
    || configurationPatterns.some((pattern) => pattern.test(name))
    || path.startsWith(".husky/")
    || path.startsWith("lint/")
    || path.startsWith(".github/workflows/")
    || path === ".claude/settings.json"
    || path === "scripts/check-suppressions.ts"
}

/** The changed paths that configure a check, in the order given. */
export const pathsNeedingApproval = (changed: readonly string[]): readonly string[] => changed.filter(configuresCheck)
