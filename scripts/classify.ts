/**
 * Risk classifier. Run through the `classify` package script:
 *
 *   pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...]
 *
 * Prints the per-axis floors, the regulatory attribute, and the required review roles as JSON.
 */
import { parseArgs } from "node:util"

import { repositoryRoot } from "./git-access.ts"
import { classifyRisk, formatClassification, loadRiskConfig, readChangeSet, readRequirements } from "./risk.ts"

const usage = "usage: pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...]"

interface Options {
  readonly base: string
  readonly head: string
  readonly ids: readonly string[]
}

const parseOptions = (): Options | undefined => {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: "string" },
        head: { type: "string" },
        requirements: { default: [], multiple: true, type: "string" }
      }
    })
    const ids = values.requirements.flatMap((value) => value.split(",")).filter((id) => id !== "")
    return values.base === undefined || values.head === undefined
      ? undefined
      : { base: values.base, head: values.head, ids }
  } catch {
    return undefined
  }
}

const classify = ({ base, head, ids }: Options): void => {
  const cwd = repositoryRoot(process.cwd())
  const changes = readChangeSet(cwd, base, head, loadRiskConfig())
  const requirements = readRequirements(cwd, changes.head, ids)
  process.stdout.write(formatClassification(classifyRisk(changes, loadRiskConfig(), requirements)))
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
