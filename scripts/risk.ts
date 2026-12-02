/**
 * Risk classification of a change: the floor of each risk axis, the regulatory attribute, and the review roles the
 * change requires. `classifyRisk` is pure; `readChangeSet` and `readRequirements` read committed content only.
 * The `classify` package script runs it (scripts/classify.ts).
 */
import { readFileSync } from "node:fs"
import { basename, join, matchesGlob } from "node:path"

import type { TaskFileInputs } from "./risk/task-file.ts"

import { addedLines, blobsAt, changedFiles, mergeBase, readAtSha, resolveSha } from "./git-access.ts"
import { migrationAxis } from "./risk/migrations.ts"
import { type Axis, axisFloor, axisLevels, raise, relevant, type RiskConfig } from "./risk/paths.ts"
import { parseRequirement, regulatoryLabel, type Requirement } from "./risk/requirements.ts"
import { requiredRoles, type Role } from "./risk/roles.ts"
import { type Adjustments, type AxisValues, finalValues, type RaisedValues, selectRoles } from "./risk/selection.ts"
import { telemetryAxis } from "./risk/telemetry.ts"

export { resolveInputs } from "./risk/selection.ts"
export { parseTaskFile } from "./risk/task-file.ts"
export type { Adjustments, Axis, RiskConfig, Role }
export type { Requirement }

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
  readonly task?: TaskFileInputs | undefined
  readonly values?: AxisValues
}

const defaultConfigPath = join(import.meta.dirname, "risk", "risk-paths.json")
const configKeys = [
  "excluded",
  "blastRadius",
  "data",
  "reversibility",
  "migrations",
  "security",
  "architecture",
  "guidance",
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

/** The content signals only a diff shows, which a prediction from paths cannot name. */
const notPredicted: readonly string[] = [
  "telemetry attributes in added lines",
  "destructive migration statements",
  "new dependencies",
  "new entry-point exports"
]

export interface Prediction {
  readonly changes: ChangeSet
  /** The expanded paths, sorted and unique. */
  readonly files: readonly string[]
  /** The patterns that matched no tracked file and were taken as new files, in the order given, unique. */
  readonly newFiles: readonly string[]
}

const trackedEntry = (path: string): ChangedFile => ({ addedLines: [], path, status: "M" })

const expandPattern = (tracked: readonly string[], pattern: string): readonly ChangedFile[] => {
  const directory = `${pattern.replace(/\/$/, "")}/`
  const matched = tracked.filter((path) => matchesGlob(path, pattern) || path.startsWith(directory))
  return matched.length === 0 ? [{ addedLines: [], path: pattern, status: "A" }] : matched.map(trackedEntry)
}

/**
 * The change set the `patterns` predict at `head`: a tracked file a pattern matches is modified with no added lines, and
 * a pattern that names a tracked directory matches every file under it, and a pattern that matches none is one added
 * file at that path.
 */
export const predictChangeSet = (
  cwd: string,
  head: string,
  patterns: readonly string[]
): Prediction => {
  const headSha = resolveSha(cwd, head)
  const tracked = blobsAt(cwd, headSha, ".").map((blob) => blob.path)
  const expanded = patterns.map((pattern) => expandPattern(tracked, pattern))
  const entries = new Map(expanded.flat().map((file) => [file.path, file]))
  const newFiles = [
    ...new Set(expanded.flatMap((matches) => matches.filter((file) => file.status === "A").map((file) => file.path)))
  ]
  const files = [...entries.keys()].sort()
  const changed = files.flatMap((path) => entries.get(path) ?? [])
  return { changes: { base: "", files: changed, head: headSha }, files, newFiles }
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
    axisFloor(config.reversibility, files, axisLevels.reversibility),
    raise(migrationAxis(files, config.migrations), telemetryAxis(files, config.telemetry), axisLevels.reversibility),
    axisLevels.reversibility
  )
  const blastRadius = axisFloor(config.blastRadius, files, axisLevels.blastRadius)
  const data = axisFloor(config.data, files, axisLevels.data)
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

/** The classification of a prediction: today's output without `base`, plus `paths`, `files`, `newFiles` and `notPredicted`. */
export const formatPrediction = (
  classification: Classification,
  paths: readonly string[],
  files: readonly string[],
  newFiles: readonly string[]
): string => {
  const { base: _base, ...rest } = classification
  return `${JSON.stringify({ ...rest, files, newFiles, notPredicted, paths }, null, 2)}\n`
}

export const formatClassification = (classification: Classification): string =>
  `${JSON.stringify(classification, null, 2)}\n`
