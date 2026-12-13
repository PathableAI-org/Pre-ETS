/**
 * Task checks. Run through the `check:task` package script:
 *
 *   pnpm check:task --base <rev> [--since <full-pass commit>] [--extra "<command>"]... [--out <dir>]
 *
 * Chooses the checks for the paths changed since the merge base of `<rev>` and HEAD (working tree and untracked files
 * included) and runs them in three fixed stages, fast to slow: (1) formatting, lint and typecheck; (2) build and the
 * Fallow checks; (3) package tests, tooling tests and each `--extra` command, in the order given. Within a stage,
 * checks that share no output run at the same time; checks that share one run in order. Every check of a stage runs
 * even after a failure, but when any check of a stage failed no later stage starts: the report lists each of its
 * checks as not run, which is not passed, and the command exits non-zero. It prints the report block: the pass, the
 * tree before, one line per check naming the file that holds its full output, the checks not run, the paths the
 * checks changed and, for a fix round, the checks carried forward. The output files go to `--out`, or to a new
 * directory under the OS temp directory. A line names every changed file that configures a check, which a person must
 * approve; it does not change the exit code. A broken link in an unchanged Markdown file under `specs/` is listed as a
 * notice under its own heading and does not change the exit code. Exits 1 when a check failed or a check changed a
 * file, and 2 for bad arguments or a refused fix round.
 *
 * A full pass (no `--since`) whose checks all passed and changed nothing records itself in the Git directory. A fix
 * round, `--since <commit>`, chooses the checks for the paths changed since that commit, runs them staged, and lists
 * every check of the recorded full pass that it did not run as carried forward from that commit. It is refused (exit
 * 2, "run a full pass") when no passing full pass is recorded for the commit's tree, when the merge base of `<rev>`
 * and HEAD differs from the record's, or when the stage or selection definition differs from the record's.
 */
import { parseArgs } from "node:util"

import { repositoryRoot } from "./git-access.ts"
import { checkTask } from "./task-checks.ts"

const usage = "usage: pnpm check:task --base <rev> [--since <commit>] [--extra \"<command>\"]... [--out <dir>]"

interface Options {
  readonly base: string
  readonly extras: readonly string[]
  readonly out: string | undefined
  readonly since: string | undefined
}

const parseOptions = (): Options | undefined => {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: "string" },
        extra: { default: [], multiple: true, type: "string" },
        out: { type: "string" },
        since: { type: "string" }
      }
    })
    return values.base === undefined
      ? undefined
      : { base: values.base, extras: values.extra, out: values.out, since: values.since }
  } catch {
    return undefined
  }
}

const options = parseOptions()
if (options === undefined) {
  process.stderr.write(`${usage}\n`)
  process.exitCode = 2
} else {
  try {
    const { ok, report } = await checkTask({ ...options, cwd: repositoryRoot(process.cwd()) })
    process.stdout.write(report)
    process.exitCode = ok ? 0 : 1
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 2
  }
}
