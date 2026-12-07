/**
 * Reads Quint's `quint parse` output: which module is a file's main module and which names it can see unqualified.
 */
import { basename } from "node:path"

export interface Declaration {
  readonly defName?: string
  readonly id: number
  readonly kind: string
  readonly name?: string
  readonly protoName?: string
  readonly qualifiedName?: string
  readonly qualifier?: string
}

/** Name to its qualifier (`observation`, `run`, `val` ...), or its kind when it has none. */
export type Names = ReadonlyMap<string, string>

export interface ParseOutput {
  readonly modules: readonly QuintModule[]
}

export interface QuintModule {
  readonly declarations: readonly Declaration[]
  readonly id: number
  readonly name: string
}

export interface SourceMap {
  readonly map: Readonly<Record<string, readonly [number, ...unknown[]]>>
  readonly sourceIndex: Readonly<Record<string, string>>
}

/**
 * The module Quint runs for `file`: the only module defined in that file, else the module named after it. Modules that
 * came from imported files are left out, using the parser's source map. `undefined` when there is none.
 */
export const mainModule = (ir: ParseOutput, sources: SourceMap, file: string): QuintModule | undefined => {
  const own = ir.modules.filter((module) => sources.sourceIndex[String(sources.map[String(module.id)]?.[0])] === file)
  return own.length === 1 ? own[0] : own.find((module) => module.name === basename(file, ".qnt"))
}

const ownNames = (module: QuintModule): Names =>
  new Map(
    module.declarations.flatMap((declaration) =>
      declaration.name === undefined ? [] : [[declaration.name, declaration.qualifier ?? declaration.kind] as const]
    )
  )

/** The names one import, instance or export declaration brings from its proto module. */
const brought = (ir: ParseOutput, declaration: Declaration, from: ReadonlySet<number>): Names => {
  const proto = ir.modules.find((candidate) => candidate.name === declaration.protoName)
  if (declaration.qualifiedName !== undefined || proto === undefined || from.has(proto.id)) {
    return new Map()
  }
  const theirs = [...visibleNames(ir, proto, true, from)]
  // An unqualified instance (`import M(N = 3).*`) brings every name. An import or export brings `*` or the one name it
  // lists; a bare `import M` or `export M` brings names only as `M::name`.
  const all = declaration.kind === "instance" || declaration.defName === "*"
  return new Map(theirs.filter(([name]) => all || name === declaration.defName))
}

/**
 * The names `module` makes visible unqualified: its own, plus what its unqualified imports and instances bring in.
 * An imported module brings only its own names and what it exports, as Quint does, not what it imports.
 */
export const visibleNames = (
  ir: ParseOutput,
  module: QuintModule,
  imported = false,
  seen: ReadonlySet<number> = new Set()
): Names => {
  const brings = imported ? ["export"] : ["import", "instance"]
  const from = new Set([...seen, module.id])
  return new Map([
    ...ownNames(module),
    ...module.declarations.filter((declaration) => brings.includes(declaration.kind)).flatMap((declaration) => [
      ...brought(ir, declaration, from)
    ])
  ])
}
