/** Path rules: which files count, and the floor each axis takes from the paths a change touches. */
import { matchesGlob } from "node:path"

export interface Axis {
  readonly floor: string
  readonly reasons: readonly string[]
}

export interface PathFile {
  readonly path: string
  readonly previousPath?: string | undefined
}

export interface RiskConfig {
  readonly architecture: readonly Rule[]
  readonly blastRadius: readonly Rule[]
  readonly data: readonly Rule[]
  readonly entryPoints: readonly string[]
  readonly excluded: readonly string[]
  readonly guidance: readonly Rule[]
  readonly migrations: { readonly destructive: readonly string[]; readonly paths: readonly string[] }
  readonly reversibility: readonly Rule[]
  readonly security: readonly Rule[]
  readonly telemetry: {
    readonly paths: readonly string[]
    readonly patterns: readonly string[]
    readonly reason: string
  }
  readonly ui: readonly Rule[]
}

export interface Rule {
  readonly except?: readonly string[] | undefined
  readonly level?: string
  readonly paths: readonly string[]
  readonly reason: string
}

/** The levels of each axis, ordered low to high. */
export const axisLevels = {
  blastRadius: ["B1", "B2", "B3"],
  data: ["D0", "D1", "D2", "D3"],
  reversibility: ["R1", "R2", "R3"]
} as const satisfies Readonly<Record<string, readonly string[]>>

export const matchesAny = (path: string, globs: readonly string[]): boolean =>
  globs.some((glob) => matchesGlob(path, glob))

/** The first text matched by any pattern, with whitespace collapsed to single spaces. */
export const firstMatch = (text: string, patterns: readonly string[], flags: string): string | undefined => {
  for (const pattern of patterns) {
    const found = new RegExp(pattern, flags).exec(text)?.[0]
    if (found !== undefined) return found.replaceAll(/\s+/g, " ").trim()
  }
  return undefined
}

const pathsOf = (file: PathFile): readonly string[] =>
  file.previousPath === undefined ? [file.path] : [file.path, file.previousPath]

/** Files that are not entirely excluded. */
export const relevant = <T extends PathFile>(files: readonly T[], excluded: readonly string[]): readonly T[] =>
  files.filter((file) => !pathsOf(file).every((path) => matchesAny(path, excluded)))

const ruleMatches = (rule: Rule, path: string): boolean =>
  matchesAny(path, rule.paths) && !matchesAny(path, rule.except ?? [])

/** Every `<path>: <reason>` for a rule matching a path of a file, sorted and without duplicates. */
export const ruleReasons = (rules: readonly Rule[], files: readonly PathFile[]): readonly string[] =>
  [
    ...new Set(
      rules.flatMap((rule) =>
        files.flatMap((file) =>
          pathsOf(file).filter((path) => ruleMatches(rule, path)).map((path) => `${path}: ${rule.reason}`)
        )
      )
    )
  ].sort()

/** The highest level among matching rules (`levels` ordered low to high) with the reasons at that level. */
export const axisFloor = (
  rules: readonly Rule[],
  files: readonly PathFile[],
  levels: readonly string[]
): Axis => {
  const rank = (level: string): number => levels.indexOf(level)
  const matched = rules.flatMap((rule) =>
    rule.level === undefined || !files.some((file) => pathsOf(file).some((path) => ruleMatches(rule, path)))
      ? []
      : [rule.level]
  )
  const floor = matched.reduce((high, level) => rank(level) > rank(high) ? level : high, levels[0] ?? "")
  const atFloor = rules.filter((rule) => rule.level === floor)
  return { floor, reasons: matched.length === 0 ? [] : ruleReasons(atFloor, files) }
}

/** Raises an axis to `level` when it is higher, merging reasons at the resulting floor. */
export const raise = (axis: Axis, other: Axis, levels: readonly string[]): Axis => {
  const a = levels.indexOf(axis.floor)
  const b = levels.indexOf(other.floor)
  if (a > b) return axis
  if (b > a) return other
  return { floor: axis.floor, reasons: [...new Set([...axis.reasons, ...other.reasons])].sort() }
}
