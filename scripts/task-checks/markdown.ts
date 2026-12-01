/** Reads links and heading anchors from Markdown text with the maintained micromark and mdast packages. */
import GithubSlugger from "github-slugger"
import { fromMarkdown } from "mdast-util-from-markdown"
import { frontmatterFromMarkdown } from "mdast-util-frontmatter"
import { gfmFromMarkdown } from "mdast-util-gfm"
import { toString } from "mdast-util-to-string"
import { frontmatter } from "micromark-extension-frontmatter"
import { gfm } from "micromark-extension-gfm"
import { visit } from "unist-util-visit"

export interface Link {
  readonly line: number
  readonly target: string
}

const parse = (text: string) =>
  fromMarkdown(text, {
    extensions: [gfm(), frontmatter()],
    mdastExtensions: [gfmFromMarkdown(), frontmatterFromMarkdown()]
  })

/** Every link, image and reference definition target, with its line. */
export const extractLinks = (text: string): readonly Link[] => {
  const links: Link[] = []
  visit(parse(text), (node) => {
    if ((node.type === "link" || node.type === "image" || node.type === "definition") && node.url !== "") {
      links.push({ line: node.position?.start.line ?? 0, target: node.url })
    }
  })
  return links
}

/** The anchors a Markdown file offers: GitHub heading slugs of the rendered text, without inline HTML tags (repeats get `-1`, `-2`). */
export const anchorsOf = (text: string): ReadonlySet<string> => {
  const slugger = new GithubSlugger()
  const anchors = new Set<string>()
  visit(parse(text), "heading", (node) => {
    anchors.add(slugger.slug(toString(node, { includeHtml: false })))
  })
  return anchors
}
