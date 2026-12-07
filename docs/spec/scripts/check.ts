/**
 * Checks every spec under docs/spec. Run through the workspace `check` script.
 *
 * Literate Quint is tangled into a temporary folder and checked with Quint; every literate Alloy file runs all of its
 * commands. Every step runs even after a failure, and the exit code is non-zero when any step failed.
 */
import { spawnSync } from "node:child_process"
import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, resolve } from "node:path"

import { ensureAlloyJar, failed, outcomes } from "./alloy.ts"
import { tangle } from "./tangle.ts"

const workspace = resolve(dirname(import.meta.filename), "..")
const quintBin = join(workspace, "node_modules/.bin/quint")
/** A fixed seed and fixed bounds, so a simulation result can be reproduced. */
const simulation = ["--seed", "0x1", "--max-samples", "10000", "--max-steps", "20"]

const failures: string[] = []
const scratch = mkdtempSync(join(tmpdir(), "pre-ets-spec-"))

/** Runs one Quint command with its output shown, away from the repository so Apalache leaves no files in it. */
const quint = (args: readonly string[], label: string): boolean => {
  const command = `quint ${args.map((arg) => (arg.startsWith(scratch) ? relative(scratch, arg) : arg)).join(" ")}`
  process.stdout.write(`\n== ${command}\n`)
  const ok = spawnSync(quintBin, [...args], { cwd: scratch, stdio: "inherit" }).status === 0
  if (!ok) {
    failures.push(`${label}: ${command}`)
  }
  return ok
}

interface Declaration {
  readonly name?: string
  readonly qualifier?: string
}

/** Names of the `observation` and `init`/`step` declarations the model's main module declares, from `quint parse`. */
const declared = (path: string): { readonly names: ReadonlySet<string>; readonly observations: readonly string[] } => {
  const out = join(scratch, `${basename(path)}.json`)
  spawnSync(quintBin, ["parse", path, "--out", out], { cwd: scratch, stdio: "ignore" })
  const ir = JSON.parse(readFileSync(out, "utf8")) as { modules: { declarations: Declaration[] }[] }
  const declarations = ir.modules.flatMap((module) => module.declarations)
  return {
    names: new Set(declarations.flatMap((declaration) => declaration.name === undefined ? [] : [declaration.name])),
    observations: declarations.filter((declaration) => declaration.qualifier === "observation").map((declaration) =>
      declaration.name ?? ""
    )
  }
}

const checkQuint = (): void => {
  const models = tangle(workspace, join(scratch, "quint"))
  for (const model of models) {
    const label = relative(join(scratch, "quint"), model)
    if (!quint(["typecheck", model], label)) {
      continue
    }
    const { names, observations } = declared(model)
    if (!names.has("init") || !names.has("step")) {
      continue
    }
    quint(["run", model, ...simulation], label)
    for (const name of observations) {
      quint(["run", model, ...simulation, "--observation", name], `${label} observation ${name}`)
    }
    quint(["verify", "--backend", "tlc", model], label)
  }
  if (models.length === 0) {
    failures.push("no literate Quint found under docs/spec")
  }
}

/** The literate Alloy files: Markdown that opens with a YAML header and holds an `alloy` block. */
const alloyFiles = (): readonly string[] =>
  globSync("**/*.md", { cwd: workspace, exclude: ["**/node_modules/**"] }).sort().filter((file) => {
    const text = readFileSync(join(workspace, file), "utf8")
    return text.startsWith("---") && /^```alloy\s*$/m.test(text)
  })

/** Runs every command of one Alloy file; a check must be UNSAT and a witness run must be SAT. */
const runAlloy = (jar: string, file: string): void => {
  const command = `alloy exec ${file}`
  process.stdout.write(`\n== ${command}\n`)
  const args = ["-jar", jar, "exec", "-f", "-o", join(scratch, "alloy", file), join(workspace, file)]
  const result = spawnSync("java", args, { encoding: "utf8" })
  const output = `${result.stdout}${result.stderr}`
  const found = outcomes(output)
  for (const outcome of found) {
    process.stdout.write(`${outcome.line}\n`)
    if (failed(outcome)) {
      failures.push(`${file}: ${outcome.verb} ${outcome.name} is ${outcome.sat ? "SAT" : "UNSAT"}`)
    }
  }
  if (result.status !== 0 || found.length === 0) {
    process.stdout.write(output)
    failures.push(`${file}: ${command} exited ${String(result.status)} with ${String(found.length)} command(s)`)
  }
}

const checkAlloy = async (): Promise<void> => {
  const files = alloyFiles()
  if (files.length === 0) {
    failures.push("no literate Alloy found under docs/spec")
    return
  }
  const jar = await ensureAlloyJar()
  files.forEach((file) => {
    runAlloy(jar, file)
  })
}

try {
  checkQuint()
  await checkAlloy()
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error))
} finally {
  rmSync(scratch, { force: true, recursive: true })
}

process.stdout.write(
  failures.length === 0 ? "\nPASS\n" : `\nFAIL:\n${failures.map((failure) => `  ${failure}`).join("\n")}\n`
)
process.exitCode = failures.length === 0 ? 0 : 1
