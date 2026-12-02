/** Reads the front matter of an orchestrate task file: the keys that settle which review roles run. */
import { type Role, roleOrder } from "./roles.ts"

export type ReviewerName = Exclude<Role["role"], "checker">

const reviewerOrder: readonly ReviewerName[] = roleOrder.filter((role): role is ReviewerName => role !== "checker")

export interface TaskInputs {
  readonly addedReviewers: readonly ReviewerName[]
  readonly noBehavior: boolean
  readonly requirements: readonly string[]
}

const shortNames = ["code", "scope", "security", "architecture", "ux"]

const requirementPattern = /^PREETS-[A-Z]+-\d+$/

/** Every `PREETS-` occurrence in the value, wrapped or not, with its trailing punctuation trimmed. */
const requirementTokens = (value: string): readonly string[] =>
  Array.from(value.matchAll(/PREETS-[^\s,;()[\]`"'*]*/g), (match) => match[0].replace(/[.:)\]`"'*]+$/, ""))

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
const parseRoleName = (name: string): ReviewerName => {
  const full = shortNames.includes(name) ? `${name}-reviewer` : name
  const found = reviewerOrder.find((role) => role === full)
  if (found === undefined) throw new Error(`task file: unknown reviewer name ${name}`)
  return found
}

/** The task inputs with the path of the file they were read from. */
export type TaskFileInputs = TaskInputs & { readonly path: string }

export const parseTaskFile = (text: string): TaskInputs => {
  const values = frontMatter(text)
  const requirementsValue = required(values, "requirements")
  const tokens = requirementsValue === "none" ? [] : requirementTokens(requirementsValue)
  const malformed = tokens.find((token) => !requirementPattern.test(token))
  if (malformed !== undefined) throw new Error(`task file: malformed requirement ID ${malformed}`)
  const requirements = [...new Set(tokens)]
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
