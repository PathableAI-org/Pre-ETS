/** Reversibility from telemetry signals and attributes added in source files. */
import { type Axis, firstMatch, matchesAny, type PathFile, type RiskConfig } from "./paths.ts"

export interface TelemetryFile extends PathFile {
  readonly addedLines: readonly string[]
}

/** The reversibility floor the telemetry signals added by a change require. */
export const telemetryAxis = (files: readonly TelemetryFile[], config: RiskConfig["telemetry"]): Axis => {
  const reasons = files.flatMap((file) => {
    if (!matchesAny(file.path, config.paths)) return []
    const found = firstMatch(
      file.addedLines.filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line)).join("\n"),
      config.patterns,
      ""
    )
    return found === undefined ? [] : [`${file.path}: ${config.reason} (${found})`]
  })
  return { floor: reasons.length > 0 ? "R3" : "R1", reasons: [...new Set(reasons)].sort() }
}
