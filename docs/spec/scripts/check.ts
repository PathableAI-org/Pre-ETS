/**
 * Checks every model in docs/spec. Run through the workspace `check` script.
 *
 * It runs plain Quint commands on each entry model and shows their output as Quint prints it, then checks that every
 * property cites a requirement or is tagged `technical`. It exits non-zero when any step failed.
 */
import { spawnSync } from "node:child_process"
import { globSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, resolve } from "node:path"

import { citationFindings, observationNames } from "./citations.ts"

const workspace = resolve(dirname(import.meta.filename), "..")
const repoRoot = resolve(workspace, "../..")
const quintBin = join(workspace, "node_modules/.bin/quint")

// A fixed seed and fixed bounds, so a simulation result can be reproduced.
const simulation = ["--seed", "0x1", "--max-samples", "10000", "--max-steps", "20"]

const models = globSync("**/*.qnt", { cwd: workspace, exclude: ["**/node_modules/**"] }).sort()

/** Entry models are `<component>.qnt` and `<component>/<component>.qnt`; other files are modules they import. */
const isEntry = (model: string): boolean => [".", basename(model, ".qnt")].includes(dirname(model))

const quintCommands = (model: string): readonly (readonly string[])[] => {
  const path = join(workspace, model)
  return [
    ["typecheck", path],
    // Invariants, on random traces.
    ["run", path, ...simulation],
    // Each observation is reached by some trace.
    ...observationNames(readFileSync(path, "utf8")).map((name) => ["run", path, ...simulation, "--observation", name]),
    ["test", path],
    // Invariants, on every reachable state. TLC does not look for deadlocks when Quint starts it.
    ["verify", "--backend", "tlc", path],
    // Deadlocks: a reachable state with no next step, within Apalache's default bound of 10 steps.
    ["verify", path]
  ]
}

/** Runs one Quint command with its output shown, away from the repository so Apalache leaves no files in it. */
const quintFailures = (args: readonly string[]): readonly string[] => {
  const command = `quint ${args.map((arg) => (arg.startsWith(workspace) ? relative(workspace, arg) : arg)).join(" ")}`
  process.stdout.write(`\n== ${command}\n`)
  return spawnSync(quintBin, [...args], { cwd: tmpdir(), stdio: "inherit" }).status === 0 ? [] : [command]
}

const requirementIds = new Set(
  globSync("**/*.md", { cwd: join(repoRoot, "docs/requirements") }).map((file) => basename(file, ".md"))
)

const failures = [
  ...models.filter(isEntry).flatMap(quintCommands).flatMap(quintFailures),
  ...models.flatMap((model) =>
    citationFindings(readFileSync(join(workspace, model), "utf8"), requirementIds).map((finding) =>
      `${model}: ${finding}`
    )
  )
]

process.stdout.write(
  failures.length === 0
    ? `\nPASS: ${String(models.length)} model file(s) checked\n`
    : `\nFAIL:\n${failures.map((failure) => `  ${failure}`).join("\n")}\n`
)
process.exitCode = failures.length === 0 ? 0 : 1
