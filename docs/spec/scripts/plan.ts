/**
 * Plans the Quint commands for every model under a root folder. It reads what each file declares from Quint's own
 * parser output, never from the file's text or path, and runs nothing but `quint parse`.
 */
import { spawnSync } from "node:child_process"
import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"

/** A fixed seed and fixed bounds, so a simulation result can be reproduced. */
export const simulation = ["--seed", "0x1", "--max-samples", "10000", "--max-steps", "20"]

export interface Plan {
  /** The Quint arguments to run, with absolute file paths. */
  readonly commands: readonly (readonly string[])[]
  /** Every model file, relative to the root and sorted. */
  readonly files: readonly string[]
  /** Coverage problems; any finding fails the check. */
  readonly findings: readonly string[]
}

interface Declaration {
  readonly defName?: string
  readonly fromSource?: string
  readonly id?: number
  readonly kind: string
  readonly name?: string
  readonly protoName?: string
  readonly qualifiedName?: string
  readonly qualifier?: string
  /** Where the declaration starts in its file, from the source map. */
  readonly start?: number | undefined
}

interface Parsed {
  /** Absolute paths of the files this file imports, instantiates or exports from. */
  readonly imports: ReadonlySet<string>
  readonly modules: readonly ParsedModule[]
}

interface ParsedModule {
  readonly declarations: readonly Declaration[]
  readonly file: string
  readonly name: string
}

interface ParseOutput {
  readonly modules: readonly {
    readonly declarations: readonly Declaration[]
    readonly id: number
    readonly name: string
  }[]
}

interface SourceMap {
  readonly map: Readonly<Record<string, readonly [number, { readonly index: number }?, ...unknown[]]>>
  readonly sourceIndex: Readonly<Record<string, string>>
}

/** The Quint binary this workspace pins. */
export const quintBin = join(import.meta.dirname, "../node_modules/.bin/quint")

const resolveSource = (from: string, source: string): string =>
  resolve(dirname(from), source.endsWith(".qnt") ? source : `${source}.qnt`)

const parse = (path: string, scratch: string): Parsed | undefined => {
  const out = join(scratch, "ir.json")
  const sourceMap = join(scratch, "map.json")
  const result = spawnSync(quintBin, ["parse", path, "--out", out, "--source-map", sourceMap], {
    cwd: tmpdir(),
    stdio: "ignore"
  })
  if (result.status !== 0) {
    return undefined
  }
  const ir = JSON.parse(readFileSync(out, "utf8")) as ParseOutput
  const map = JSON.parse(readFileSync(sourceMap, "utf8")) as SourceMap
  const modules = ir.modules.map((module) => {
    const entry = map.map[String(module.id)]
    const file = entry === undefined ? undefined : map.sourceIndex[String(entry[0])]
    return {
      declarations: module.declarations.map((declaration) => ({
        ...declaration,
        start: map.map[String(declaration.id)]?.[1]?.index
      })),
      file: file ?? path,
      name: module.name
    }
  })
  const own = modules.filter((module) => module.file === path)
  const imports = new Set(
    own.flatMap((module) =>
      module.declarations.flatMap((declaration) =>
        declaration.fromSource === undefined ? [] : [resolveSource(path, declaration.fromSource)]
      )
    )
  )
  return { imports, modules }
}

/** The names a module makes available to an importer: its own declarations plus what it re-exports. */
const exportedNames = (
  modules: readonly ParsedModule[],
  module: ParsedModule,
  seen: Set<ParsedModule>
): Declaration[] => {
  if (seen.has(module)) {
    return []
  }
  seen.add(module)
  return module.declarations.flatMap((declaration) => {
    if (declaration.kind === "export") {
      const proto = protoOf(modules, module, declaration)
      if (proto === undefined || declaration.qualifiedName !== undefined) {
        return []
      }
      return namesFrom(modules, proto, declaration, seen)
    }
    return declaration.name === undefined || ["assume", "import", "instance"].includes(declaration.kind)
      ? []
      : [declaration]
  })
}

const protoOf = (
  modules: readonly ParsedModule[],
  from: ParsedModule,
  declaration: Declaration
): ParsedModule | undefined => {
  const file = declaration.fromSource === undefined ? from.file : resolveSource(from.file, declaration.fromSource)
  return modules.find((module) => module.file === file && module.name === declaration.protoName)
}

const namesFrom = (
  modules: readonly ParsedModule[],
  proto: ParsedModule,
  declaration: Declaration,
  seen: Set<ParsedModule>
): Declaration[] => {
  const names = exportedNames(modules, proto, seen)
  return declaration.kind === "instance" || declaration.defName === undefined || declaration.defName === "*"
    ? names
    : names.filter((name) => name.name === declaration.defName)
}

/** The declarations visible unqualified in a module, in order, with unqualified imports expanded in place. */
const scope = (modules: readonly ParsedModule[], main: ParsedModule): readonly Declaration[] =>
  main.declarations.flatMap((declaration) => {
    if (declaration.kind === "import" || declaration.kind === "instance") {
      const proto = declaration.qualifiedName === undefined ? protoOf(modules, main, declaration) : undefined
      return proto === undefined ? [] : namesFrom(modules, proto, declaration, new Set())
    }
    return declaration.name === undefined || declaration.kind === "export" ? [] : [declaration]
  })

/** Quint's default main module: the only module of the file, else the one named after the file. */
const mainModule = (own: readonly ParsedModule[], path: string): ParsedModule | undefined =>
  own.length === 1 ? own[0] : own.find((module) => module.name === basename(path, ".qnt"))

interface Classified {
  readonly imports: ReadonlySet<string>
  readonly observations: readonly string[]
  readonly path: string
  readonly runnable: boolean
  readonly stateful: boolean
  readonly test: boolean
}

const classify = (path: string, parsed: Parsed): Classified => {
  const own = parsed.modules.filter((module) => module.file === path)
  const ownDeclarations = own.flatMap((module) => module.declarations)
  const main = mainModule(own, path)
  const visible = main === undefined ? [] : scope(parsed.modules, main)
  const has = (name: string): boolean => visible.some((declaration) => declaration.name === name)
  return {
    imports: parsed.imports,
    // Quint lists declarations in dependency order; the observations run in the order the text declares them.
    observations: [...visible.filter((declaration) => declaration.qualifier === "observation")].sort((a, b) =>
      (a.start ?? 0) - (b.start ?? 0)
    ).map((declaration) => declaration.name ?? ""),
    path,
    runnable: main !== undefined && has("init") && has("step") &&
      !main.declarations.some((declaration) => declaration.kind === "const"),
    stateful: ownDeclarations.some((declaration) => declaration.kind === "var"),
    test: ownDeclarations.some(
      (declaration) => declaration.qualifier === "run" && declaration.name?.endsWith("Test") === true
    )
  }
}

const commandsFor = (file: Classified): readonly (readonly string[])[] => [
  ["typecheck", file.path],
  ...(file.runnable
    ? [
      ["run", file.path, ...simulation],
      ...file.observations.map((name) => ["run", file.path, ...simulation, "--observation", name])
    ]
    : []),
  ...(file.test ? [["test", file.path]] : []),
  ...(file.runnable
    // Invariants on every reachable state; TLC does not look for deadlocks when Quint starts it.
    ? [["verify", "--backend", "tlc", file.path], ["verify", file.path]]
    : [])
]

/** Every model file under `root`, relative to it and sorted. */
const modelFiles = (root: string): readonly string[] =>
  globSync("**/*.qnt", { cwd: root, exclude: ["**/node_modules/**", "test/fixtures/**"] }).sort()

/** Classifies each model under `root` from Quint's parser output and returns the commands and coverage findings. */
export const plan = (root: string): Plan => {
  const files = modelFiles(root)
  const scratch = mkdtempSync(join(tmpdir(), "quint-plan-"))
  try {
    const parsed = files.map((file) => {
      const path = resolve(root, file)
      const result = parse(path, scratch)
      return { classified: result === undefined ? undefined : classify(path, result), file, path, result }
    })
    const classified = parsed.flatMap((entry) => entry.classified === undefined ? [] : [entry.classified])
    const byPath = new Map(classified.map((file) => [file.path, file]))
    const reached = new Set<string>()
    const visit = (path: string): void => {
      if (reached.has(path)) {
        return
      }
      reached.add(path)
      for (const next of byPath.get(path)?.imports ?? []) {
        visit(next)
      }
    }
    classified.filter((file) => file.runnable).forEach((file) => {
      visit(file.path)
    })
    const findings = parsed.flatMap((entry) => {
      if (entry.classified === undefined) {
        return [`${entry.file}: quint parse failed`]
      }
      if (entry.classified.runnable) {
        return []
      }
      return [
        ...(entry.classified.stateful ? [`${entry.file}: declares a var but has no runnable main module`] : []),
        ...(reached.has(entry.path) ? [] : [`${entry.file}: neither runnable nor imported by a runnable file`])
      ]
    })
    return {
      commands: parsed.flatMap((entry) => commandsFor(entry.classified ?? classifyFailed(entry.path))),
      files,
      findings
    }
  } finally {
    rmSync(scratch, { force: true, recursive: true })
  }
}

const classifyFailed = (path: string): Classified => ({
  imports: new Set(),
  observations: [],
  path,
  runnable: false,
  stateful: false,
  test: false
})
