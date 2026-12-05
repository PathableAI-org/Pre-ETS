/**
 * The deadlock gate. `quint verify --backend tlc` always starts TLC with `-deadlock`, which turns TLC's deadlock check
 * off, so a model whose `step` can strand a state passes `verify`. This gate compiles the entry to TLA+ and runs TLC on
 * it with the deadlock check on, so a reachable state with no next step fails. A model ends in an explicit stutter
 * action (such as `finished` in `server.qnt`), so its terminal states are not deadlocks.
 */
import { DEFAULT_APALACHE_VERSION_TAG } from "@informalsystems/quint/dist/src/apalache.js"
import { apalacheDistDir } from "@informalsystems/quint/dist/src/config.js"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { Settings } from "./sidecar.ts"

import { type QuintOutcome, runQuint, runWithTimeout, summarize } from "./quint.ts"
import { fail, type GateResult, pass } from "./report.ts"

interface TlaModule {
  readonly code: string
  readonly name: string
}

// The JVM settings `quint verify --backend tlc` uses when the sidecar's `tlc` object leaves them out.
const defaultJvm = { maxHeap: "-Xmx8G", stackSize: "-Xss515m", workers: "auto" }

const tlcJar = (): string => join(apalacheDistDir(DEFAULT_APALACHE_VERSION_TAG), "apalache", "lib", "apalache.jar")

const settingValue = (tlc: object | undefined, key: string): unknown =>
  Object.entries(tlc ?? {}).find(([name]) => name === key)?.[1]

const asArgument = (value: unknown, fallback: string): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : fallback

const jvmSetting = (tlc: object | undefined, key: keyof typeof defaultJvm): string =>
  asArgument(settingValue(tlc, key), defaultJvm[key])

const tlaModulePattern = /^-{4,}\s*MODULE\s+(\w+)\s*-{4,}$[\s\S]*?^={4,}$/m

/** The TLA+ module in `quint compile --target tlaplus` output, without the Apalache log lines around it. */
const tlaModule = (output: string): TlaModule | undefined => {
  const match = tlaModulePattern.exec(output)
  const name = match?.[1]
  return match === null || name === undefined ? undefined : { code: `${match[0]}\n`, name }
}

/** The entry compiled to TLA+, or why it could not be. */
const compileEntry = (entry: string): string | TlaModule => {
  const compiled = runQuint(["compile", "--target", "tlaplus", entry])
  const module = compiled.status === 0 ? tlaModule(compiled.output) : undefined
  return module ?? `compiling to TLA+ failed: ${summarize(compiled.output)}`
}

/** Runs TLC on the module with its default deadlock check, in a directory removed afterwards. */
const runTlc = async (module: TlaModule, settings: Settings): Promise<QuintOutcome> => {
  const dir = mkdtempSync(join(tmpdir(), "spec-deadlock-"))
  try {
    writeFileSync(join(dir, `${module.name}.tla`), module.code)
    writeFileSync(join(dir, `${module.name}.cfg`), "INIT q_init\nNEXT q_step\n")
    const args = [
      jvmSetting(settings.tlc, "maxHeap"),
      jvmSetting(settings.tlc, "stackSize"),
      "-cp",
      tlcJar(),
      "tlc2.TLC",
      "-workers",
      jvmSetting(settings.tlc, "workers"),
      "-metadir",
      join(dir, "states"),
      `${module.name}.tla`
    ]
    return await runWithTimeout("java", args, settings.verifyTimeoutSeconds, dir)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

const tlcResult = (entry: string, outcome: QuintOutcome, seconds: number): GateResult => {
  if (outcome.timedOut) {
    return fail("deadlock", entry, `deadlock check timed out after ${String(seconds)}s`)
  }
  if (outcome.status === 0) {
    return pass("deadlock", entry)
  }
  return outcome.output.includes("Deadlock reached")
    ? fail("deadlock", entry, "a reachable state has no next step (TLC: Deadlock reached)")
    : fail("deadlock", entry, summarize(outcome.output))
}

export const deadlockGate = async (entry: string, settings: Settings): Promise<GateResult> => {
  const compiled = compileEntry(entry)
  return typeof compiled === "string"
    ? fail("deadlock", entry, compiled)
    : tlcResult(entry, await runTlc(compiled, settings), settings.verifyTimeoutSeconds)
}
