/**
 * Checks every model in docs/spec. Run through the workspace `check` script.
 *
 * It plans the Quint commands from what Quint parses in each model, runs them and shows their output as Quint prints
 * it, then checks that every property cites a requirement or is tagged `technical`. It exits non-zero when any step or
 * coverage check failed.
 */
import { spawnSync } from "node:child_process"
import { globSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, resolve } from "node:path"

import { citationFindings } from "./citations.ts"
import { plan } from "./plan.ts"

const workspace = resolve(dirname(import.meta.filename), "..")
const repoRoot = resolve(workspace, "../..")
const quintBin = join(workspace, "node_modules/.bin/quint")

const { commands, files: models, findings } = plan(workspace)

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
  ...findings,
  ...commands.flatMap(quintFailures),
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
