/**
 * Risk classification of a change: the floor of each risk axis, the regulatory attribute, and the review roles the
 * change requires. `classifyRisk` is pure; `readChangeSet` and `readRequirements` read committed content only.
 * The `classify` package script runs it (scripts/classify.ts).
 */
import { readFileSync } from "node:fs"
import { basename, join } from "node:path"

import type { TaskInputs } from "./risk/task-file.ts"

import { addedLines, blobsAt, changedFiles, mergeBase, readAtSha, resolveSha } from "./git-access.ts"
import { migrationAxis } from "./risk/migrations.ts"
import { type Axis, axisFloor, raise, relevant, type RiskConfig } from "./risk/paths.ts"
import { parseRequirement, regulatoryLabel, type Requirement } from "./risk/requirements.ts"
import { requiredRoles, type Role } from "./risk/roles.ts"
import { finalValues, type RaisedValues, selectRoles } from "./risk/selection.ts"
import { telemetryAxis } from "./risk/telemetry.ts"

export type { Axis, RiskConfig, Role }
export type { Requirement }

/** Inputs beyond the changed files: raised values, and the task file read from `task.path`. */
export interface Adjustments {
  readonly raised?: RaisedValues | undefined
  readonly task?: (TaskInputs & { readonly path: string }) | undefined
}

export interface ChangedFile {
  readonly addedLines: readonly string[]
  /** For a `package.json` or an entry point: its content at the head revision. */
  readonly after?: string | undefined
  /** For a `package.json` or an entry point: its content at the merge base of base and head. */
  readonly before?: string | undefined
  readonly path: string
  readonly previousPath?: string | undefined
  readonly status: "A" | "D" | "M" | "R"
}

export interface ChangeSet {
  readonly base: string
  readonly files: readonly ChangedFile[]
  readonly head: string
}

export interface Classification {
  readonly base: string
  readonly blastRadius: Axis
  readonly data: Axis
  readonly head: string
  /** Only with a task file or raised values: the raised values as given, the removed roles, the task and final values. */
  readonly raised?: RaisedValues | undefined
  readonly regulatory: string
  readonly removed?: readonly Role[] | undefined
  readonly required: readonly Role[]
  readonly reversibility: Axis
  readonly task?: (TaskInputs & { readonly path: string }) | undefined
  readonly values?: { readonly blastRadius: string; readonly data: string; readonly reversibility: string }
}

const defaultConfigPath = join(import.meta.dirname, "risk", "risk-paths.json")
const configKeys = [
  "excluded",
  "blastRadius",
  "data",
  "reversibility",
  "migrations",
  "security",
  "ui",
  "telemetry",
  "entryPoints"
] as const

export const loadRiskConfig = (path = defaultConfigPath): RiskConfig => {
  const parsed = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>
  for (const key of configKeys) {
    if (parsed[key] === undefined) throw new Error(`${path}: missing top-level key ${key}`)
  }
  return parsed as unknown as RiskConfig
}

export const readChangeSet = (cwd: string, base: string, head: string, config: RiskConfig): ChangeSet => {
  const baseSha = resolveSha(cwd, base)
  const headSha = resolveSha(cwd, head)
  const forkSha = mergeBase(cwd, baseSha, headSha)
  const files = changedFiles(cwd, baseSha, headSha).map((file): ChangedFile => {
    const lines = file.status === "D" ? [] : addedLines(cwd, baseSha, headSha, file.path)
    if (basename(file.path) !== "package.json" && !config.entryPoints.includes(file.path)) {
      return { ...file, addedLines: lines }
    }
    return {
      ...file,
      addedLines: lines,
      after: file.status === "D" ? undefined : readAtSha(cwd, headSha, file.path),
      before: file.status === "A" ? undefined : readAtSha(cwd, forkSha, file.previousPath ?? file.path)
    }
  })
  return { base: baseSha, files, head: headSha }
}

/** The requirements `ids` name, read from `docs/requirements` at `head`. Throws naming every ID not found. */
export const readRequirements = (cwd: string, head: string, ids: readonly string[]): readonly Requirement[] => {
  const blobs = blobsAt(cwd, resolveSha(cwd, head), "docs/requirements")
  const found = ids.map((id) => ({ blob: blobs.find((candidate) => basename(candidate.path) === `${id}.md`), id }))
  const missing = found.filter((entry) => entry.blob === undefined).map((entry) => entry.id)
  if (missing.length > 0) throw new Error(`Unknown requirement ID: ${missing.join(", ")}`)
  return found.map(({ blob, id }) => parseRequirement(readAtSha(cwd, head, blob?.path ?? "") ?? "", id))
}

export const classifyRisk = (
  changes: ChangeSet,
  config: RiskConfig,
  requirements: readonly Requirement[],
  adjustments?: Adjustments
): Classification => {
  const files = relevant(changes.files, config.excluded)
  const reversibility = raise(
    axisFloor(config.reversibility, files, ["R1", "R2", "R3"]),
    raise(migrationAxis(files, config.migrations), telemetryAxis(files, config.telemetry), ["R1", "R2", "R3"]),
    ["R1", "R2", "R3"]
  )
  const blastRadius = axisFloor(config.blastRadius, files, ["B1", "B2", "B3"])
  const data = axisFloor(config.data, files, ["D0", "D1", "D2", "D3"])
  const regulatory = regulatoryLabel(requirements)
  const base = { base: changes.base, blastRadius, data, head: changes.head, regulatory }
  if (adjustments?.task === undefined && adjustments?.raised === undefined) {
    const required = requiredRoles(files, config, {
      blastRadius: blastRadius.floor,
      data: data.floor,
      regulatory,
      reversibility: reversibility.floor
    })
    return { ...base, required, reversibility }
  }
  const floors = { blastRadius, data, reversibility }
  const values = finalValues(floors, adjustments.raised ?? {})
  const { removed, required } = selectRoles(
    requiredRoles(files, config, { ...values, regulatory }),
    floors,
    values,
    adjustments.task
  )
  return {
    ...base,
    raised: adjustments.raised,
    removed: adjustments.task === undefined ? undefined : removed,
    required,
    reversibility,
    task: adjustments.task,
    values
  }
}

export const formatClassification = (classification: Classification): string =>
  `${JSON.stringify(classification, null, 2)}\n`
