/** Reads the front matter of an orchestrate task file: the keys that settle which review roles run. */
import type { Role } from "./roles.ts"

export type RoleName = Role["role"]

export interface TaskInputs {
  readonly addedReviewers: readonly RoleName[]
  readonly noBehavior: boolean
  readonly requirements: readonly string[]
}

const roleNames: readonly RoleName[] = [
  "code-reviewer",
  "scope-reviewer",
  "security-reviewer",
  "architecture-reviewer",
  "ux-reviewer",
  "verifier"
]

const shortNames = ["code", "scope", "security", "architecture", "ux"]

const requirementPattern = /PREETS-[A-Z]+-\d+/g

const frontMatter = (text: string): ReadonlyMap<string, string> => {
  const lines = text.split(/\r?\n/)
  if (lines[0]?.trim() !== "---") throw new Error("task file: no front matter")
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---")
  if (end < 0) throw new Error("task file: front matter is not closed")
  const entries = lines.slice(1, end).flatMap((line): readonly (readonly [string, string])[] => {
    const match = /^([\w-]+):\s*(.*)$/.exec(line)
    return match?.[1] === undefined ? [] : [[match[1], (match[2] ?? "").trim()]]
  })
  return new Map(entries)
}

const required = (values: ReadonlyMap<string, string>, key: string): string => {
  const value = values.get(key)
  if (value === undefined) throw new Error(`task file: missing front matter key ${key}`)
  return value
}

/** The role a short or full reviewer name stands for; throws on an unknown name. */
const parseRoleName = (name: string): RoleName => {
  const full = shortNames.includes(name) ? `${name}-reviewer` : name
  const found = roleNames.find((role) => role === full)
  if (found === undefined) throw new Error(`task file: unknown reviewer name ${name}`)
  return found
}

export const parseTaskFile = (text: string): TaskInputs => {
  const values = frontMatter(text)
  const requirementsValue = required(values, "requirements")
  const requirements = requirementsValue === "none"
    ? []
    : [...new Set(requirementsValue.match(requirementPattern) ?? [])]
  if (requirementsValue !== "none" && requirements.length === 0) {
    throw new Error(`task file: requirements holds no requirement ID: ${requirementsValue}`)
  }
  const noBehaviorValue = required(values, "no-behavior")
  if (noBehaviorValue !== "yes" && noBehaviorValue !== "no") {
    throw new Error(`task file: no-behavior must be yes or no, not ${noBehaviorValue}`)
  }
  const addedValue = required(values, "added-reviewers")
  const names = addedValue === "none" ? [] : addedValue.split(/[\s,]+/).filter((name) => name !== "")
  const addedReviewers = [...new Set(names.map(parseRoleName))]
  const noBehavior = noBehaviorValue === "yes"
  if (noBehavior && addedReviewers.includes("verifier")) {
    throw new Error("task file: added-reviewers lists the verifier but no-behavior is yes; fix the file")
  }
  return { addedReviewers, noBehavior, requirements }
}
