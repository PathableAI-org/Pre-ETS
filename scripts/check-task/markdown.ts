/** Reads links, headings and anchors from Markdown text, ignoring fenced code blocks and inline code spans. */

export interface Link {
  readonly line: number
  readonly target: string
}

interface Line {
  readonly line: number
  readonly text: string
}

const fence = /^ {0,3}(`{3,}|~{3,})/

/** The lines outside fenced code blocks, with their 1-based line numbers. */
const proseLines = (text: string): readonly Line[] => {
  const result: Line[] = []
  let open: string | undefined
  text.split("\n").forEach((raw, index) => {
    const marker = fence.exec(raw)?.[1]
    if (open === undefined) {
      if (marker === undefined) result.push({ line: index + 1, text: raw })
      else open = marker
    } else if (marker !== undefined && marker.startsWith(open.charAt(0)) && marker.length >= open.length) {
      open = undefined
    }
  })
  return result
}

const withoutCodeSpans = (text: string): string => text.replaceAll(/(`+)[^`]*?\1/g, (span) => " ".repeat(span.length))

const inlineLink = /!?\[[^\]]*\]\(\s*(?:<([^>]*)>|((?:[^\s()]|\([^\s()]*\))+))/g
const definition = /^ {0,3}\[[^\]]+\]:\s*(?:<([^>]*)>|(\S+))/

const linksIn = ({ line, text }: Line): readonly Link[] => {
  const prose = withoutCodeSpans(text)
  const found = [...prose.matchAll(inlineLink)].map((match) => match[1] ?? match[2] ?? "")
  const defined = definition.exec(prose)
  const targets = defined === null ? found : [...found, defined[1] ?? defined[2] ?? ""]
  return targets.filter((target) => target !== "").map((target) => ({ line, target }))
}

/** Every inline link, image and reference definition target, with its line. */
export const extractLinks = (text: string): readonly Link[] => proseLines(text).flatMap(linksIn)

const heading = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/

/** GitHub's slug for heading text. */
const slugOf = (headingText: string): string =>
  headingText
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll("`", "")
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N} _-]/gu, "")
    .replaceAll(" ", "-")

const explicitAnchor = /<a\s[^>]*?(?:id|name)=["']([^"']+)["']/gi

/** The anchors a Markdown file offers: heading slugs (repeats get `-1`, `-2`) and explicit `<a id>` or `<a name>`. */
export const anchorsOf = (text: string): ReadonlySet<string> => {
  const seen = new Map<string, number>()
  const anchors = new Set<string>()
  for (const { text: line } of proseLines(text)) {
    const headingText = heading.exec(line)?.[1]
    if (headingText !== undefined) {
      const slug = slugOf(headingText)
      const count = seen.get(slug) ?? 0
      seen.set(slug, count + 1)
      anchors.add(count === 0 ? slug : `${slug}-${String(count)}`)
    }
    for (const match of line.matchAll(explicitAnchor)) anchors.add((match[1] ?? "").toLowerCase())
  }
  return anchors
}
