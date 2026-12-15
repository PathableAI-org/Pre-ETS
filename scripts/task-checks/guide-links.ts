/** The in-process check that no file outside the engineering guides names or links to a path inside them. */
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { resolveTarget } from "./links.ts"
import { extractLinks } from "./markdown.ts"

const guides = "docs/engineering"

/** The guides' folder followed by a path character; naming the bare folder in prose does not match. */
const namedPath = new RegExp(`${guides}/[A-Za-z0-9._-]`)

const insideGuides = (path: string): boolean => path === guides || path.startsWith(`${guides}/`)

const fileHits = (file: string, text: string): readonly string[] => {
  const named = text.split("\n").flatMap((line, index) => {
    const match = namedPath.exec(line)
    return match === null ? [] : [`${file}:${String(index + 1)}: ${line.slice(match.index).trim()}`]
  })
  const linked = file.endsWith(".md")
    ? extractLinks(text).filter(({ target }) => insideGuides(resolveTarget(file, target)?.path ?? ""))
      .map(({ line, target }) => `${file}:${String(line)}: ${target}`)
    : []
  return [...named, ...linked]
}

/** One `<file>:<line>: <matched text>` per hit in every given non-binary file outside the guides. */
export const checkGuideLinks = (cwd: string, files: readonly string[]): readonly string[] =>
  files.filter((path) => !insideGuides(path)).flatMap((file) => {
    const content = readFileSync(join(cwd, file))
    return content.includes(0) ? [] : fileHits(file, content.toString("utf8"))
  })
