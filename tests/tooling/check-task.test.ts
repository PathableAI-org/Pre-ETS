import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, it } from "node:test"

import { changedPaths, markdownFiles, readTree, treeChanges } from "../../scripts/check-task/changes.ts"
import { checkLinks } from "../../scripts/check-task/links.ts"
import { formatReport, passed, runChecks, shellOutcome } from "../../scripts/check-task/run.ts"
import { linkCheckName, type PackageInfo, selectChecks } from "../../scripts/check-task/selection.ts"
import { sampleRepo } from "./support.ts"

const packages: readonly PackageInfo[] = [
  { dir: "domain", name: "@x/domain", scripts: ["test", "build"] },
  { dir: "frontend", name: "@x/frontend", scripts: ["test:unit"] }
]

const select = (changed: readonly string[], extras: readonly string[] = []) =>
  selectChecks({ changed, existing: changed, extras, packages })

const names = (changed: readonly string[], extras: readonly string[] = []): readonly string[] =>
  select(changed, extras).checks.map((check) => check.name)

const always = [
  "pnpm typecheck",
  "pnpm build",
  "pnpm lint",
  "pnpm format:check",
  "pnpm check:unused",
  "pnpm check:health",
  "pnpm check:changes"
]

void describe("check selection", () => {
  void it("gives a docs-only change the standing checks and the link check", () => {
    assert.deepEqual(names(["docs/a.md"]), [...always, linkCheckName])
    assert.deepEqual(select(["docs/a.md"]).notRun.map((entry) => entry.name), [
      "dprint check of .agents/ and .claude/",
      "pnpm test:tooling",
      "module tests"
    ])
  })

  void it("adds the tooling tests for a scripts change and says why a check is not run", () => {
    const selection = select(["scripts/a.ts"])
    assert.deepEqual(selection.checks.map((check) => check.name), [...always, "pnpm test:tooling"])
    assert.equal(selection.notRun.at(-1)?.reason, "no changed Markdown")
  })

  void it("adds each changed package's tests with the script it has", () => {
    assert.deepEqual(names(["packages/domain/a.ts", "packages/frontend/b.ts"]).slice(always.length), [
      "pnpm --filter @x/domain run test",
      "pnpm --filter @x/frontend run test:unit"
    ])
  })

  void it("format-checks a changed file under .agents/ that still exists", () => {
    const selection = selectChecks({
      changed: [".agents/a.md", ".claude/gone.md", "docs/b.md"],
      existing: [".agents/a.md", "docs/b.md"],
      extras: [],
      packages
    })
    assert.equal(selection.checks[always.length]?.command, "pnpm exec dprint check --allow-no-files '.agents/a.md'")
  })

  void it("runs extra commands last, in order", () => {
    assert.deepEqual(names(["docs/a.md"], ["echo one", "echo two"]).slice(-2), ["echo one", "echo two"])
  })
})

const withDirectory = (use: (dir: string) => void): void => {
  const dir = mkdtempSync(join(tmpdir(), "check-task-test-"))
  try {
    use(dir)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

const check = (name: string, command: string) => ({ name, run: () => shellOutcome(process.cwd(), command) })

void describe("running checks", () => {
  void it("runs every check after a failure, writes each output file, and fails", () => {
    withDirectory((dir) => {
      const results = runChecks([check("bad", "echo broken; exit 1"), check("good", "echo fine")], dir)
      assert.deepEqual(results.map((result) => result.code), [1, 0])
      assert.match(readFileSync(results[1]?.file ?? "", "utf8"), /fine/)
      const report = { changed: [], notRun: [], results, tree: [] }
      assert.equal(passed(report), false)
      assert.match(formatReport(report), /- bad: failed \(exit 1\) \(.+\)\n {4}broken\n- good: passed/)
    })
  })

  void it("combines stdout and stderr and runs an extra command", () => {
    withDirectory((dir) => {
      const [result] = runChecks([check("extra", "echo out; echo err >&2")], dir)
      assert.match(result?.output ?? "", /out/)
      assert.match(result?.output ?? "", /err/)
    })
  })

  void it("reports a check that changes a tracked file and fails", () => {
    const repo = sampleRepo()
    try {
      const before = readTree(repo.dir)
      const results = runChecks(
        [{ name: "edit", run: () => shellOutcome(repo.dir, "echo changed >> src/app.ts") }],
        mkdtempSync(join(tmpdir(), "check-task-out-"))
      )
      const changed = treeChanges(before, readTree(repo.dir))
      assert.deepEqual(changed, ["src/app.ts"])
      assert.equal(passed({ changed, notRun: [], results, tree: before.status }), false)
    } finally {
      repo.remove()
    }
  })
})

void describe("changed paths", () => {
  void it("lists committed, edited, deleted and untracked paths since the merge base", () => {
    const repo = sampleRepo()
    try {
      repo.commit("add", { "docs/a.md": "# A\n", "docs/b.md": "# B\n" })
      writeFileSync(join(repo.dir, "new.md"), "# New\n")
      rmSync(join(repo.dir, "src/app.ts"))
      assert.deepEqual(changedPaths(repo.dir, "main"), ["docs/a.md", "docs/b.md", "new.md", "src/app.ts"])
      assert.deepEqual(markdownFiles(repo.dir), ["docs/a.md", "docs/b.md", "new.md"])
    } finally {
      repo.remove()
    }
  })
})

const links = (files: Readonly<Record<string, string>>, changedMarkdown: readonly string[]): readonly string[] => {
  const repo = sampleRepo()
  try {
    repo.commit("docs", files)
    return checkLinks({ changedMarkdown, cwd: repo.dir, markdown: markdownFiles(repo.dir) })
  } finally {
    repo.remove()
  }
}

void describe("Markdown link check", () => {
  void it("reports a missing file and a missing anchor in a changed file, and accepts valid links", () => {
    const problems = links({
      "docs/a.md": [
        "# Title",
        "[ok](b.md#the-heading) [ok2](#title) [web](https://example.test/x) [root](/docs/b.md)",
        "[gone](missing.md) [bad](b.md#nope) [self](#nope)",
        "`[code](nothing.md)`",
        "```",
        "[fenced](nothing.md)",
        "```",
        "[ref]: other.md",
        ""
      ].join("\n"),
      "docs/b.md": "## The `heading`\n"
    }, ["docs/a.md"])
    assert.deepEqual(problems, [
      "docs/a.md:3: missing.md: file not found",
      "docs/a.md:3: b.md#nope: anchor not found",
      "docs/a.md:3: #nope: anchor not found",
      "docs/a.md:8: other.md: file not found"
    ])
  })

  void it("reports an inbound link to a heading the changed file no longer has", () => {
    const problems = links({ "docs/a.md": "# Other\n", "docs/b.md": "[x](a.md#removed)\n[y](c.md)\n" }, ["docs/a.md"])
    assert.deepEqual(problems, ["docs/b.md:1: a.md#removed: anchor not found"])
  })

  void it("reports an inbound link to a deleted file and numbers repeated headings", () => {
    assert.deepEqual(links({ "a.md": "[x](gone.md)\n", "b.md": "# H\n# H\n[y](#h-1)\n" }, ["gone.md", "b.md"]), [
      "a.md:1: gone.md: file not found"
    ])
  })
})
