/**
 * Task checks: chooses the checks a change needs, runs them all and reports. `checkTask` does the work; the
 * `check:task` package script runs it (scripts/check-task.ts). The modules under `scripts/task-checks/` are its parts.
 */
import { mkdirSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import { pathsNeedingApproval } from "./task-checks/approval.ts"
import { changedPaths, markdownFiles, readPackages, readTree, treeChanges } from "./task-checks/changes.ts"
import { buildChecks, existingPaths } from "./task-checks/plan.ts"
import { formatReport, passed, runChecks } from "./task-checks/run.ts"
import { selectChecks, standingChecks } from "./task-checks/selection.ts"

export interface TaskCheckOptions {
  readonly base: string
  readonly cwd: string
  readonly extras: readonly string[]
  readonly out: string | undefined
}

export interface TaskCheckResult {
  readonly ok: boolean
  readonly report: string
}

const outputDirectory = (out: string | undefined): string => {
  if (out === undefined) return mkdtempSync(join(tmpdir(), "check-task-"))
  mkdirSync(out, { recursive: true })
  return resolve(out)
}

/** Runs the checks for the paths changed since the merge base of `base` and HEAD in `cwd`. */
export const checkTask = (
  { base, cwd, extras, out }: TaskCheckOptions,
  standing: readonly string[] = standingChecks
): TaskCheckResult => {
  const changed = changedPaths(cwd, base)
  const selection = selectChecks({
    changed,
    existing: existingPaths(cwd, changed),
    extras,
    packages: readPackages(cwd),
    standing
  })
  const before = readTree(cwd)
  const results = runChecks(buildChecks(cwd, selection.checks, changed, markdownFiles(cwd)), outputDirectory(out))
  const report = {
    approval: pathsNeedingApproval(changed),
    changed: treeChanges(before, readTree(cwd)),
    notRun: selection.notRun,
    results,
    tree: before.status
  }
  return { ok: passed(report), report: formatReport(report) }
}

export { pathsNeedingApproval } from "./task-checks/approval.ts"
export { changedPaths, markdownFiles, readTree, treeChanges } from "./task-checks/changes.ts"
export { checkLinks } from "./task-checks/links.ts"
export { formatReport, passed, runChecks, shellOutcome } from "./task-checks/run.ts"
export { linkCheckName, type PackageInfo, selectChecks } from "./task-checks/selection.ts"
