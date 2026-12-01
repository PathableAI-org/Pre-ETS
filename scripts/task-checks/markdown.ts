/** Reads links, headings and anchors from Markdown text, ignoring fenced code blocks and inline code spans. */

export interface Link {
  readonly line: number
  readonly target: string
}

interface Line {
  readonly line: number
  readonly text: string
}

const fence = /^\s*(`{3,}|~{3,})/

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

const underline = /^ {0,3}(?:=+|-+)[ \t]*$/
const notParagraph = /^ {0,3}(?:#{1,6}(?:\s|$)|>|[-+*]\s|\d+[.)]\s|(?:`{3,}|~{3,}))/

/** The lines after a leading front matter block (`---` on line 1 to the next `---`). */
const withoutFrontMatter = (lines: readonly Line[]): readonly Line[] => {
  if (lines[0]?.line !== 1 || lines[0].text.trimEnd() !== "---") return lines
  const close = lines.findIndex((entry, index) => index > 0 && entry.text.trimEnd() === "---")
  return close < 0 ? lines : lines.slice(close + 1)
}

const isParagraph = (line: Line | undefined, next: Line): line is Line =>
  line?.line === next.line - 1 && line.text.trim() !== "" && !notParagraph.test(line.text)
  && !underline.test(line.text)

/** Heading texts in order: ATX headings and Setext headings (a paragraph line over `===` or `---`). */
const headingTexts = (lines: readonly Line[]): readonly string[] =>
  withoutFrontMatter(lines).flatMap((current, index, all): readonly string[] => {
    const atx = heading.exec(current.text)?.[1]
    if (atx !== undefined) return [atx]
    const above = all[index - 1]
    return underline.test(current.text) && isParagraph(above, current) ? [above.text.trim()] : []
  })

const explicitAnchor = /<a\s[^>]*?(?:id|name)=["']([^"']+)["']/gi

/** The anchors a Markdown file offers: heading slugs (repeats get `-1`, `-2`) and explicit `<a id>` or `<a name>`. */
export const anchorsOf = (text: string): ReadonlySet<string> => {
  const anchors = new Set<string>()
  const lines = proseLines(text)
  for (const headingText of headingTexts(lines)) {
    const slug = slugOf(headingText)
    let candidate = slug
    for (let count = 1; anchors.has(candidate); count++) candidate = `${slug}-${String(count)}`
    anchors.add(candidate)
  }
  for (const { text: line } of lines) {
    for (const match of line.matchAll(explicitAnchor)) anchors.add((match[1] ?? "").toLowerCase())
  }
  return anchors
}
