import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { Settings } from "./sidecar.ts"

import { reachableFrom } from "./discover.ts"
import { runQuint, runQuintWithTimeout, summarize } from "./quint.ts"
import { fail, type GateResult, pass } from "./report.ts"

const runArgs = (settings: Settings): readonly string[] => [
  "--seed",
  settings.seed,
  "--max-samples",
  String(settings.maxSamples),
  "--max-steps",
  String(settings.maxSteps)
]

export const typecheckGate = (file: string): GateResult => {
  const outcome = runQuint(["typecheck", file])
  return outcome.status === 0 ? pass("typecheck", file) : fail("typecheck", file, summarize(outcome.output))
}

const runFailure = (output: string): string => {
  const invariant = /❌\s*(\w+)/.exec(output)?.[1]
  return invariant === undefined ? summarize(output) : `invariant ${invariant} violated`
}

export const runGate = (entry: string, settings: Settings): GateResult => {
  const outcome = runQuint(["run", entry, ...runArgs(settings)])
  return outcome.status === 0 ? pass("run", entry) : fail("run", entry, runFailure(outcome.output))
}

const observationPattern = /^\s*observation\s+(\w+)/gm

const observationsIn = (entry: string): readonly string[] =>
  [...reachableFrom(entry)].flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(observationPattern)].map((match) => match[1] ?? "")
  )

export const observationGates = (entry: string, settings: Settings): readonly GateResult[] =>
  observationsIn(entry).map((name) => {
    const gate = `observation ${name}`
    const outcome = runQuint(["run", entry, ...runArgs(settings), "--observation", name])
    return outcome.status === 0 ? pass(gate, entry) : fail(gate, entry, `observation ${name} not reached`)
  })

const testPattern = /^\s*run\s+\w+Test\b/m

const hasTests = (entry: string): boolean =>
  [...reachableFrom(entry)].some((file) => testPattern.test(readFileSync(file, "utf8")))

export const testGate = (entry: string, settings: Settings): GateResult => {
  if (!hasTests(entry)) {
    return pass("test (no tests)", entry)
  }
  const outcome = runQuint(["test", entry, "--seed", settings.seed, "--max-samples", String(settings.maxSamples)])
  return outcome.status === 0 ? pass("test", entry) : fail("test", entry, summarize(outcome.output))
}

const tlcArgs = (settings: Settings): readonly string[] => {
  if (settings.tlc === undefined) {
    return []
  }
  const configPath = join(mkdtempSync(join(tmpdir(), "spec-tlc-")), "tlc.json")
  writeFileSync(configPath, JSON.stringify(settings.tlc))
  return ["--tlc-config", configPath]
}

const verifyFailure = (output: string): string => {
  const violated = /Invariant (\w+) is violated/.exec(output)?.[0]
  return violated ?? summarize(output)
}

export const verifyGate = async (entry: string, settings: Settings): Promise<GateResult> => {
  const args = ["verify", "--backend", "tlc", ...tlcArgs(settings), entry]
  const outcome = await runQuintWithTimeout(args, settings.verifyTimeoutSeconds)
  if (outcome.timedOut) {
    return fail("verify", entry, `verify timed out after ${String(settings.verifyTimeoutSeconds)}s`)
  }
  return outcome.status === 0 ? pass("verify", entry) : fail("verify", entry, verifyFailure(outcome.output))
}
