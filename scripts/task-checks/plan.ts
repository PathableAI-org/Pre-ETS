/** Turns selected checks into runnable ones. */
import { existsSync } from "node:fs"
import { join } from "node:path"

import type { CheckSpec } from "./selection.ts"
import type { StagedCheck } from "./stages.ts"

import { checkLinks } from "./links.ts"
import { type Check, shellOutcomeAsync } from "./run.ts"

/** The changed paths that still exist in the working tree. */
export const existingPaths = (cwd: string, paths: readonly string[]): readonly string[] =>
  paths.filter((path) => existsSync(join(cwd, path)))

const linkOutcome = (
  cwd: string,
  changed: readonly string[],
  markdown: readonly string[]
): ReturnType<Check["run"]> => {
  const { historic, problems } = checkLinks({
    changedMarkdown: changed.filter((path) => path.endsWith(".md")),
    cwd,
    markdown
  })
  return {
    code: problems.length === 0 ? 0 : 1,
    historicLinks: historic,
    output: [...problems, ...historic.map((link) => `${link} (historic, not fixed)`)].map((line) => `${line}\n`).join(
      ""
    )
  }
}

/** Shell checks run their command in `cwd`; the check without a command is the in-process link check. */
export const buildChecks = (
  cwd: string,
  specs: readonly CheckSpec[],
  changed: readonly string[],
  markdown: readonly string[]
): readonly StagedCheck[] =>
  specs.map(({ command, keys, name, stage }) => ({
    check: {
      name,
      run: () => command === undefined ? linkOutcome(cwd, changed, markdown) : shellOutcomeAsync(cwd, command)
    },
    keys,
    stage
  }))
