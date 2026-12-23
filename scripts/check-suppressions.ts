/**
 * Refuses suppression comments in source (AGENTS.md#no-check-suppressions). Run by `pnpm lint` and lint-staged:
 *
 *   node scripts/check-suppressions.ts [<file>...]
 *
 * Without arguments it reads every tracked source file (intent-to-add included); with arguments, those of the named
 * files that are source files. It reports each line that names a banned kind, in any letter case, inside a line or block
 * comment, once per kind. String and regular expression literals are not recognised, so text after a comment opener
 * inside one is read as a comment: a false report is accepted rather than a missed comment. Exits 1 when it reports
 * anything.
 */
import { existsSync, readFileSync } from "node:fs"
import { extname, relative, resolve } from "node:path"

import { git, repositoryRoot } from "./git-access.ts"

const kinds = [
  "oxlint-disable",
  "eslint-disable",
  "@ts-ignore",
  "@ts-expect-error",
  "@ts-nocheck",
  "fallow-ignore",
  "@effect-diagnostics"
]
const sourceExtensions = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"])

/**
 * Line comments, and block comments (closed or running to the end of the file). Each is matched on its own, so an
 * opener of one kind inside the other cannot hide a comment.
 */
const comments = [/\/\/[^\n]*/g, /\/\*[\s\S]*?(?:\*\/|$)/g]

/** One report for each banned kind on each line of a file that has it in a comment. */
const findings = (path: string, source: string): readonly string[] => {
  const reports = comments.flatMap((comment) => Array.from(source.matchAll(comment))).flatMap((match) => {
    const first = source.slice(0, match.index).split("\n").length
    return match[0].split("\n").flatMap((line, offset) =>
      kinds
        .filter((kind) => line.toLowerCase().includes(kind))
        .map((kind) => `${path}:${String(first + offset)}: ${kind} comment refused (AGENTS.md#no-check-suppressions)`)
    )
  })
  return [...new Set(reports)]
}

const root = repositoryRoot(process.cwd())
const named = process.argv.slice(2).map((file) => resolve(file))
const files = named.length > 0
  ? named
  : git(root, ["ls-files", "-z"]).split("\0").filter((path) => path.length > 0).map((path) => resolve(root, path))

const reports = files
  .filter((file) => sourceExtensions.has(extname(file)) && existsSync(file))
  .flatMap((file) => findings(relative(root, file), readFileSync(file, "utf8")))

if (reports.length > 0) {
  process.stderr.write(`${reports.join("\n")}\n${String(reports.length)} suppression comment(s) refused\n`)
  process.exitCode = 1
}
