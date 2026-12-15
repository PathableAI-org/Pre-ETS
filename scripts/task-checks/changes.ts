/** Reads the changed paths, the workspace packages and the tree state from Git and the working tree. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import type { PackageInfo } from "./selection.ts"

import { git, mergeBase } from "../git-access.ts"

/** The non-empty NUL-delimited fields of `-z` output: raw paths, never C-quoted. */
const fields = (output: string): readonly string[] => output.split("\0").filter((field) => field.length > 0)

/** Paths changed from the merge base of `base` and HEAD to the working tree, deletions and untracked files included. */
export const changedPaths = (cwd: string, base: string): readonly string[] => {
  const fork = mergeBase(cwd, base, "HEAD")
  const tracked = fields(git(cwd, ["diff", "--name-only", "--no-renames", "-z", fork]))
  const untracked = fields(git(cwd, ["ls-files", "--others", "--exclude-standard", "-z"]))
  return [...new Set([...tracked, ...untracked])].sort()
}

/** Every existing regular file Git tracks or could track (untracked, not ignored). */
export const repositoryFiles = (cwd: string): readonly string[] =>
  [...new Set(fields(git(cwd, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"])))]
    .filter((path) => existsSync(join(cwd, path)) && statSync(join(cwd, path)).isFile()).sort()

/** Every Markdown file Git tracks or could track (untracked, not ignored). */
export const markdownFiles = (cwd: string): readonly string[] =>
  repositoryFiles(cwd).filter((path) => path.endsWith(".md"))

interface PackageJson {
  readonly name?: string
  readonly scripts?: Readonly<Record<string, string>>
}

/** The packages under `packages/`, from each `package.json`. */
export const readPackages = (cwd: string): readonly PackageInfo[] => {
  const root = join(cwd, "packages")
  if (!existsSync(root)) return []
  return readdirSync(root).sort().flatMap((dir): readonly PackageInfo[] => {
    const file = join(root, dir, "package.json")
    if (!existsSync(file)) return []
    const json = JSON.parse(readFileSync(file, "utf8")) as PackageJson
    return json.name === undefined ? [] : [{ dir, name: json.name, scripts: Object.keys(json.scripts ?? {}) }]
  })
}

/** A snapshot of the tree: a readable line and a content hash for each path `git status` lists. */
export interface TreeState {
  readonly entries: Readonly<Record<string, string>>
  readonly hashes: Readonly<Record<string, string>>
  readonly status: readonly string[]
}

interface StatusEntry {
  readonly display: string
  readonly path: string
}

const isMoved = (code: string): boolean => code.includes("R") || code.includes("C")

/** Parses `git status --porcelain=v1 -z`: a rename or copy record is followed by a field holding the old path. */
const parseStatus = (output: string): readonly StatusEntry[] => {
  const records = fields(output)
  const entries: StatusEntry[] = []
  for (let index = 0; index < records.length; index++) {
    const record = records[index] ?? ""
    const code = record.slice(0, 2)
    const path = record.slice(3)
    if (isMoved(code)) {
      index++
      entries.push({ display: `${code} ${records[index] ?? ""} -> ${path}`, path })
    } else entries.push({ display: record, path })
  }
  return entries
}

const hashOf = (cwd: string, path: string): string =>
  existsSync(join(cwd, path)) ? git(cwd, ["hash-object", "--", path]).trim() : "deleted"

export const readTree = (cwd: string): TreeState => {
  const parsed = parseStatus(git(cwd, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]))
  return {
    entries: Object.fromEntries(parsed.map(({ display, path }) => [path, display])),
    hashes: Object.fromEntries(parsed.map(({ path }) => [path, hashOf(cwd, path)])),
    status: parsed.map(({ display }) => display)
  }
}

/** Paths whose status line or content differs between two snapshots. */
export const treeChanges = (before: TreeState, after: TreeState): readonly string[] => {
  const paths = new Set([...Object.keys(before.entries), ...Object.keys(after.entries)])
  return [...paths].filter((path) =>
    before.entries[path] !== after.entries[path] || before.hashes[path] !== after.hashes[path]
  ).sort()
}
