/**
 * Tangles literate Quint: every fenced block whose info string is `quint <path> +=` is appended, in document order,
 * to `<path>`. Paths are relative to the Markdown file's folder.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

const block = /^(`{3,})quint[ \t]+(\S+)[ \t]+\+=[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm

/** The bodies of the Quint blocks in one Markdown text, keyed by target path, in document order. */
const quintBlocks = (markdown: string): ReadonlyMap<string, string> => {
  const targets = new Map<string, string>()
  for (const [, , target, body] of markdown.matchAll(block)) {
    if (target !== undefined && body !== undefined) {
      targets.set(target, `${targets.get(target) ?? ""}${body}`)
    }
  }
  return targets
}

/** Tangles every Markdown file under `root` into `outDir`, mirroring each file's folder, and returns the `.qnt` paths. */
export const tangle = (root: string, outDir: string): readonly string[] =>
  globSync("**/*.md", { cwd: root, exclude: ["**/node_modules/**"] }).sort().flatMap((file) => {
    const folder = dirname(file)
    return [...quintBlocks(readFileSync(join(root, file), "utf8"))].map(([target, body]) => {
      const out = resolve(outDir, folder, target)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, body)
      return out
    })
  })
