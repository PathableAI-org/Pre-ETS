const propertyPattern = /^\s*(?:invariant|observation)\s+(\w+)/
const citationPattern = /(PREETS-[A-Z]+-\d+) AC\d+/g
const technicalPattern = /^\s*\/{2,}\s*technical\b/m

const isComment = (line: string | undefined): boolean => (line ?? "").trim().startsWith("//")

const commentsAbove = (lines: readonly string[], index: number): string => {
  let start = index
  while (start > 0 && isComment(lines[start - 1])) {
    start--
  }
  return lines.slice(start, index).join("\n")
}

const propertyFindings = (name: string, comments: string, requirementIds: ReadonlySet<string>): readonly string[] => {
  const cited = [...comments.matchAll(citationPattern)].map((match) => match[1] ?? "")
  if (cited.length === 0) {
    return technicalPattern.test(comments) ? [] : [`property ${name} has no citation or technical tag`]
  }
  return cited.filter((id) => !requirementIds.has(id)).map((id) => `property ${name} cites unknown requirement ${id}`)
}

/**
 * What is wrong with the traceability of a model's text. Every `invariant` and `observation` needs, in the comment
 * directly above it, a `PREETS-AREA-NNN ACn` citation of a known requirement or a `technical` tag.
 */
export const citationFindings = (model: string, requirementIds: ReadonlySet<string>): readonly string[] => {
  const lines = model.split("\n")
  return lines.flatMap((line, index) => {
    const name = propertyPattern.exec(line)?.[1]
    return name === undefined ? [] : propertyFindings(name, commentsAbove(lines, index), requirementIds)
  })
}

/** The names of the observations a model's text declares. */
export const observationNames = (model: string): readonly string[] =>
  [...model.matchAll(/^\s*observation\s+(\w+)/gm)].map((match) => match[1] ?? "")
