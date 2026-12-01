/**
 * Git access for the risk classifier and the task checks. Every call runs in `cwd`. The classifier's functions read
 * committed content only; `git` and `lines` are the raw helpers.
 */
import { execFileSync } from "node:child_process"

/** Runs `git` in `cwd` and returns its standard output. */
export const git = (cwd: string, args: readonly string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: "pipe" })

const gitOrUndefined = (cwd: string, args: readonly string[]): string | undefined => {
  try {
    return git(cwd, args)
  } catch {
    return undefined
  }
}

/** The non-empty lines of command output. */
export const lines = (output: string): readonly string[] => output.split("\n").filter((line) => line.length > 0)

export const resolveSha = (cwd: string, revision: string): string =>
  git(cwd, ["rev-parse", "--verify", `${revision}^{commit}`]).trim()

export const repositoryRoot = (cwd: string): string => git(cwd, ["rev-parse", "--show-toplevel"]).trim()

/** A file's content at a revision, or undefined when it does not exist there. */
export const readAtSha = (cwd: string, sha: string, path: string): string | undefined =>
  gitOrUndefined(cwd, ["show", `${sha}:${path}`])

/** Each blob under `path` at a revision, as its path and blob ID, sorted by path. */
export const blobsAt = (
  cwd: string,
  sha: string,
  path: string
): readonly { readonly id: string; readonly path: string }[] =>
  lines(git(cwd, ["ls-tree", "-r", sha, "--", path])).flatMap((entry) => {
    const match = /^\d+ blob ([0-9a-f]+)\t(.+)$/.exec(entry)
    return match?.[1] === undefined || match[2] === undefined ? [] : [{ id: match[1], path: match[2] }]
  })

/** A file changed on `head` since its merge base with `base`; `previousPath` is the old path of a rename or copy. */
export interface ChangedFileEntry {
  readonly path: string
  readonly previousPath?: string | undefined
  readonly status: "A" | "D" | "M" | "R"
}

/** The best common ancestor of revisions `a` and `b`. */
export const mergeBase = (cwd: string, a: string, b: string): string => git(cwd, ["merge-base", a, b]).trim()

/** Files changed on `head` since its merge base with `base`, with renames detected. */
export const changedFiles = (cwd: string, base: string, head: string): readonly ChangedFileEntry[] =>
  lines(git(cwd, ["diff", "--name-status", "-M", "--no-color", `${base}...${head}`])).flatMap(
    (line): readonly ChangedFileEntry[] => {
      const [code = "", first = "", second] = line.split("\t")
      const kind = code.charAt(0)
      if (kind === "A" || kind === "D") return [{ path: first, status: kind }]
      if ((kind === "R" || kind === "C") && second !== undefined) {
        return [{ path: second, previousPath: first, status: kind === "R" ? "R" : "M" }]
      }
      return [{ path: first, status: "M" }]
    }
  )

/** The lines `head` adds to `path` since its merge base with `base`, without the leading `+`. */
export const addedLines = (cwd: string, base: string, head: string, path: string): readonly string[] =>
  git(cwd, ["diff", "-U0", "--no-color", `${base}...${head}`, "--", path]).split("\n").filter((line) =>
    line.startsWith("+") && !line.startsWith("+++")
  ).map((line) => line.slice(1))
