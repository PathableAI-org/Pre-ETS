/**
 * Tangles literate Quint: every fenced block whose info string is `quint <path> +=` is appended to `<path>`, a path
 * from the spec root. Blocks with the same path join in order across all files, files in sorted path order and blocks
 * in document order, and each target is written once. A path that is absolute or leaves the output folder is rejected.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"

const block = /^(`{3,})quint[ \t]+(\S+)[ \t]+\+=[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm

export interface Tangled {
  /** The `.qnt` paths written. */
  readonly models: readonly string[]
  /** The failures for labels that were rejected: the Markdown file and the label. */
  readonly rejected: readonly string[]
}

const inside = (outDir: string, target: string): boolean => {
  const path = relative(outDir, resolve(outDir, target))
  return !isAbsolute(target) && path !== "" && path !== ".." && !path.startsWith("../") && !isAbsolute(path)
}

/** The `[label, body]` pairs of one Markdown file, in document order. */
const blocks = (text: string): readonly (readonly [string, string])[] =>
  [...text.matchAll(block)].flatMap(([, , target, body]) =>
    target === undefined || body === undefined ? [] : [[target, body] as const]
  )

/** Tangles every Markdown file under `root` into `outDir`. */
export const tangle = (root: string, outDir: string): Tangled => {
  const targets = new Map<string, string>()
  const rejected: string[] = []
  for (const file of globSync("**/*.md", { cwd: root, exclude: ["**/node_modules/**"] }).sort()) {
    for (const [target, body] of blocks(readFileSync(join(root, file), "utf8"))) {
      if (inside(outDir, target)) {
        targets.set(target, `${targets.get(target) ?? ""}${body}`)
      } else {
        rejected.push(`${file}: tangle label ${target} is absolute or leaves the output folder`)
      }
    }
  }
  const models = [...targets].map(([target, body]) => {
    const out = resolve(outDir, target)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, body)
    return out
  })
  return { models, rejected }
}
