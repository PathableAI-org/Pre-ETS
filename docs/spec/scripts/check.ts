/**
 * Gate runner for docs/spec. Run through the workspace `check` script:
 *
 *   node scripts/check.ts [--root <spec dir>] [--requirements <dir>]
 *
 * Prints `PASS <gate> <path>` or `FAIL <gate> <path>: <detail>` per gate and exits non-zero when any gate failed.
 */
import { dirname, resolve } from "node:path"
import { parseArgs } from "node:util"

import { deadlockGate } from "./deadlock.ts"
import { findQntFiles, isEntry } from "./discover.ts"
import { observationGates, runGate, testGate, typecheckGate, verifyGate } from "./gates.ts"
import { checkJdk } from "./jdk.ts"
import { traceabilityGate } from "./lint.ts"
import { fail, formatResult, type GateResult, isFailure } from "./report.ts"
import { readSettings } from "./sidecar.ts"

const workspace = resolve(dirname(import.meta.filename), "..")
const repoRoot = resolve(workspace, "../..")

const checkEntry = async (entry: string): Promise<readonly GateResult[]> => {
  const settings = readSettings(entry)
  if (typeof settings === "string") {
    return [fail("sidecar", entry, settings)]
  }
  return [
    runGate(entry, settings),
    ...observationGates(entry, settings),
    testGate(entry, settings),
    await verifyGate(entry, settings),
    await deadlockGate(entry, settings)
  ]
}

const emit = (result: GateResult): GateResult => {
  process.stdout.write(`${formatResult(repoRoot, result)}\n`)
  return result
}

const gateEntries = async (root: string, files: readonly string[], results: GateResult[]): Promise<void> => {
  const failedTypecheck = new Set(
    results.filter((result) => isFailure(result) && result.gate === "typecheck").map((result) => result.path)
  )
  for (const entry of files.filter((file) => isEntry(root, file) && !failedTypecheck.has(file))) {
    results.push(...(await checkEntry(entry)).map(emit))
  }
}

const readLocations = (): { requirements: string; root: string } => {
  const { values } = parseArgs({ options: { requirements: { type: "string" }, root: { type: "string" } } })
  return {
    requirements: resolve(values.requirements ?? resolve(repoRoot, "docs/requirements")),
    root: resolve(values.root ?? workspace)
  }
}

const main = async (): Promise<number> => {
  const { requirements, root } = readLocations()
  const jdk = emit(checkJdk(root))
  if (isFailure(jdk)) {
    return 1
  }
  const files = findQntFiles(root)
  const results = [jdk, ...traceabilityGate(root, requirements, files).map(emit), ...files.map(typecheckGate).map(emit)]
  await gateEntries(root, files, results)
  return results.some(isFailure) ? 1 : 0
}

process.exitCode = await main()
