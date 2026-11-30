/** Requirement frontmatter and the regulatory label for a change. */

export interface Requirement {
  readonly classifications: readonly string[]
  readonly id: string
}

const qualifyingAreas = new Set(["HIPAA", "SECURITY", "SESSION", "TENANT"])
const qualifyingClassifications = ["Regulatory", "Security"]

/** Reads `id` and the `classifications` list from a requirement's frontmatter; `expectedId` is its filename's ID. */
export const parseRequirement = (text: string, expectedId: string): Requirement => {
  const rows = text.split("\n")
  if (rows[0]?.trim() !== "---") throw new Error(`${expectedId}: missing frontmatter`)
  const end = rows.findIndex((row, index) => index > 0 && row.trim() === "---")
  if (end < 0) throw new Error(`${expectedId}: unterminated frontmatter`)
  const block = rows.slice(1, end)
  const id = block.map((row) => /^id:\s*(\S+)\s*$/.exec(row)?.[1]).find((value) => value !== undefined)
  if (id === undefined) throw new Error(`${expectedId}: frontmatter has no id`)
  if (id !== expectedId) throw new Error(`${expectedId}: frontmatter id is ${id}`)
  const start = block.findIndex((row) => /^classifications:\s*$/.test(row))
  const classifications: string[] = []
  if (start >= 0) {
    for (const row of block.slice(start + 1)) {
      const item = /^\s+-\s+(.+?)\s*$/.exec(row)?.[1]
      if (item === undefined) break
      classifications.push(item)
    }
  }
  return { classifications, id }
}

const label = (requirement: Requirement): string | undefined => {
  const named = qualifyingClassifications.filter((name) => requirement.classifications.includes(name))
  if (named.length > 0) return `${requirement.id} (${named.join(", ")})`
  const area = requirement.id.split("-")[1] ?? ""
  return qualifyingAreas.has(area) ? `${requirement.id} (${requirement.classifications.join(", ")})` : undefined
}

/** The labels of the requirements that make a change regulatory, or `none`. */
export const regulatoryLabel = (requirements: readonly Requirement[]): string => {
  const labels = requirements.flatMap((requirement) => label(requirement) ?? [])
  return labels.length === 0 ? "none" : labels.join(", ")
}
