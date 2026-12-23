/**
 * Refuses suppression comments in source (AGENTS.md#no-check-suppressions). Run by `pnpm lint` and lint-staged:
 *
 *   node scripts/check-suppressions.ts [<file>...]
 *
 * Without arguments it reads every tracked source file (intent-to-add included); with arguments, those of the named
 * files that are source files. It reports each line that names a banned kind inside a line or block comment, once per
 * kind. Quoted strings are skipped; regular expression literals are not recognised, so a quote or comment opener inside
 * one is read as if it stood in code. This file is skipped, since it names every kind. Exits 1 when it reports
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
const ownPath = "scripts/check-suppressions.ts"

/**
 * A line comment, a block comment (closed or running to the end of the file) or a quoted string. Matching strings keeps a
 * `//` or `/*` inside one from being read as a comment. No string, a template string included, is matched across lines,
 * so an unpaired quote cannot hide a comment on a later line; a `//` inside a multi-line template is reported instead.
 */
const token =
  /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\\n])*`/g

/** One report for each banned kind on each line of a file that has it in a comment. */
const findings = (path: string, source: string): readonly string[] => {
  const reports = Array.from(source.matchAll(token)).filter(([text]) => text.startsWith("/")).flatMap((match) => {
    const first = source.slice(0, match.index).split("\n").length
    return match[0].split("\n").flatMap((line, offset) =>
      kinds
        .filter((kind) => line.includes(kind))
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
  .filter((file) => sourceExtensions.has(extname(file)) && relative(root, file) !== ownPath && existsSync(file))
  .flatMap((file) => findings(relative(root, file), readFileSync(file, "utf8")))

if (reports.length > 0) {
  process.stderr.write(`${reports.join("\n")}\n${String(reports.length)} suppression comment(s) refused\n`)
  process.exitCode = 1
}
