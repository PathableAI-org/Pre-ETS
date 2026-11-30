/** Reversibility from telemetry signals and attributes added in source files. */
import { type Axis, matchesAny, type PathFile, type RiskConfig } from "./paths.ts"

export interface TelemetryFile extends PathFile {
  readonly addedLines: readonly string[]
}

const firstMatch = (text: string, patterns: readonly string[]): string | undefined => {
  for (const pattern of patterns) {
    const found = new RegExp(pattern).exec(text)?.[0]
    if (found !== undefined) return found.trim()
  }
  return undefined
}

/** The reversibility floor the telemetry signals added by a change require. */
export const telemetryAxis = (files: readonly TelemetryFile[], config: RiskConfig["telemetry"]): Axis => {
  const reasons = files.flatMap((file) => {
    if (!matchesAny(file.path, config.paths)) return []
    const found = firstMatch(file.addedLines.join("\n"), config.patterns)
    return found === undefined ? [] : [`${file.path}: ${config.reason} (${found})`]
  })
  return { floor: reasons.length > 0 ? "R3" : "R1", reasons: [...new Set(reasons)].sort() }
}
