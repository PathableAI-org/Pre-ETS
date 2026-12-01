/** Runs the selected checks, each into its own output file, and formats the report. */
import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import type { NotRun } from "./selection.ts"

/** A check ready to run; `run` never throws. */
export interface Check {
  readonly name: string
  readonly run: () => Outcome
}

export interface CheckResult {
  readonly code: number
  readonly file: string
  /** Links in unchanged historic specification files that no longer resolve; they do not fail the check. */
  readonly historicLinks?: readonly string[]
  readonly name: string
  readonly output: string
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

const fileName = (index: number, name: string): string =>
  `${String(index + 1).padStart(2, "0")}-${
    name.replaceAll(/[^A-Za-z0-9]+/g, "-").replaceAll(/^-|-$/g, "").slice(0, 60)
  }.log`

/** Runs every check in order, even after a failure, writing each one's full output under `outDir`. */
export const runChecks = (checks: readonly Check[], outDir: string): readonly CheckResult[] =>
  checks.map((check, index) => {
    const outcome = check.run()
    const file = join(outDir, fileName(index, check.name))
    writeFileSync(file, outcome.output)
    return {
      code: outcome.code,
      file,
      historicLinks: outcome.historicLinks ?? [],
      name: check.name,
      output: outcome.output
    }
  })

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
  readonly changed: readonly string[]
  readonly notRun: readonly NotRun[]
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

export const formatReport = (report: Report): string =>
  [
    `Tree: ${report.tree.length === 0 ? "clean" : report.tree.join("; ")}`,
    "Checks:",
    ...report.results.flatMap(checkLines),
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
