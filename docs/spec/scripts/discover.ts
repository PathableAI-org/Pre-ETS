import { readdirSync, readFileSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"

const skippedDirectories = new Set(["node_modules", "test"])

/** Every `.qnt` file under the root, skipping `test/` and `node_modules/` directories. */
export const findQntFiles = (root: string): readonly string[] =>
  readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) {
      return skippedDirectories.has(entry.name) ? [] : findQntFiles(path)
    }
    return entry.name.endsWith(".qnt") ? [path] : []
  }).sort()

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
