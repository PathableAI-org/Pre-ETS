/**
 * Checks every spec under docs/spec. Run through the workspace `check` script.
 *
 * Literate Quint is tangled into a temporary folder and checked with Quint; every literate Alloy file runs all of its
 * commands. Every step runs even after a failure, and the exit code is non-zero when any step failed. A Quint model
 * with a pass marker for its key is skipped; `--force` ignores markers, and spec folder names restrict the Quint models.
 */
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import { parseArgs } from "node:util"

import { ensureAlloyJar, failed, outcomes, specCache } from "./alloy.ts"
import { mainModule, type ParseOutput, type SourceMap, visibleNames } from "./modules.ts"
import { tangle } from "./tangle.ts"

const workspace = resolve(dirname(import.meta.filename), "..")
const quintBin = join(workspace, "node_modules/.bin/quint")
/** A fixed seed and fixed bounds, so a simulation result can be reproduced. */
const simulation = ["--seed", "0x1", "--max-samples", "10000", "--max-steps", "20"]

const { positionals: folders, values: options } = parseArgs({
  allowPositionals: true,
  options: { force: { default: false, type: "boolean" } },
  strict: true
})
/** One empty file per passing model, named by its key. */
const passes = join(specCache, "passes")

const failures: string[] = []
const scratch = mkdtempSync(join(tmpdir(), "pre-ets-spec-"))

/**
 * TLC's throughput collector, for the Java processes Quint starts; part of every pass key. The Apalache launcher picks
 * G1 unless `JVM_GC_ARGS` is set, and Java refuses two collectors, so it gets the same one.
 */
const javaOptions = "-XX:+UseParallelGC"
const quintEnv = {
  ...process.env,
  JDK_JAVA_OPTIONS: [process.env.JDK_JAVA_OPTIONS, javaOptions].filter(Boolean).join(" "),
  JVM_GC_ARGS: javaOptions
}

const relativeArgs = (args: readonly string[]): readonly string[] =>
  args.map((arg) => (arg.startsWith(scratch) ? relative(scratch, arg) : arg))

/** Runs one Quint command with its output shown, away from the repository so Apalache leaves no files in it. */
const quint = (args: readonly string[], label: string): boolean => {
  const command = `quint ${relativeArgs(args).join(" ")}`
  process.stdout.write(`\n== ${command}\n`)
  const result = spawnSync(quintBin, [...args], { cwd: scratch, env: quintEnv, stdio: "inherit" })
  const ok = result.status === 0
  if (!ok) {
    failures.push(`${label}: ${command}${result.error === undefined ? "" : ` (${result.error.message})`}`)
  }
  return ok
}

interface Declared {
  /** The main module declares a `const`, so it is a library that only a model instantiating it runs. */
  readonly library: boolean
  readonly names: ReadonlySet<string>
  readonly observations: readonly string[]
  readonly tests: boolean
}

/**
 * What the file's main module can see, from `quint parse`: the module defined in the file (the only one, else the one
 * named after it), with the names its own declarations and its `.*` imports and instances bring in. `tests` is true
 * only for a `run` the main module declares itself. Returns `undefined` when the file does not parse or has no main module.
 */
const declared = (path: string): Declared | undefined => {
  const out = join(scratch, `${basename(path)}.json`)
  const map = join(scratch, `${basename(path)}.map.json`)
  const parsed = spawnSync(quintBin, ["parse", path, "--out", out, "--source-map", map], {
    cwd: scratch,
    stdio: "ignore"
  })
  if (parsed.status !== 0) {
    return undefined
  }
  const ir = JSON.parse(readFileSync(out, "utf8")) as ParseOutput
  const sources = JSON.parse(readFileSync(map, "utf8")) as SourceMap
  const main = mainModule(ir, sources, path)
  if (main === undefined) {
    return undefined
  }
  const visible = visibleNames(ir, main)
  return {
    library: main.declarations.some((declaration) => declaration.kind === "const"),
    names: new Set(visible.keys()),
    observations: [...visible].filter(([, qualifier]) => qualifier === "observation").map(([name]) => name),
    tests: main.declarations.some((declaration) => declaration.qualifier === "run")
  }
}

interface Step {
  readonly args: readonly string[]
  readonly label: string
}

/** The steps the check runs for one model, from what its main module declares; `undefined` when there is no plan. */
const planFor = (model: string): readonly Step[] | undefined => {
  const label = relative(join(scratch, "quint"), model)
  const main = declared(model)
  if (main === undefined) {
    return undefined
  }
  const { library, names, observations, tests } = main
  const steps: Step[] = [{ args: ["typecheck", model], label }]
  if (tests) {
    steps.push({ args: ["test", model], label })
  }
  if (!library && names.has("init") && names.has("step")) {
    steps.push({ args: ["run", model, ...simulation], label })
    for (const name of observations) {
      steps.push({
        args: ["run", model, ...simulation, "--observation", name],
        label: `${label} observation ${name}`
      })
    }
    steps.push({ args: ["verify", "--backend", "tlc", model], label })
  }
  return steps
}

/** A tangled file's bytes and those of every tangled file it imports, transitively. */
const sourcesOf = (model: string, seen = new Map<string, string>()): Map<string, string> => {
  const text = readFileSync(model, "utf8")
  seen.set(relative(join(scratch, "quint"), model), text)
  for (const [, from] of text.matchAll(/\bfrom\s+"([^"]+)"/g)) {
    const path = resolve(dirname(model), from?.endsWith(".qnt") === true ? from : `${from ?? ""}.qnt`)
    if (existsSync(path) && !seen.has(relative(join(scratch, "quint"), path))) {
      sourcesOf(path, seen)
    }
  }
  return seen
}

const toolVersion = (command: string, args: readonly string[], pattern: RegExp, fallback: string): string => {
  const result = spawnSync(command, args, { encoding: "utf8" })
  return result.error === undefined ? (pattern.exec(`${result.stdout}${result.stderr}`)?.[1] ?? fallback) : fallback
}

/** Read once per run: the key changes when Quint or the Java major version does. */
const toolchain = {
  java: toolVersion("java", ["-version"], /version "(?:1\.)?(\d+)/, "none"),
  quint: toolVersion(quintBin, ["--version"], /(\S+)\s*$/, "unknown")
}

const passKey = (model: string, steps: readonly Step[]): string =>
  createHash("sha256")
    .update(
      JSON.stringify({
        sources: [...sourcesOf(model)].sort(([a], [b]) => a.localeCompare(b)),
        ...toolchain,
        commands: steps.map((step) => relativeArgs(step.args)),
        javaOptions
      })
    )
    .digest("hex")

const counts = { run: 0, skipped: 0 }

/** Checks one tangled model as one unit: skipped when a pass marker exists for its key, marked when every step passes. */
const checkModel = (model: string): void => {
  const label = relative(join(scratch, "quint"), model)
  const steps = planFor(model)
  if (steps === undefined) {
    counts.run += 1
    if (quint(["typecheck", model], label)) {
      failures.push(`${label}: no main module (several modules, none named ${basename(model, ".qnt")})`)
    }
    return
  }
  const key = passKey(model, steps)
  const marker = join(passes, key)
  if (!options.force && existsSync(marker)) {
    counts.skipped += 1
    process.stdout.write(`\n== skip ${label} (pass ${key.slice(0, 12)})\n`)
    return
  }
  counts.run += 1
  const before = failures.length
  for (const step of steps) {
    if (!quint(step.args, step.label) && step.args[0] === "typecheck") {
      return
    }
  }
  if (failures.length === before) {
    mkdirSync(passes, { recursive: true })
    writeFileSync(marker, "")
  }
}

const checkQuint = (): void => {
  const { models, rejected } = tangle(workspace, join(scratch, "quint"))
  failures.push(...rejected)
  const folder = (model: string): string => relative(join(scratch, "quint"), model).split(sep)[0] ?? ""
  const unknown = folders.filter((name) => !models.some((model) => folder(model) === name))
  failures.push(...unknown.map((name) => `${name}: no tangled Quint model in this spec folder`))
  models
    .filter((model) => folders.length === 0 || folders.includes(folder(model)))
    .forEach(checkModel)
  if (models.length === 0 && rejected.length === 0) {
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
process.stdout.write(`Quint models: ${String(counts.run)} run, ${String(counts.skipped)} skipped\n`)
process.exitCode = failures.length === 0 ? 0 : 1
