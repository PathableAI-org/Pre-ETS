import { readFileSync } from "node:fs"
import { basename, dirname, relative, resolve } from "node:path"

import { findFiles, isEntry, reachableFrom } from "./discover.ts"
import { fail, type GateResult, pass } from "./report.ts"

const propertyPattern = /^\s*(?:invariant|observation)\s+(\w+)/
const citationPattern = /PREETS-[A-Z]+-\d+ AC\d+/g

const isComment = (line: string | undefined): boolean => (line ?? "").trim().startsWith("//")

const commentsAbove = (lines: readonly string[], index: number): string => {
  let start = index
  while (start > 0 && isComment(lines[start - 1])) {
    start--
  }
  return lines.slice(start, index).join("\n")
}

const findMarkdown = (dir: string): readonly string[] => findFiles(dir, ".md", new Set())

const citedIds = (comments: string): readonly string[] =>
  [...comments.matchAll(citationPattern)].map((match) => match[0].split(" ")[0] ?? "")

const findingsForProperty = (
  file: string,
  name: string,
  comments: string,
  requirementIds: ReadonlySet<string>
): readonly GateResult[] => {
  const cited = citedIds(comments)
  if (cited.length === 0) {
    return /^\s*\/{2,}\s*technical\b/m.test(comments)
      ? []
      : [fail("lint", file, `property ${name} has no citation or technical tag`)]
  }
  return cited.filter((id) => !requirementIds.has(id)).map((id) => fail("lint", file, `unknown requirement ${id}`))
}

const propertyFindings = (file: string, requirementIds: ReadonlySet<string>): readonly GateResult[] => {
  const lines = readFileSync(file, "utf8").split("\n")
  return lines.flatMap((line, index) => {
    const name = propertyPattern.exec(line)?.[1]
    return name === undefined ? [] : findingsForProperty(file, name, commentsAbove(lines, index), requirementIds)
  })
}

const isInside = (parent: string, child: string): boolean => {
  const path = relative(parent, child)
  return !path.startsWith("..") && !path.startsWith("/")
}

const linkPattern = /\]\(([^)\s]+)\)/g
const referencePattern = /^\s*\[[^\]]+\]:\s*(\S+)/gm

const isLocal = (target: string): boolean => !/^[a-z][a-z0-9+.-]*:/i.test(target)

const linksIntoSpec = (markdown: string, specRoot: string, target: string): boolean =>
  target.includes("docs/spec") || (isLocal(target) && isInside(specRoot, resolve(dirname(markdown), target)))

const matchTargets = (text: string): readonly RegExpExecArray[] => [
  ...text.matchAll(linkPattern),
  ...text.matchAll(referencePattern)
]

const reverseLinks = (markdown: string, specRoot: string): readonly GateResult[] =>
  [...matchTargets(readFileSync(markdown, "utf8"))]
    .map((match) => (match[1] ?? "").split("#")[0] ?? "")
    .filter((target) => linksIntoSpec(markdown, specRoot, target))
    .map(() => fail("lint", markdown, "requirement links into docs/spec"))

const moduleBlocks = (text: string): readonly (readonly [string, string])[] => {
  const starts = [...text.matchAll(/^module\s+(\w+)/gm)]
  return starts.map((match, index) => [match[1] ?? "", text.slice(match.index, starts[index + 1]?.index)] as const)
}

/** The main module: named after the file, else the only module in the file. */
const mainModule = (entry: string, text: string): string => {
  const blocks = moduleBlocks(text)
  const named = blocks.filter(([name]) => name === basename(entry, ".qnt"))
  return (named.length > 0 ? named : blocks.slice(0, blocks.length === 1 ? 1 : 0)).map(([, body]) => body).join("")
}

const entryFindings = (entry: string): readonly GateResult[] =>
  [...mainModule(entry, readFileSync(entry, "utf8")).matchAll(/^\s*const\s+(\w+)/gm)].map((match) =>
    fail("lint", entry, `free const ${match[1] ?? ""} in entry`)
  )

const orphanFindings = (files: readonly string[], entries: readonly string[]): readonly GateResult[] => {
  const reachable = new Set(entries.flatMap((entry) => [...reachableFrom(entry)]))
  return files.filter((file) => !reachable.has(file)).map((file) => fail("lint", file, "orphan file"))
}

/** The traceability lint over every discovered file. */
export const traceabilityGate = (
  specRoot: string,
  requirementsDir: string,
  files: readonly string[]
): readonly GateResult[] => {
  const markdown = findMarkdown(requirementsDir)
  const ids = new Set(markdown.map((file) => basename(file, ".md")))
  const entries = files.filter((file) => isEntry(specRoot, file))
  const findings = [
    ...files.flatMap((file) => propertyFindings(file, ids)),
    ...markdown.flatMap((file) => reverseLinks(file, specRoot)),
    ...entries.flatMap(entryFindings),
    ...orphanFindings(files, entries)
  ]
  return findings.length > 0 ? findings : [pass("lint", specRoot)]
}
