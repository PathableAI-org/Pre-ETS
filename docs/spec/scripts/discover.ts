import { readdirSync, readFileSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"

const skippedDirectories = new Set(["node_modules", "test"])

/** Every file under `dir` whose name ends in `extension`, skipping directories named in `skipped`. */
export const findFiles = (dir: string, extension: string, skipped: ReadonlySet<string>): readonly string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      return skipped.has(entry.name) ? [] : findFiles(path, extension, skipped)
    }
    return entry.name.endsWith(extension) ? [path] : []
  }).sort()

/** Every `.qnt` file under the root, skipping `test/` and `node_modules/` directories. */
export const findQntFiles = (root: string): readonly string[] => findFiles(root, ".qnt", skippedDirectories)

/** Entry modules are `<root>/<c>.qnt` and `<root>/<c>/<c>.qnt`. */
export const isEntry = (root: string, file: string): boolean => {
  const name = basename(file, ".qnt")
  return file === join(root, `${name}.qnt`) || file === join(root, name, `${name}.qnt`)
}

const importPattern = /^\s*import\s[^;\n]*?\sfrom\s+"([^"]+)"/gm

/** Files a file imports, resolved against its directory. */
const importsOf = (file: string): readonly string[] =>
  [...readFileSync(file, "utf8").matchAll(importPattern)].map((match) => {
    const target = resolve(dirname(file), match[1] ?? "")
    return target.endsWith(".qnt") ? target : `${target}.qnt`
  })

/** The entry and every file it imports, transitively. */
export const reachableFrom = (entry: string): ReadonlySet<string> => {
  const seen = new Set<string>()
  const pending = [entry]
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (!seen.has(file)) {
      seen.add(file)
      pending.push(...importsOf(file))
    }
  }
  return seen
}
