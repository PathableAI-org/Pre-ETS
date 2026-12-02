/**
 * Risk classifier. Run through the `classify` package script:
 *
 *   pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]
 *   pnpm classify --paths <glob,...> [--head <rev>] [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]
 *
 * Prints the per-axis floors, the regulatory attribute, and the required review roles as JSON. With `--task` (its
 * front matter gives the requirements, `no-behavior` and `added-reviewers`) or `--raise` (raised values such as B3),
 * `required` is the final list of roles to start, `removed` lists the roles taken off, and `values` the final axis
 * values.
 *
 * With `--paths` (repeatable, each value comma-separated) it predicts instead of reading a diff: each pattern expands
 * against the files tracked at `--head` (default HEAD), and a pattern matching none is one new file at that path. The
 * output has `paths` and `files` in place of `base`, and `notPredicted` lists the signals only a diff shows. `--paths`
 * and `--base` are mutually exclusive.
 */
import { readFileSync } from "node:fs"
import { parseArgs } from "node:util"

import { repositoryRoot } from "./git-access.ts"
import {
  classifyRisk,
  formatClassification,
  formatPrediction,
  loadRiskConfig,
  predictChangeSet,
  readChangeSet,
  readRequirements,
  resolveInputs
} from "./risk.ts"

const usage = [
  "usage: pnpm classify --base <rev> --head <rev> [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]",
  "       pnpm classify --paths <glob,...> [--head <rev>] [--requirements ID,ID,...] [--task <task file>] [--raise <value>,...]"
].join("\n")

interface Options {
  readonly base: string | undefined
  readonly head: string | undefined
  readonly ids: readonly string[]
  readonly paths: readonly string[]
  readonly raises: readonly string[]
  readonly task: string | undefined
}

type ResolvedInputs = ReturnType<typeof resolveInputs>

const splitList = (values: readonly string[]): readonly string[] =>
  values.flatMap((value) => value.split(",")).map((item) => item.trim()).filter((item) => item !== "")

const parseValues = () =>
  parseArgs({
    options: {
      base: { type: "string" },
      head: { type: "string" },
      paths: { default: [], multiple: true, type: "string" },
      raise: { default: [], multiple: true, type: "string" },
      requirements: { default: [], multiple: true, type: "string" },
      task: { type: "string" }
    }
  }).values

const toOptions = (values: ReturnType<typeof parseValues>): Options => ({
  base: values.base,
  head: values.head,
  ids: splitList(values.requirements),
  paths: splitList(values.paths).map((item) => item.replace(/^(?:\.\/+)+/, "")).filter((item) => item !== ""),
  raises: values.raise,
  task: values.task
})

const hasMode = (values: ReturnType<typeof parseValues>, options: Options): boolean =>
  values.paths.length > 0 ? options.paths.length > 0 : values.base !== undefined && values.head !== undefined

const validOptions = (values: ReturnType<typeof parseValues>): Options | undefined => {
  const options = toOptions(values)
  return hasMode(values, options) ? options : undefined
}

const parseOptions = (): Options | undefined => {
  try {
    return validOptions(parseValues())
  } catch {
    return undefined
  }
}

const predict = (cwd: string, { base, head, paths }: Options, inputs: ResolvedInputs): void => {
  if (base !== undefined) throw new Error("--paths and --base are mutually exclusive")
  const prediction = predictChangeSet(cwd, head ?? "HEAD", paths)
  const requirements = readRequirements(cwd, prediction.changes.head, inputs.ids)
  const result = classifyRisk(prediction.changes, loadRiskConfig(), requirements, inputs.adjustments)
  process.stdout.write(formatPrediction(result, paths, prediction.files, prediction.newFiles))
}

const diff = (cwd: string, base: string, head: string, inputs: ResolvedInputs): void => {
  const changes = readChangeSet(cwd, base, head, loadRiskConfig())
  const requirements = readRequirements(cwd, changes.head, inputs.ids)
  process.stdout.write(formatClassification(classifyRisk(changes, loadRiskConfig(), requirements, inputs.adjustments)))
}

const classify = (options: Options): void => {
  const inputs = resolveInputs(options, (path) => readFileSync(path, "utf8"))
  const cwd = repositoryRoot(process.cwd())
  if (options.paths.length > 0) predict(cwd, options, inputs)
  else diff(cwd, options.base ?? "", options.head ?? "", inputs)
}

try {
  const options = parseOptions()
  if (options === undefined) {
    process.stderr.write(`${usage}\n`)
    process.exitCode = 2
  } else classify(options)
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 2
}
