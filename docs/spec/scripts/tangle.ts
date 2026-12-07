/**
 * Tangles literate Quint: every fenced block whose info string is `quint <path> +=` is appended to `<path>`, a path
 * from the spec root. Blocks with the same path join in order across all files, files in sorted path order and blocks
 * in document order, and each target is written once.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

const block = /^(`{3,})quint[ \t]+(\S+)[ \t]+\+=[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm

/** Tangles every Markdown file under `root` into `outDir` and returns the `.qnt` paths written. */
export const tangle = (root: string, outDir: string): readonly string[] => {
  const targets = new Map<string, string>()
  for (const file of globSync("**/*.md", { cwd: root, exclude: ["**/node_modules/**"] }).sort()) {
    for (const [, , target, body] of readFileSync(join(root, file), "utf8").matchAll(block)) {
      if (target !== undefined && body !== undefined) {
        targets.set(target, `${targets.get(target) ?? ""}${body}`)
      }
    }
  }
  return [...targets].map(([target, body]) => {
    const out = resolve(outDir, target)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, body)
    return out
  })
}
