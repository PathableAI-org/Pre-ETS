/**
 * Task checks: chooses the checks a change needs, runs them in three fixed stages and reports. `checkTask` does the
 * work; the `check:task` package script runs it (scripts/check-task.ts). The modules under `scripts/task-checks/` are
 * its parts: `selection.ts` chooses, `stages.ts` names the stages and says which checks of a stage may run together,
 * `run.ts` runs the stages (every check of a stage runs; a failed stage stops the later ones, which are reported as
 * not run) and `full-pass.ts` records a passing full pass for the fix-round form.
 */
import { mkdirSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import { mergeBase, resolveSha } from "./git-access.ts"
import { pathsNeedingApproval } from "./task-checks/approval.ts"
import {
  changedPaths,
  markdownFiles,
  readPackages,
  readTree,
  repositoryFiles,
  treeChanges
} from "./task-checks/changes.ts"
import {
  commitTree,
  definitionFingerprint,
  type FullPassRecord,
  pathsBetween,
  readRecord,
  workingTree,
  writeRecord
} from "./task-checks/full-pass.ts"
import { buildChecks, existingPaths } from "./task-checks/plan.ts"
import { formatReport, passed, runStaged } from "./task-checks/run.ts"
import { selectChecks, type StandingCheck, standingChecks } from "./task-checks/selection.ts"

export interface TaskCheckOptions {
  readonly base: string
  readonly cwd: string
  readonly extras: readonly string[]
  readonly out: string | undefined
  /** A commit whose tree a recorded passing full pass checked; runs a fix round instead of a full pass. */
  readonly since?: string | undefined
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

interface Scope {
  readonly changed: readonly string[]
  readonly fork: string
  readonly pass: string
  readonly record: FullPassRecord | undefined
  readonly since: string | undefined
}

/** A full pass looks at everything since the merge base; a fix round at what changed since the recorded pass. */
const scopeOf = ({ base, cwd, since }: TaskCheckOptions): Scope => {
  const fork = mergeBase(cwd, base, "HEAD")
  if (since === undefined) return { changed: changedPaths(cwd, base), fork, pass: "full", record: undefined, since }
  const short = resolveSha(cwd, since).slice(0, 12)
  const tree = commitTree(cwd, since)
  const record = readRecord(cwd, tree, { fingerprint: definitionFingerprint(), mergeBase: fork })
  return {
    changed: pathsBetween(cwd, tree, workingTree(cwd)),
    fork,
    pass: `fix round since ${short}`,
    record,
    since: short
  }
}

/**
 * Runs the checks for the paths changed since the merge base of `base` and HEAD in `cwd`, in stages; with `since`, a
 * fix round for the paths changed since that recorded full pass. A passing full pass that changed nothing records itself.
 */
export const checkTask = async (
  options: TaskCheckOptions,
  standing: readonly StandingCheck[] = standingChecks
): Promise<TaskCheckResult> => {
  const { cwd, extras, out } = options
  const { changed, fork, pass, record, since } = scopeOf(options)
  const selection = selectChecks({
    changed,
    existing: existingPaths(cwd, changed),
    extras,
    packages: readPackages(cwd),
    standing
  })
  const before = readTree(cwd)
  const treeBefore = record === undefined ? workingTree(cwd) : undefined
  const staged = buildChecks(cwd, selection.checks, changed, repositoryFiles(cwd), markdownFiles(cwd))
  const run = await runStaged(staged, outputDirectory(out))
  const ran = selection.checks.map((spec) => spec.name)
  const report = {
    approval: pathsNeedingApproval(changed),
    changed: treeChanges(before, readTree(cwd)),
    notRun: [...selection.notRun, ...run.notRun],
    pass,
    results: run.results,
    tree: before.status,
    ...record === undefined || since === undefined
      ? {}
      : { carried: record.checks.filter((name) => !ran.includes(name)).map((name) => `${name} (from ${since})`) }
  }
  const ok = passed(report)
  if (ok && treeBefore !== undefined) {
    writeRecord(cwd, treeBefore, { checks: ran, fingerprint: definitionFingerprint(), mergeBase: fork })
  }
  return { ok, report: formatReport(report) }
}

export { pathsNeedingApproval } from "./task-checks/approval.ts"
export { changedPaths, markdownFiles, readTree, treeChanges } from "./task-checks/changes.ts"
export { checkLinks } from "./task-checks/links.ts"
export { formatReport, passed, runStaged, shellOutcomeAsync } from "./task-checks/run.ts"
export {
  guideLinkCheckName,
  linkCheckName,
  type PackageInfo,
  selectChecks,
  type StandingCheck
} from "./task-checks/selection.ts"
export { chainsOf, type StagedCheck } from "./task-checks/stages.ts"
