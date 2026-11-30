/** Reversibility from migration files. */
import { basename, dirname } from "node:path"

import { type Axis, matchesAny, type PathFile, type RiskConfig } from "./paths.ts"

export interface MigrationFile extends PathFile {
  readonly addedLines: readonly string[]
  readonly status: "A" | "D" | "M" | "R"
}

const destructiveMatch = (lines: readonly string[], patterns: readonly string[]): string | undefined => {
  const expressions = patterns.map((pattern) => new RegExp(pattern, "i"))
  for (const line of lines) {
    for (const expression of expressions) {
      const found = expression.exec(line)?.[0]
      if (found !== undefined) return found.trim()
    }
  }
  return undefined
}

const hasDownPath = (file: MigrationFile, headPaths: readonly string[]): boolean => {
  const version = /^V(.*?)__/.exec(basename(file.path))?.[1] ?? ""
  const directory = dirname(file.path)
  return headPaths.some((path) =>
    dirname(path) === directory && basename(path).startsWith(`U${version}__`) && path.endsWith(".sql")
  )
}

const reasonFor = (
  file: MigrationFile,
  config: RiskConfig["migrations"],
  headPaths: readonly string[]
): { readonly level: "R2" | "R3"; readonly reason: string } => {
  if (file.status === "D" || file.status === "R") {
    return { level: "R3", reason: `${file.previousPath ?? file.path}: migration removed or renamed` }
  }
  const destructive = destructiveMatch(file.addedLines, config.destructive)
  if (destructive !== undefined) {
    return { level: "R3", reason: `${file.path}: destructive migration (${destructive})` }
  }
  if (!hasDownPath(file, headPaths)) {
    const version = /^V(.*?)__/.exec(basename(file.path))?.[1] ?? ""
    return { level: "R3", reason: `${file.path}: migration without a down path (no U${version}__*.sql)` }
  }
  return { level: "R2", reason: `${file.path}: migration with a down path` }
}

/** The reversibility floor the migration files of a change require. */
export const migrationAxis = (
  files: readonly MigrationFile[],
  config: RiskConfig["migrations"],
  headPaths: readonly string[]
): Axis => {
  const found = files.filter((file) =>
    matchesAny(file.path, config.paths) ||
    (file.previousPath !== undefined && matchesAny(file.previousPath, config.paths))
  )
    .map((file) => reasonFor(file, config, headPaths))
  const floor = found.some((item) => item.level === "R3") ? "R3" : found.length > 0 ? "R2" : "R1"
  return {
    floor,
    reasons: [...new Set(found.filter((item) => item.level === floor).map((item) => item.reason))].sort()
  }
}
