/** Turns selected checks into runnable ones. */
import { existsSync } from "node:fs"
import { join } from "node:path"

import type { CheckSpec } from "./selection.ts"
import type { StagedCheck } from "./stages.ts"

import { checkGuideLinks } from "./guide-links.ts"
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

const guideLinkOutcome = (cwd: string, files: readonly string[]): ReturnType<Check["run"]> => {
  const hits = checkGuideLinks(cwd, files)
  return { code: hits.length === 0 ? 0 : 1, output: hits.map((line) => `${line}\n`).join("") }
}

/** Runs each check as its `run.kind` says: a shell command in `cwd`, or an in-process check. */
export const buildChecks = (
  cwd: string,
  specs: readonly CheckSpec[],
  changed: readonly string[],
  files: readonly string[]
): readonly StagedCheck[] =>
  specs.map(({ keys, name, run, stage }) => ({
    check: {
      name,
      run: () => {
        switch (run.kind) {
          case "guide-links":
            return guideLinkOutcome(cwd, files)
          case "links":
            return linkOutcome(cwd, changed, files.filter((path) => path.endsWith(".md")))
          case "shell":
            return shellOutcomeAsync(cwd, run.command)
        }
      }
    },
    keys,
    stage
  }))
