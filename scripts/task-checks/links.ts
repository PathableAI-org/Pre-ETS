/** The in-process Markdown link and anchor check. */
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, posix } from "node:path"

import { anchorsOf, extractLinks } from "./markdown.ts"

export interface LinkCheckInput {
  readonly changedMarkdown: readonly string[]
  readonly cwd: string
  /** Every Markdown file in the repository, tracked or not ignored. */
  readonly markdown: readonly string[]
}

export interface Resolved {
  readonly anchor: string | undefined
  readonly path: string
}

type AnchorCache = Map<string, ReadonlySet<string>>

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

const decode = (text: string): string => {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** The repository path and anchor a link points at, or undefined for an external link. */
export const resolveTarget = (file: string, target: string): Resolved | undefined => {
  if (external.test(target)) return undefined
  const [beforeAnchor = "", anchor] = target.split("#", 2)
  const pathPart = decode(beforeAnchor.split("?", 1)[0] ?? "")
  const path = pathPart === ""
    ? file
    : pathPart.startsWith("/")
    ? posix.normalize(pathPart.slice(1))
    : posix.join(dirname(file), pathPart)
  return { anchor: anchor === undefined || anchor === "" ? undefined : decode(anchor).toLowerCase(), path }
}

const exists = (cwd: string, path: string): boolean => !path.startsWith("../") && existsSync(join(cwd, path))

const readText = (cwd: string, path: string): string => readFileSync(join(cwd, path), "utf8")

const problemOf = (
  cwd: string,
  resolved: Resolved,
  anchorCache: AnchorCache
): string | undefined => {
  if (!exists(cwd, resolved.path)) return "file not found"
  if (resolved.anchor === undefined || !resolved.path.endsWith(".md")) return undefined
  const anchors = anchorCache.get(resolved.path) ?? anchorsOf(readText(cwd, resolved.path))
  anchorCache.set(resolved.path, anchors)
  return anchors.has(resolved.anchor) ? undefined : "anchor not found"
}

/** `specs/` folders other than the pull request's own are historic records that stay unchanged, so their link problems are reported, not failed. */
const historicPrefix = "specs/"

export interface LinkProblems {
  /** Problems in an unchanged file under `specs/`; reported, not failed. */
  readonly historic: readonly string[]
  /** Problems in a changed file, or in an unchanged file outside `specs/`; these fail the check. */
  readonly problems: readonly string[]
}

const fileProblems = (file: string, targets: ReadonlySet<string>, input: LinkCheckInput, cache: AnchorCache) => {
  const all = targets.has(file)
  return extractLinks(readText(input.cwd, file)).flatMap(({ line, target }): readonly string[] => {
    const resolved = resolveTarget(file, target)
    if (resolved === undefined || (!all && !targets.has(resolved.path))) return []
    const problem = problemOf(input.cwd, resolved, cache)
    return problem === undefined ? [] : [`${file}:${String(line)}: ${target}: ${problem}`]
  })
}

/**
 * Problems, and apart from them the historic ones, as `<file>:<line>: <target>: file not found` or `anchor not found`. In a changed file every link is
 * checked; in any other Markdown file only the links that resolve to a changed Markdown path.
 */
export const checkLinks = (input: LinkCheckInput): LinkProblems => {
  const targets = new Set(input.changedMarkdown)
  const cache: AnchorCache = new Map()
  const found = input.markdown.filter((path) => exists(input.cwd, path)).map((file) => ({
    file,
    lines: fileProblems(file, targets, input, cache)
  }))
  const isHistoric = (file: string): boolean => file.startsWith(historicPrefix) && !targets.has(file)
  return {
    historic: found.filter(({ file }) => isHistoric(file)).flatMap(({ lines }) => lines),
    problems: found.filter(({ file }) => !isHistoric(file)).flatMap(({ lines }) => lines)
  }
}
