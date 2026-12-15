/** The in-process check that no file outside the engineering guides names or links to a path inside them. */
import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join, posix } from "node:path"

import { git } from "../git-access.ts"
import { extractLinks } from "./markdown.ts"

const guides = "docs/engineering"

/** The guides' folder followed by a path character; naming the bare folder in prose does not match. */
const namedPath = new RegExp(`${guides}/[A-Za-z0-9._-]`)

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

const insideGuides = (path: string): boolean => path === guides || path.startsWith(`${guides}/`)

const linkedPath = (file: string, target: string): string => {
  const pathPart = decodeURIComponent(target.split("#", 1)[0]?.split("?", 1)[0] ?? "")
  return pathPart.startsWith("/") ? posix.normalize(pathPart.slice(1)) : posix.join(dirname(file), pathPart)
}

const safeLinkedPath = (file: string, target: string): string => {
  try {
    return linkedPath(file, target)
  } catch {
    return ""
  }
}

const fileHits = (file: string, text: string): readonly string[] => {
  const named = text.split("\n").flatMap((line, index) => {
    const match = namedPath.exec(line)
    return match === null ? [] : [`${file}:${String(index + 1)}: ${line.slice(match.index).trim()}`]
  })
  const linked = file.endsWith(".md")
    ? extractLinks(text).filter(({ target }) => !external.test(target) && insideGuides(safeLinkedPath(file, target)))
      .map(({ line, target }) => `${file}:${String(line)}: ${target}`)
    : []
  return [...named, ...linked]
}

/** One `<file>:<line>: <matched text>` per hit in every listed, existing, non-binary file outside the guides. */
export const checkGuideLinks = (cwd: string): readonly string[] =>
  [...new Set(git(cwd, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]).split("\0"))]
    .filter((path) =>
      path !== "" && !insideGuides(path) && existsSync(join(cwd, path)) && statSync(join(cwd, path)).isFile()
    ).sort().flatMap((file) => {
      const content = readFileSync(join(cwd, file))
      return content.includes(0) ? [] : fileHits(file, content.toString("utf8"))
    })
