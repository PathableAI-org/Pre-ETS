/** Runs the selected checks, each into its own output file, and formats the report. */
import { spawn, spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import type { NotRun } from "./selection.ts"
import type { StagedCheck, StageNumber } from "./stages.ts"

import { chainsOf, stageNames, stageNumbers } from "./stages.ts"

/** A check ready to run; `run` never throws. */
export interface Check {
  readonly name: string
  readonly run: () => Outcome | Promise<Outcome>
}

export interface CheckResult {
  readonly code: number
  readonly file: string
  /** Links in unchanged historic specification files that no longer resolve; they do not fail the check. */
  readonly historicLinks?: readonly string[]
  readonly name: string
  readonly output: string
  /** The stage the check ran in; absent for checks run outside the staged run. */
  readonly stage?: StageNumber | undefined
}

/** What one check did: its combined output and exit status. */
export interface Outcome {
  readonly code: number
  /** Links in unchanged historic specification files that no longer resolve; they do not fail the check. */
  readonly historicLinks?: readonly string[]
  readonly output: string
}

/** Runs a command through the shell with stdout and stderr combined. */
export const shellOutcome = (cwd: string, command: string): Outcome => {
  const result = spawnSync(`(${command}) 2>&1`, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, shell: true })
  return { code: result.status ?? 1, output: result.stdout }
}

/** Runs a command through the shell without blocking, with stdout and stderr combined. */
export const shellOutcomeAsync = (cwd: string, command: string): Promise<Outcome> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = []
    const child = spawn(`(${command}) 2>&1`, { cwd, shell: true, stdio: ["ignore", "pipe", "ignore"] })
    child.stdout.on("data", (chunk: Buffer) => {
      chunks.push(chunk)
    })
    const finish = (code: number): void => {
      resolve({ code, output: Buffer.concat(chunks).toString("utf8") })
    }
    child.on("error", () => {
      finish(1)
    })
    child.on("close", (code) => {
      finish(code ?? 1)
    })
  })

const fileName = (index: number, name: string): string =>
  `${String(index + 1).padStart(2, "0")}-${
    name.replaceAll(/[^A-Za-z0-9]+/g, "-").replaceAll(/^-|-$/g, "").slice(0, 60)
  }.log`

const execute = async (check: Check, index: number, outDir: string, stage?: StageNumber): Promise<CheckResult> => {
  const outcome = await check.run()
  const file = join(outDir, fileName(index, check.name))
  writeFileSync(file, outcome.output)
  return {
    code: outcome.code,
    file,
    historicLinks: outcome.historicLinks ?? [],
    name: check.name,
    output: outcome.output,
    stage
  }
}

/** Runs every check in order, even after a failure, writing each one's full output under `outDir`. */
export const runChecks = async (checks: readonly Check[], outDir: string): Promise<readonly CheckResult[]> => {
  const results: CheckResult[] = []
  for (const [index, check] of checks.entries()) results.push(await execute(check, index, outDir))
  return results
}

const earlierStageFailed = "an earlier stage failed"

export interface StagedRun {
  readonly notRun: readonly NotRun[]
  readonly results: readonly CheckResult[]
}

const runChain = async (
  chain: readonly StagedCheck[],
  all: readonly StagedCheck[],
  outDir: string
): Promise<readonly CheckResult[]> => {
  const results: CheckResult[] = []
  for (const item of chain) results.push(await execute(item.check, all.indexOf(item), outDir, item.stage))
  return results
}

/**
 * Runs the stages in order. Within a stage, checks sharing an output run one after another and the rest at the same
 * time; every check of a stage runs even after a failure. After a failed stage no later stage starts, and each of its
 * checks is reported as not run.
 */
export const runStaged = async (all: readonly StagedCheck[], outDir: string): Promise<StagedRun> => {
  const results: CheckResult[] = []
  const notRun: NotRun[] = []
  let failed = false
  for (const stage of stageNumbers) {
    const items = all.filter((item) => item.stage === stage)
    if (failed) {
      notRun.push(...items.map((item) => ({ name: item.check.name, reason: earlierStageFailed })))
      continue
    }
    const chains = await Promise.all(chainsOf(items).map((chain) => runChain(chain, all, outDir)))
    const stageResults = chains.flat().sort((a, b) => a.file.localeCompare(b.file))
    results.push(...stageResults)
    failed = stageResults.some((result) => result.code !== 0)
  }
  return { notRun, results }
}

const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[ -/]*[@-~]`, "g")
const limit = 20
const noise = [
  /ELIFECYCLE|ERR_PNPM_/,
  /^>\s+\S+@/,
  /^([\w./@-]+ [\w:.-]+)?\$ /,
  /^\s*(✔|ok )/,
  /^\s*0 (errors?|problems?)\b/
]
const recursivePrefix = /^[\w./@-]+ [\w:.-]+: /
const failureWords = /error|fail|warning|✖|×|✗|not ok|not formatted/i
const filePointers = [/[\w./@-]+\.\w+(:\d+|\(\d+,\d+\))/, /^\s*[\w./@-]+\.\w+\s*$/, /\bfrom \S+:/]

const identifies = (line: string): boolean =>
  failureWords.test(line) || filePointers.some((pointer) => pointer.test(line))

/** The lines that identify a failure, at most 20 and then a pointer to the output file; else the last 20 lines. */
const identifyingLines = (output: string, file: string): readonly string[] => {
  const all = output.replaceAll(ansi, "").split("\n").map((line) => line.trimEnd()).filter((line) =>
    line !== "" && !noise.some((pattern) => pattern.test(line) || pattern.test(line.replace(recursivePrefix, "")))
  )
  const matching = all.filter((line) => identifies(line) || identifies(line.replace(recursivePrefix, "")))
  if (matching.length === 0) return all.slice(-limit)
  const more = matching.length - limit
  return more > 0 ? [...matching.slice(0, limit), `… ${String(more)} more in ${file}`] : matching
}

const checkLines = (result: CheckResult): readonly string[] =>
  result.code === 0
    ? [`- ${result.name}: passed (${result.file})`]
    : [
      `- ${result.name}: failed (exit ${String(result.code)}) (${result.file})`,
      ...identifyingLines(result.output, result.file).map((line) => `    ${line}`)
    ]

export interface Report {
  readonly approval: readonly string[]
  /** The checks of the recorded full pass that a fix round did not run, each with the commit it carries from. */
  readonly carried?: readonly string[]
  readonly changed: readonly string[]
  readonly notRun: readonly NotRun[]
  /** `full`, or `fix round since <sha>`; absent outside the staged run. */
  readonly pass?: string
  readonly results: readonly CheckResult[]
  readonly tree: readonly string[]
}

const listOrNone = (items: readonly string[]): string => items.length === 0 ? "none" : items.join(", ")

const noticeLines = (report: Report): readonly string[] => {
  const links = report.results.flatMap((result) => result.historicLinks ?? [])
  return links.length === 0
    ? []
    : ["Historic specification links (not fixed: specs/ folders stay unchanged):", ...links.map((n) => `  - ${n}`)]
}

const stageLines = (results: readonly CheckResult[]): readonly string[] => {
  if (results.every((result) => result.stage === undefined)) return results.flatMap(checkLines)
  return stageNumbers.flatMap((stage) => {
    const inStage = results.filter((result) => result.stage === stage)
    return inStage.length === 0
      ? []
      : [`Stage ${String(stage)} (${stageNames[stage]}):`, ...inStage.flatMap(checkLines)]
  })
}

const optionalLine = (label: string, value: string | undefined): readonly string[] =>
  value === undefined ? [] : [`${label}: ${value}`]

export const formatReport = (report: Report): string =>
  [
    ...optionalLine("Pass", report.pass),
    `Tree: ${report.tree.length === 0 ? "clean" : report.tree.join("; ")}`,
    "Checks:",
    ...stageLines(report.results),
    ...optionalLine("Carried forward", report.carried === undefined ? undefined : listOrNone(report.carried)),
    `Not run: ${listOrNone(report.notRun.map((entry) => `${entry.name}: ${entry.reason}`))}`,
    `Changed by checks: ${listOrNone(report.changed)}`,
    `Needs a person's approval: ${
      report.approval.length === 0 ? "none" : `${report.approval.join(", ")} (configures a check)`
    }`,
    ...noticeLines(report),
    ""
  ].join("\n")

/** True when every check passed and the checks changed no file. */
export const passed = (report: Report): boolean =>
  report.changed.length === 0 && report.results.every((result) => result.code === 0)
