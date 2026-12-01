/**
 * Task checks. Run through the `check:task` package script:
 *
 *   pnpm check:task --base <rev> [--extra "<command>"]... [--out <dir>]
 *
 * Chooses the checks for the paths changed since the merge base of `<rev>` and HEAD (working tree and untracked files
 * included), runs every one even after a failure, and prints the report block: the tree before, one line per check
 * naming the file that holds its full output, the checks not run, and the paths the checks changed. Each `--extra`
 * command runs after the chosen checks. The output files go to `--out`, or to a new directory under the OS temp
 * directory. Exits non-zero when a check failed or a check changed a file.
 */
import { mkdirSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { changedPaths, markdownFiles, readPackages, readTree, treeChanges } from "./check-task/changes.ts"
import { buildChecks, existingPaths } from "./check-task/plan.ts"
import { formatReport, passed, runChecks } from "./check-task/run.ts"
import { selectChecks } from "./check-task/selection.ts"
import { repositoryRoot } from "./git-access.ts"

const usage = "usage: pnpm check:task --base <rev> [--extra \"<command>\"]... [--out <dir>]"

interface Options {
  readonly base: string
  readonly extras: readonly string[]
  readonly out: string | undefined
}

const parseOptions = (): Options | undefined => {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: "string" },
        extra: { default: [], multiple: true, type: "string" },
        out: { type: "string" }
      }
    })
    return values.base === undefined ? undefined : { base: values.base, extras: values.extra, out: values.out }
  } catch {
    return undefined
  }
}

const outputDirectory = (out: string | undefined): string => {
  if (out === undefined) return mkdtempSync(join(tmpdir(), "check-task-"))
  mkdirSync(out, { recursive: true })
  return resolve(out)
}

const checkTask = ({ base, extras, out }: Options): boolean => {
  const cwd = repositoryRoot(process.cwd())
  const changed = changedPaths(cwd, base)
  const selection = selectChecks({
    changed,
    existing: existingPaths(cwd, changed),
    extras,
    packages: readPackages(cwd)
  })
  const before = readTree(cwd)
  const results = runChecks(buildChecks(cwd, selection.checks, changed, markdownFiles(cwd)), outputDirectory(out))
  const report = { changed: treeChanges(before, readTree(cwd)), notRun: selection.notRun, results, tree: before.status }
  process.stdout.write(formatReport(report))
  return passed(report)
}

const options = parseOptions()
if (options === undefined) {
  process.stderr.write(`${usage}\n`)
  process.exitCode = 2
} else {
  try {
    process.exitCode = checkTask(options) ? 0 : 1
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 2
  }
}
