import { existsSync, readFileSync } from "node:fs"

export interface Settings {
  readonly maxSamples: number
  readonly maxSteps: number
  readonly seed: string
  readonly tlc: object | undefined
  readonly verifyTimeoutSeconds: number
}

const defaultSettings: Settings = {
  maxSamples: 10000,
  maxSteps: 20,
  seed: "0x1",
  tlc: undefined,
  verifyTimeoutSeconds: 300
}

const knownKeys = new Set(Object.keys(defaultSettings))

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Reads `<entry without .qnt>.check.json`. Returns the settings, or an error message for an unknown key or bad shape. */
export const readSettings = (entry: string): Settings | string => {
  const path = entry.replace(/\.qnt$/, ".check.json")
  if (!existsSync(path)) {
    return defaultSettings
  }
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"))
  if (!isRecord(parsed)) {
    return "sidecar must be a JSON object"
  }
  const unknown = Object.keys(parsed).filter((key) => !knownKeys.has(key))
  if (unknown.length > 0) {
    return `unknown sidecar key ${unknown.join(", ")}`
  }
  return { ...defaultSettings, ...parsed }
}
