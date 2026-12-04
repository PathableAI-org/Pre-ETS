import { relative } from "node:path"

/** One gate outcome. A result without a detail passed. */
export interface GateResult {
  readonly detail: string | undefined
  readonly gate: string
  readonly path: string
}

export const pass = (gate: string, path: string): GateResult => ({ detail: undefined, gate, path })

export const fail = (gate: string, path: string, detail: string): GateResult => ({ detail, gate, path })

export const isFailure = (result: GateResult): boolean => result.detail !== undefined

/** Prints `PASS <gate> <path>` or `FAIL <gate> <path>: <detail>` with the path relative to the repository root. */
export const formatResult = (repoRoot: string, result: GateResult): string => {
  const path = relative(repoRoot, result.path)
  if (result.detail === undefined) {
    return `PASS ${result.gate} ${path}`
  }
  return `FAIL ${result.gate} ${path}: ${result.detail.replaceAll(/\s+/g, " ").trim()}`
}
