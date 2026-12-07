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
  const result = spawnSync(quintBin, [...args], { cwd: scratch, stdio: "inherit" })
  const ok = result.status === 0
  if (!ok) {
    failures.push(`${label}: ${command}${result.error === undefined ? "" : ` (${result.error.message})`}`)
  }
  return ok
}

interface Declaration {
  readonly name?: string
  readonly qualifier?: string
}

interface Declared {
  readonly names: ReadonlySet<string>
  readonly observations: readonly string[]
  readonly tests: boolean
}

/**
 * What the file's main module declares, from `quint parse`: the only module, else the module named after the file.
 * Imported modules are not read, so a file that imports a model does not repeat that model's checks. Returns
 * `undefined` when the file has several modules and none is named after it, as Quint itself finds no main module then.
 */
const declared = (path: string): Declared | undefined => {
  const out = join(scratch, `${basename(path)}.json`)
  spawnSync(quintBin, ["parse", path, "--out", out], { cwd: scratch, stdio: "ignore" })
  const ir = JSON.parse(readFileSync(out, "utf8")) as { modules: { declarations: Declaration[]; name: string }[] }
  const own = ir.modules.length === 1
    ? ir.modules
    : ir.modules.filter((module) => module.name === basename(path, ".qnt"))
  if (own.length === 0) {
    return undefined
  }
  const declarations = own.flatMap((module) => module.declarations)
  const named = (qualifier: string): readonly string[] =>
    declarations.filter((declaration) => declaration.qualifier === qualifier).map((declaration) =>
      declaration.name ?? ""
    )
  return {
    names: new Set(declarations.flatMap((declaration) => declaration.name === undefined ? [] : [declaration.name])),
    observations: named("observation"),
    tests: named("run").length > 0
  }
}

/** Checks one tangled model: typecheck, its tests, then simulation, observations and TLC when it is runnable. */
const checkModel = (model: string): void => {
  const label = relative(join(scratch, "quint"), model)
  if (!quint(["typecheck", model], label)) {
    return
  }
  const main = declared(model)
  if (main === undefined) {
    failures.push(`${label}: no main module (several modules, none named ${basename(model, ".qnt")})`)
    return
  }
  const { names, observations, tests } = main
  if (tests) {
    quint(["test", model], label)
  }
  if (!names.has("init") || !names.has("step")) {
    return
  }
  quint(["run", model, ...simulation], label)
  for (const name of observations) {
    quint(["run", model, ...simulation, "--observation", name], `${label} observation ${name}`)
  }
  quint(["verify", "--backend", "tlc", model], label)
}

const checkQuint = (): void => {
  const models = tangle(workspace, join(scratch, "quint"))
  models.forEach(checkModel)
  if (models.length === 0) {
    failures.push("no literate Quint found under docs/spec")
  }
}

/** The Markdown files that hold an `alloy` block. */
const alloyFiles = (): readonly string[] =>
  globSync("**/*.md", { cwd: workspace, exclude: ["**/node_modules/**"] }).sort().filter((file) =>
    /^```alloy\s*$/m.test(readFileSync(join(workspace, file), "utf8"))
  )

const hasHeader = (file: string): boolean => readFileSync(join(workspace, file), "utf8").startsWith("---")

/** Runs every command of one Alloy file; a check must be UNSAT and a witness run must be SAT. */
const runAlloy = (jar: string, file: string): void => {
  const command = `alloy exec ${file}`
  process.stdout.write(`\n== ${command}\n`)
  const args = ["-jar", jar, "exec", "-f", "-o", join(scratch, "alloy", file), join(workspace, file)]
  const result = spawnSync("java", args, { encoding: "utf8" })
  if (result.error !== undefined) {
    failures.push(`${file}: ${command}: ${result.error.message} (install JDK 21+)`)
    return
  }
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
  for (const file of files) {
    if (hasHeader(file)) {
      runAlloy(jar, file)
    } else {
      failures.push(`${file}: alloy block without YAML header; Alloy would not read it`)
    }
  }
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
