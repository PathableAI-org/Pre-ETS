/** Reads the changed paths, the workspace packages and the tree state from Git and the working tree. */
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import type { PackageInfo } from "./selection.ts"

const git = (cwd: string, args: readonly string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: "pipe" })

const lines = (output: string): readonly string[] => output.split("\n").filter((line) => line.length > 0)

/** Paths changed from the merge base of `base` and HEAD to the working tree, deletions and untracked files included. */
export const changedPaths = (cwd: string, base: string): readonly string[] => {
  const mergeBase = git(cwd, ["merge-base", base, "HEAD"]).trim()
  const tracked = lines(git(cwd, ["diff", "--name-only", "--no-renames", mergeBase]))
  const untracked = lines(git(cwd, ["ls-files", "--others", "--exclude-standard"]))
  return [...new Set([...tracked, ...untracked])].sort()
}

/** Every Markdown file Git tracks or could track (untracked, not ignored). */
export const markdownFiles = (cwd: string): readonly string[] =>
  [...new Set(lines(git(cwd, ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"])))]
    .filter((path) => existsSync(join(cwd, path))).sort()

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

/** A snapshot of the tree: each `git status --short` line, and a content hash for each listed file. */
export interface TreeState {
  readonly hashes: Readonly<Record<string, string>>
  readonly status: readonly string[]
}

const statusPath = (line: string): string => line.slice(3).replace(/^.* -> /, "").replace(/^"(.*)"$/, "$1")

const hashOf = (cwd: string, path: string): string =>
  existsSync(join(cwd, path)) ? git(cwd, ["hash-object", "--", path]).trim() : "deleted"

export const readTree = (cwd: string): TreeState => {
  const status = lines(git(cwd, ["status", "--short", "--untracked-files=all"]))
  return {
    hashes: Object.fromEntries(status.map((line) => statusPath(line)).map((path) => [path, hashOf(cwd, path)])),
    status
  }
}

/** Paths whose status line or content differs between two snapshots. */
export const treeChanges = (before: TreeState, after: TreeState): readonly string[] => {
  const statusOf = (state: TreeState): ReadonlyMap<string, string> =>
    new Map(state.status.map((line) => [statusPath(line), line]))
  const [was, now] = [statusOf(before), statusOf(after)]
  const paths = new Set([...was.keys(), ...now.keys()])
  return [...paths].filter((path) => was.get(path) !== now.get(path) || before.hashes[path] !== after.hashes[path])
    .sort()
}
