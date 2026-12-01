/**
 * Risk classifier. Run through the `classify` package script:
 *
 *   pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]
 *
 * Prints the per-axis floors, the regulatory attribute, and the required review roles as JSON. With `--task` (its
 * front matter gives the requirements, `no-behavior` and `added-reviewers`) or `--raise` (raised values such as B3),
 * `required` is the final list of roles to start, `removed` lists the roles taken off, and `values` the final axis
 * values.
 */
import { readFileSync } from "node:fs"
import { parseArgs } from "node:util"

import { repositoryRoot } from "./git-access.ts"
import { classifyRisk, formatClassification, loadRiskConfig, readChangeSet, readRequirements } from "./risk.ts"
import { resolveInputs } from "./risk/selection.ts"

const usage =
  "usage: pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]"

interface Options {
  readonly base: string
  readonly head: string
  readonly ids: readonly string[]
  readonly raises: readonly string[]
  readonly task: string | undefined
}

const parseOptions = (): Options | undefined => {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: "string" },
        head: { type: "string" },
        raise: { default: [], multiple: true, type: "string" },
        requirements: { default: [], multiple: true, type: "string" },
        task: { type: "string" }
      }
    })
    const ids = values.requirements.flatMap((value) => value.split(",")).filter((id) => id !== "")
    return values.base === undefined || values.head === undefined
      ? undefined
      : { base: values.base, head: values.head, ids, raises: values.raise, task: values.task }
  } catch {
    return undefined
  }
}

const classify = ({ base, head, ids, raises, task }: Options): void => {
  const inputs = resolveInputs({ ids, raises, task }, (path) => readFileSync(path, "utf8"))
  const cwd = repositoryRoot(process.cwd())
  const changes = readChangeSet(cwd, base, head, loadRiskConfig())
  const requirements = readRequirements(cwd, changes.head, inputs.ids)
  process.stdout.write(formatClassification(classifyRisk(changes, loadRiskConfig(), requirements, inputs.adjustments)))
}

const options = parseOptions()
if (options === undefined) {
  process.stderr.write(`${usage}\n`)
  process.exitCode = 2
} else {
  try {
    classify(options)
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 2
  }
}
