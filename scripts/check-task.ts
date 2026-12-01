/**
 * Task checks. Run through the `check:task` package script:
 *
 *   pnpm check:task --base <rev> [--extra "<command>"]... [--out <dir>]
 *
 * Chooses the checks for the paths changed since the merge base of `<rev>` and HEAD (working tree and untracked files
 * included), runs every one even after a failure, and prints the report block: the tree before, one line per check
 * naming the file that holds its full output, the checks not run, and the paths the checks changed. Each `--extra`
 * command runs after the chosen checks. The output files go to `--out`, or to a new directory under the OS temp
 * directory. A line names every changed file that configures a check, which a person must approve; it does not
 * change the exit code. A broken link in an unchanged Markdown file under `specs/` is listed as a notice under its
 * own heading and does not change the exit code. Exits non-zero when a check failed or a check changed a file.
 */
import { parseArgs } from "node:util"

import { repositoryRoot } from "./git-access.ts"
import { checkTask } from "./task-checks.ts"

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

const options = parseOptions()
if (options === undefined) {
  process.stderr.write(`${usage}\n`)
  process.exitCode = 2
} else {
  try {
    const { ok, report } = checkTask({ ...options, cwd: repositoryRoot(process.cwd()) })
    process.stdout.write(report)
    process.exitCode = ok ? 0 : 1
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 2
  }
}
