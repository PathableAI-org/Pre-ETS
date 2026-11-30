/** Reversibility from migration files. The repository has no down-path mechanism, so every migration is R3. */
import { type Axis, firstMatch, matchesAny, type PathFile, type RiskConfig } from "./paths.ts"

export interface MigrationFile extends PathFile {
  readonly addedLines: readonly string[]
  readonly status: "A" | "D" | "M" | "R"
}

const reasonFor = (file: MigrationFile, config: RiskConfig["migrations"]): string => {
  if (file.status === "D" || file.status === "R") {
    return `${file.previousPath ?? file.path}: migration removed or renamed`
  }
  const destructive = firstMatch(file.addedLines.join("\n"), config.destructive, "i")
  return destructive === undefined
    ? `${file.path}: migration without a down path (the repository has none)`
    : `${file.path}: destructive migration (${destructive})`
}

/** The reversibility floor the migration files of a change require. */
export const migrationAxis = (files: readonly MigrationFile[], config: RiskConfig["migrations"]): Axis => {
  const reasons = files.filter((file) =>
    matchesAny(file.path, config.paths) ||
    (file.previousPath !== undefined && matchesAny(file.previousPath, config.paths))
  ).map((file) => reasonFor(file, config))
  return { floor: reasons.length > 0 ? "R3" : "R1", reasons: [...new Set(reasons)].sort() }
}
