/** The final list of roles to start: the floors' roles, adjusted by raised values and the task file. */
import type { Axis } from "./paths.ts"
import type { Role } from "./roles.ts"

import { parseTaskFile, type TaskInputs } from "./task-file.ts"

export type AxisFloors = Readonly<Record<AxisKey, Axis>>

export type AxisKey = keyof RaisedValues

export type AxisValues = Readonly<Record<AxisKey, string>>
export interface RaisedValues {
  readonly blastRadius?: string
  readonly data?: string
  readonly reversibility?: string
}
export interface Selection {
  readonly removed: readonly Role[]
  readonly required: readonly Role[]
}

const axes: readonly { readonly key: AxisKey; readonly label: string; readonly levels: readonly string[] }[] = [
  { key: "reversibility", label: "reversibility", levels: ["R1", "R2", "R3"] },
  { key: "blastRadius", label: "blast radius", levels: ["B1", "B2", "B3"] },
  { key: "data", label: "data", levels: ["D0", "D1", "D2", "D3"] }
]

const prefixes: Readonly<Record<string, AxisKey>> = { B: "blastRadius", D: "data", R: "reversibility" }

/** Parses `--raise` values (each possibly comma-separated); throws on an unknown value or two for one axis. */
const parseRaises = (inputs: readonly string[]): RaisedValues => {
  const result: Partial<Record<AxisKey, string>> = {}
  for (const value of inputs.flatMap((input) => input.split(",")).map((item) => item.trim()).filter(Boolean)) {
    const key = prefixes[value.slice(0, 1)]
    const axis = axes.find((candidate) => candidate.key === key)
    if (!axis?.levels.includes(value)) {
      throw new Error(`Unknown raised value ${value}; expected one of R1-R3, B1-B3, D0-D3`)
    }
    if (key === undefined) throw new Error(`Unknown raised value ${value}`)
    if (result[key] !== undefined) throw new Error(`Two raised values for ${axis.label}: ${result[key]} and ${value}`)
    result[key] = value
  }
  return result
}

/** Final axis values: the floor, or the raised value; throws when a raise is below its floor. */
export const finalValues = (floors: AxisFloors, raised: RaisedValues): AxisValues => {
  const pick = (key: AxisKey): string => {
    const floor = floors[key].floor
    const value = raised[key]
    if (value === undefined) return floor
    const levels = axes.find((axis) => axis.key === key)?.levels ?? []
    if (levels.indexOf(value) < levels.indexOf(floor)) {
      throw new Error(`Raised value ${value} is below the ${floor} floor; nobody lowers a value below its floor`)
    }
    return value
  }
  return { blastRadius: pick("blastRadius"), data: pick("data"), reversibility: pick("reversibility") }
}

/** Marks the reasons that come from a raised value. */
const markRaised = (roles: readonly Role[], floors: AxisFloors, values: AxisValues): readonly Role[] => {
  const marks = new Map<string, string>(
    axes.filter((axis) => values[axis.key] !== floors[axis.key].floor).map((axis) =>
      [
        `${axis.label} ${values[axis.key]}`,
        `${axis.label} ${values[axis.key]} (raised above floor ${floors[axis.key].floor})`
      ] as [string, string]
    )
  )
  return roles.map((role) => ({
    reasons: [...new Set(role.reasons.map((reason) => marks.get(reason) ?? reason))].sort(),
    role: role.role
  }))
}

const order: readonly Role["role"][] = [
  "code-reviewer",
  "scope-reviewer",
  "security-reviewer",
  "architecture-reviewer",
  "ux-reviewer",
  "verifier"
]

/** Applies the task file's adjustments to the roles computed on the final values. */
export const selectRoles = (
  computed: readonly Role[],
  floors: AxisFloors,
  values: AxisValues,
  task: TaskInputs | undefined
): Selection => {
  const marked = markRaised(computed, floors, values)
  if (task === undefined) return { removed: [], required: marked }
  const added = task.addedReviewers.map((role): Role => ({ reasons: ["task file: added-reviewers"], role }))
  const merged = order.flatMap((name): readonly Role[] => {
    const parts = [...marked, ...added].filter((role) => role.role === name)
    return parts.length === 0
      ? []
      : [{ reasons: [...new Set(parts.flatMap((part) => part.reasons))].sort(), role: name }]
  })
  if (!task.noBehavior) return { removed: [], required: merged }
  const verifier = merged.find((role) => role.role === "verifier")
  return {
    removed: verifier === undefined
      ? []
      : [{ reasons: [...verifier.reasons, "task file: no-behavior: yes"].sort(), role: "verifier" }],
    required: merged.filter((role) => role.role !== "verifier")
  }
}

export interface ClassifyInputs {
  readonly adjustments: {
    readonly raised: RaisedValues | undefined
    readonly task: (TaskInputs & { readonly path: string }) | undefined
  }
  readonly ids: readonly string[]
}

/** Settles the requirement IDs and adjustments from the options; throws on `--task` with `--requirements`, or a bad file. */
export const resolveInputs = (
  options: { readonly ids: readonly string[]; readonly raises: readonly string[]; readonly task: string | undefined },
  readText: (path: string) => string
): ClassifyInputs => {
  const { ids, raises, task } = options
  if (task !== undefined && ids.length > 0) {
    throw new Error("--task and --requirements together: requirements come from the task file")
  }
  const taskInputs = task === undefined ? undefined : { ...parseTaskFile(readText(task)), path: task }
  const raised = raises.length === 0 ? undefined : parseRaises(raises)
  return { adjustments: { raised, task: taskInputs }, ids: taskInputs?.requirements ?? ids }
}
