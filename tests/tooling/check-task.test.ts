import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, it } from "node:test"

import {
  chainsOf,
  changedPaths,
  checkLinks,
  checkTask,
  formatReport,
  guideLinkCheckName,
  linkCheckName,
  markdownFiles,
  type PackageInfo,
  passed,
  pathsNeedingApproval,
  readTree,
  runStaged,
  selectChecks,
  shellOutcomeAsync,
  type StagedCheck,
  treeChanges
} from "../../scripts/task-checks.ts"
import { sampleRepo } from "./support.ts"

const packages: readonly PackageInfo[] = [
  { dir: "domain", name: "@x/domain", scripts: ["test", "build"] },
  { dir: "frontend", name: "@x/frontend", scripts: ["test:unit", "test:integration", "test:integration:outage"] }
]

const trueCheck = { command: "true", keys: [], stage: 3 } as const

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
  "pnpm check:changes",
  guideLinkCheckName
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

  void it("adds each changed package's routed test scripts in order", () => {
    assert.deepEqual(names(["packages/domain/a.ts", "packages/frontend/b.ts"]).slice(always.length), [
      "pnpm --filter @x/domain run test",
      "pnpm --filter @x/frontend run test:unit",
      "pnpm --filter @x/frontend run test:integration"
    ])
  })

  void it("format-checks a changed file under .agents/ that still exists", () => {
    const selection = selectChecks({
      changed: [".agents/a.md", ".claude/gone.md", "docs/b.md"],
      existing: [".agents/a.md", "docs/b.md"],
      extras: [],
      packages
    })
    assert.deepEqual(selection.checks[always.length]?.run, {
      command: "pnpm exec dprint check --allow-no-files '.agents/a.md'",
      kind: "shell"
    })
  })

  void it("runs extra commands last, in order", () => {
    assert.deepEqual(names(["docs/a.md"], ["echo one", "echo two"]).slice(-2), ["echo one", "echo two"])
  })
})

const withDirectory = async (use: (dir: string) => Promise<void> | void): Promise<void> => {
  const dir = mkdtempSync(join(tmpdir(), "check-task-test-"))
  try {
    await use(dir)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

const check = (name: string, command: string): StagedCheck => ({
  check: { name, run: () => shellOutcomeAsync(process.cwd(), command) },
  keys: [],
  stage: 1
})

const dprintOutput = [
  "\u001b[0m\u001b[1m\u001b[31mfrom\u001b[0m /repo/scripts/zz.ts:",
  "  1|\u001b[0m\u001b[31m-\u001b[0m\u001b[0m\u001b[31mconst\u001b[0m\u001b[0m\u001b[37m\u001b[41m··\u001b[0m\u001b[0m\u001b[31mx·=·\u001b[0m\u001b[0m\u001b[37m\u001b[41m1;;\u001b[0m",
  "1  |\u001b[0m\u001b[32m+\u001b[0m\u001b[0m\u001b[32mconst\u001b[0m\u001b[0m\u001b[30m\u001b[42m·\u001b[0m\u001b[0m\u001b[32mx·=·\u001b[0m\u001b[0m\u001b[30m\u001b[42m1\u001b[0m",
  "2 2| export·const·y:·number·=·\"a\"",
  "3 3| var·z",
  "--",
  "Found \u001b[0m\u001b[1m1\u001b[0m not formatted file. Run \u001b[0m\u001b[1mdprint fmt\u001b[0m to fix."
].join("\n")

const eslintOutput = [
  "\u001b[0m",
  "\u001b[4m/repo/scripts/zz.ts\u001b[24m",
  "  \u001b[2m1:8\u001b[22m  \u001b[31merror\u001b[39m  'x' is assigned a value but never used. Allowed unused vars must match /^_/u  \u001b[2m@typescript-eslint/no-unused-vars\u001b[22m",
  "  \u001b[2m3:1\u001b[22m  \u001b[31merror\u001b[39m  Unexpected var, use let or const instead                                      \u001b[2mno-var\u001b[22m",
  "  \u001b[2m3:5\u001b[22m  \u001b[31merror\u001b[39m  'z' is defined but never used. Allowed unused vars must match /^_/u           \u001b[2m@typescript-eslint/no-unused-vars\u001b[22m",
  "",
  "\u001b[31m\u001b[1m✖ 3 problems (3 errors, 0 warnings)\u001b[22m\u001b[39m",
  "\u001b[31m\u001b[1m  1 error and 0 warnings potentially fixable with the `--fix` option.\u001b[22m\u001b[39m",
  "\u001b[0m"
].join("\n")

const oxlintOutput = [
  "scripts/zz.ts:2:7: error eslint(no-unused-vars): Variable 'x' is declared but never used. Unused variables should start with a '_'. help: Consider removing this declaration.",
  "scripts/zz.ts:2:3: error eslint(no-var): Unexpected var, use let or const instead. help: Replace var with let or const",
  "Finished in 3ms on 1 file with 93 rules using 4 threads."
].join("\n")

const nodeOutput = [
  "$ node --test --test-reporter=spec tests/tooling/zz.test.ts",
  "\u001b[32m✔ passes fail \u001b[90m(0.963612ms)\u001b[39m\u001b[39m",
  "\u001b[31m✖ breaks \u001b[90m(1.528735ms)\u001b[39m\u001b[39m",
  "\u001b[34mℹ tests 2\u001b[39m",
  "\u001b[34mℹ suites 0\u001b[39m",
  "\u001b[34mℹ pass 1\u001b[39m",
  "\u001b[34mℹ fail 1\u001b[39m",
  "\u001b[34mℹ cancelled 0\u001b[39m",
  "\u001b[34mℹ skipped 0\u001b[39m",
  "\u001b[34mℹ todo 0\u001b[39m",
  "\u001b[34mℹ duration_ms 125.302576\u001b[39m",
  "",
  "\u001b[31m✖ failing tests:\u001b[39m",
  "",
  "test at tests/tooling/zz.test.ts:4:1",
  "\u001b[31m✖ breaks \u001b[90m(1.528735ms)\u001b[39m\u001b[39m",
  "  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "  ",
  "  1 !== 2",
  "  ",
  "      at TestContext.<anonymous> \u001b[90m(file://\u001b[39mtests/tooling/zz.test.ts:4:29\u001b[90m)\u001b[39m",
  "  \u001b[90m    at Test.runInAsyncScope (node:internal/test_runner/test:897:14)\u001b[39m",
  "  \u001b[90m    at Test.run (node:internal/test_runner/test:1447:25)\u001b[39m",
  "  \u001b[90m    at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)\u001b[39m",
  "  \u001b[90m    at Test.postRun (node:internal/test_runner/test:1587:19)\u001b[39m",
  "  \u001b[90m    at Test.run (node:internal/test_runner/test:1512:12)\u001b[39m",
  "  \u001b[90m    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)\u001b[39m",
  "  \u001b[90m    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3)\u001b[39m {",
  "    generatedMessage: \u001b[33mtrue\u001b[39m,",
  "    code: \u001b[32m'ERR_ASSERTION'\u001b[39m,",
  "    actual: \u001b[33m1\u001b[39m,",
  "    expected: \u001b[33m2\u001b[39m,",
  "    operator: \u001b[32m'strictEqual'\u001b[39m,",
  "    diff: \u001b[32m'simple'\u001b[39m",
  "  }",
  "[ELIFECYCLE] Command failed with exit code 1."
].join("\n")

const failedLines = (output: string): readonly string[] => {
  const report = formatReport({
    approval: [],
    changed: [],
    notRun: [],
    results: [{ code: 1, file: "/out/01-x.log", name: "x", output }],
    tree: []
  })
  return report.split("\n").filter((line) => line.startsWith("    "))
}

void describe("identifying lines", () => {
  void it("shows dprint's file and the unformatted count, not pnpm's lifecycle line", () => {
    const shown = failedLines(`${dprintOutput}\nELIFECYCLE  Command failed with exit code 1.`).join("\n")
    assert.match(shown, /from \/repo\/scripts\/zz\.ts:/)
    assert.match(shown, /Found 1 not formatted file/)
    assert.doesNotMatch(shown, /ELIFECYCLE/)
  })

  void it("shows the file path above ESLint's stylish problems", () => {
    const shown = failedLines(eslintOutput).join("\n")
    assert.match(shown, /\/repo\/scripts\/zz\.ts$/m)
    assert.match(shown, /3:1 +error +Unexpected var/)
    assert.match(shown, /3 problems/)
  })

  void it("shows the file path in oxlint's non-interactive problems", () => {
    const shown = failedLines(oxlintOutput).join("\n")
    assert.match(shown, /scripts\/zz\.ts:2:3: error eslint\(no-var\): Unexpected var/)
    assert.match(shown, /scripts\/zz\.ts:2:7: error eslint\(no-unused-vars\)/)
    assert.doesNotMatch(shown, /Finished in/)
  })

  void it("shows node:test's failing location, and not passing lines or pnpm's echo", () => {
    const shown = failedLines(nodeOutput).join("\n")
    assert.match(shown, /test at tests\/tooling\/zz\.test\.ts:4:1/)
    assert.match(shown, /✖ breaks/)
    assert.doesNotMatch(shown, /passes fail/)
    assert.doesNotMatch(shown, /ELIFECYCLE|\$ node --test/)
  })

  void it("keeps an unprefixed failure line that starts with two words and a colon", () => {
    const shown = failedLines([
      "error TS2688: Cannot find type definition file for 'vitest/globals'.",
      "scripts/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'."
    ].join("\n")).join("\n")
    assert.match(shown, /error TS2688/)
    assert.match(shown, /scripts\/a\.ts\(1,7\)/)
  })

  void it("sees through pnpm's recursive-run prefix and drops its echo and zero-problem lines", () => {
    const shown = failedLines([
      "packages/domain lint$ eslint . --max-warnings=0 && pnpm run lint:effect",
      "packages/domain lint: 0 errors, 0 warnings and 0 messages.",
      "packages/frontend lint$ pnpm --filter @pathableai/pre-ets-frontend-services build && eslint . --max-warnings=0",
      "packages/frontend lint: /home/user/pre-ets/packages/frontend/src/features/onsite/visit-log.tsx",
      "packages/frontend lint:   106:41  error  Unsafe assignment of an `any` value                    @typescript-eslint/no-unsafe-assignment",
      "packages/frontend lint: ✖ 1 problem (1 error, 0 warnings)",
      "packages/frontend lint: Failed",
      "/home/user/pre-ets/packages/frontend:",
      " ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  @pathableai/pre-ets-frontend@0.1.0 lint: `eslint . --max-warnings=0`",
      "Exit status 1"
    ].join("\n")).join("\n")
    assert.match(
      shown,
      /^ {4}packages\/frontend lint: \/home\/user\/pre-ets\/packages\/frontend\/src\/features\/onsite\/visit-log\.tsx$/m
    )
    assert.match(shown, /106:41 +error/)
    assert.doesNotMatch(shown, /lint\$|0 errors/)
  })

  void it("caps the lines at 20 and points to the output file, or shows the last 20 lines", () => {
    const many = Array.from({ length: 25 }, (_, index) => `error ${String(index)}`).join("\n")
    const shown = failedLines(many)
    assert.equal(shown.length, 21)
    assert.equal(shown.at(-1), "    … 5 more in /out/01-x.log")
    const plain = failedLines(Array.from({ length: 30 }, (_, index) => `line ${String(index)}`).join("\n"))
    assert.deepEqual([plain[0], plain.length], ["    line 10", 20])
  })
})

void describe("running checks", () => {
  void it("runs every check of the same stage after a failure, writes each output file, and fails", async () => {
    await withDirectory(async (dir) => {
      const { results } = await runStaged([check("bad", "echo broken; exit 1"), check("good", "echo fine")], dir)
      assert.deepEqual(results.map((result) => result.code), [1, 0])
      assert.match(readFileSync(results[1]?.file ?? "", "utf8"), /fine/)
      const report = { approval: [], changed: [], notRun: [], results, tree: [] }
      assert.equal(passed(report), false)
      assert.match(formatReport(report), /- bad: failed \(exit 1\) \(.+\)\n {4}broken\n- good: passed/)
    })
  })

  void it("combines stdout and stderr in one output", async () => {
    await withDirectory(async (dir) => {
      const [result] = (await runStaged([check("extra", "echo out; echo err >&2")], dir)).results
      assert.match(result?.output ?? "", /out/)
      assert.match(result?.output ?? "", /err/)
    })
  })

  void it("shellOutcomeAsync captures stderr in its output", async () => {
    const outcome = await shellOutcomeAsync(process.cwd(), "echo err-marker >&2")
    assert.match(outcome.output, /err-marker/)
  })

  void it("reports a check that changes a tracked file and fails", async () => {
    const repo = sampleRepo()
    try {
      const before = readTree(repo.dir)
      const { results } = await runStaged(
        [{
          check: { name: "edit", run: () => shellOutcomeAsync(repo.dir, "echo changed >> src/app.ts") },
          keys: [],
          stage: 1
        }],
        mkdtempSync(join(tmpdir(), "check-task-out-"))
      )
      const changed = treeChanges(before, readTree(repo.dir))
      assert.deepEqual(changed, ["src/app.ts"])
      assert.equal(passed({ approval: [], changed, notRun: [], results, tree: before.status }), false)
    } finally {
      repo.remove()
    }
  })
})

void describe("non-ASCII paths", () => {
  void it("reports a dirty non-ASCII file a check edits, with readable Tree lines", () => {
    const repo = sampleRepo()
    try {
      repo.commit("add", { "docs/café.md": "# A\n" })
      writeFileSync(join(repo.dir, "docs/café.md"), "# B\n")
      const before = readTree(repo.dir)
      assert.deepEqual(before.status, [" M docs/café.md"])
      writeFileSync(join(repo.dir, "docs/café.md"), "# C\n")
      assert.deepEqual(treeChanges(before, readTree(repo.dir)), ["docs/café.md"])
      assert.deepEqual(changedPaths(repo.dir, "main"), ["docs/café.md"])
    } finally {
      repo.remove()
    }
  })

  void it("selects a changed non-ASCII Markdown path for the link check and shows renames readably", () => {
    const repo = sampleRepo()
    try {
      repo.commit("add", { "docs/café.md": "# A\n" })
      repo.git("mv", "docs/café.md", "docs/thé.md")
      assert.deepEqual(readTree(repo.dir).status, ["R  docs/café.md -> docs/thé.md"])
      assert.deepEqual(markdownFiles(repo.dir), ["docs/thé.md"])
      assert.ok(names(changedPaths(repo.dir, "main")).includes(linkCheckName))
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

const linkResult = (files: Readonly<Record<string, string>>, changedMarkdown: readonly string[]) => {
  const repo = sampleRepo()
  try {
    repo.commit("docs", files)
    return checkLinks({ changedMarkdown, cwd: repo.dir, markdown: markdownFiles(repo.dir) })
  } finally {
    repo.remove()
  }
}

const links = (files: Readonly<Record<string, string>>, changedMarkdown: readonly string[]): readonly string[] =>
  linkResult(files, changedMarkdown).problems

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

void describe("historic specification links", () => {
  const stale = "[x](../../docs/a.md#new)\n"
  const files = { "docs/a.md": "# New\n", "specs/001-x/spec.md": stale }

  const run = async (extra: Readonly<Record<string, string>>, changed: readonly string[]) => {
    const repo = sampleRepo()
    const out = mkdtempSync(join(tmpdir(), "check-task-out-"))
    try {
      repo.commit("docs", { ...files, ...extra })
      repo.commit("rename", { "docs/a.md": "# Renamed\n" })
      for (const path of changed) writeFileSync(join(repo.dir, path), `${readFileSync(join(repo.dir, path), "utf8")}\n`)
      return await checkTask({ base: "HEAD~1", cwd: repo.dir, extras: [], out }, [trueCheck])
    } finally {
      repo.remove()
      rmSync(out, { force: true, recursive: true })
    }
  }

  void it("splits an unchanged specs file from the failures", () => {
    const result = linkResult({ ...files, "docs/a.md": "# Renamed\n", "docs/b.md": stale.replace("../../docs/", "") }, [
      "docs/a.md"
    ])
    assert.deepEqual(result.historic, ["specs/001-x/spec.md:1: ../../docs/a.md#new: anchor not found"])
    assert.deepEqual(result.problems, ["docs/b.md:1: a.md#new: anchor not found"])
  })

  void it("is a notice, not a failure, from an unchanged specs file", async () => {
    const { ok, report } = await run({}, [])
    assert.equal(ok, true)
    assert.match(report, /^Historic specification links \(not fixed: specs\/ folders stay unchanged\):$/m)
    assert.match(report, /^ {2}- specs\/001-x\/spec\.md:1: \.\.\/\.\.\/docs\/a\.md#new: anchor not found$/m)
  })

  void it("fails from an unchanged file outside specs", async () => {
    const { ok, report } = await run({ "docs/b.md": "[x](a.md#new)\n" }, [])
    assert.equal(ok, false)
    assert.match(report, /failed \(exit 1\)/)
  })

  void it("fails from a changed specs file", async () => {
    const { ok } = await run({}, ["specs/001-x/spec.md"])
    assert.equal(ok, false)
  })

  void it("prints no heading without historic links", () => {
    const base = { approval: [], changed: [], notRun: [], tree: [] }
    const results = [{ code: 0, file: "/out/01-x.log", name: "x", output: "" }]
    assert.doesNotMatch(formatReport({ ...base, results }), /Historic specification links/)
  })
})

void describe("Markdown structure", () => {
  void it("ignores a link in a fence indented four spaces inside a list item", () => {
    const problems = links({ "a.md": "- item\n\n    ```\n    [x](nothing.md)\n    ```\n" }, ["a.md"])
    assert.deepEqual(problems, [])
  })

  void it("takes Setext headings as anchors, not front matter or lists", () => {
    const text = "---\ntitle: x\n---\nTitle\n=====\n\nSub\n---\n\n- item\n---\n"
    const b = "[a](a.md#title) [b](a.md#sub) [c](a.md#item) [d](a.md#title-x) [e](a.md#--item)\n"
    assert.deepEqual(links({ "a.md": text, "b.md": b }, ["a.md"]), [
      "b.md:1: a.md#item: anchor not found",
      "b.md:1: a.md#title-x: anchor not found",
      "b.md:1: a.md#--item: anchor not found"
    ])
  })

  void it("reserves every generated slug for repeated headings", () => {
    const text = "# A\n# A\n# A-1\n"
    const targets = ["a", "a-1", "a-1-1"].map((anchor) => `[x](a.md#${anchor})`).join(" ")
    assert.deepEqual(links({ "a.md": text, "b.md": `${targets}\n` }, ["a.md"]), [])
  })

  void it("does not close a fence with a fence line indented four or more spaces", () => {
    const text = "```\n    ```\n[x](nothing.md)\n```\n"
    assert.deepEqual(links({ "a.md": text }, ["a.md"]), [])
  })

  void it("does not open a fence from a fence line inside an indented code block", () => {
    const text = "para\n\n    ```\n\n[x](nothing.md)\n"
    assert.deepEqual(links({ "a.md": text }, ["a.md"]), ["a.md:5: nothing.md: file not found"])
  })

  void it("leaves inline HTML tags out of a heading's anchor", () => {
    const b = "[a](a.md#hello-world) [b](a.md#hello-emworldem)\n"
    assert.deepEqual(links({ "a.md": "# Hello <em>world</em>\n", "b.md": b }, ["a.md"]), [
      "b.md:1: a.md#hello-emworldem: anchor not found"
    ])
  })

  void it("takes every line of a multi-line Setext heading for its anchor", () => {
    const b = "[a](a.md#foobar) [b](a.md#bar)\n"
    assert.deepEqual(links({ "a.md": "Foo\nbar\n===\n", "b.md": b }, ["a.md"]), [
      "b.md:1: a.md#bar: anchor not found"
    ])
  })
})

void describe("checkTask", () => {
  void it("runs every standing check and each extra, writes the extra's output and fails", async () => {
    const repo = sampleRepo()
    const out = mkdtempSync(join(tmpdir(), "check-task-out-"))
    try {
      const { ok, report } = await checkTask(
        { base: "main", cwd: repo.dir, extras: ["echo extra-marker"], out },
        [{ command: "exit 1", keys: [], stage: 3 }, trueCheck]
      )
      assert.equal(ok, false)
      assert.match(report, /- exit 1: failed \(exit 1\)/)
      assert.match(report, /- true: passed/)
      const extra = /- echo extra-marker: passed \((.+)\)/.exec(report)?.[1] ?? ""
      assert.match(readFileSync(extra, "utf8"), /extra-marker/)
    } finally {
      repo.remove()
      rmSync(out, { force: true, recursive: true })
    }
  })
})

void describe("check:task command", () => {
  void it("prints the usage and exits 2 without arguments", () => {
    const result = spawnSync(process.execPath, [join(import.meta.dirname, "../../scripts/check-task.ts")], {
      encoding: "utf8"
    })
    assert.equal(result.status, 2)
    assert.match(result.stderr, /^usage: pnpm check:task --base <rev>/)
  })
})

void describe("approval notice", () => {
  void it("picks the paths that configure a check and ignores the rest", () => {
    const configuring = [
      "oxlint.config.ts",
      "packages/x/oxlint.config.ts",
      "lint/selectors.ts",
      "tsconfig.json",
      "packages/x/tsconfig.build.json",
      ".fallowrc.json",
      ".fallowrc.shared.json",
      "package.json",
      ".husky/pre-commit",
      ".github/workflows/ci.yml",
      ".claude/settings.json",
      "dprint.json",
      ".gherkin-lintrc",
      "lint-staged.config.js"
    ]
    const others = ["docs/a.md", "scripts/a.ts", "packages/x/src/tsconfig-helper.ts"]
    assert.deepEqual(pathsNeedingApproval([...others, ...configuring]), configuring)
    assert.deepEqual(pathsNeedingApproval(others), [])
  })

  void it("prints the line with the paths, or none", () => {
    const base = { changed: [], notRun: [], results: [], tree: [] }
    assert.match(
      formatReport({ ...base, approval: ["tsconfig.json", "dprint.json"] }),
      /^Needs a person's approval: tsconfig\.json, dprint\.json \(configures a check\)$/m
    )
    assert.match(formatReport({ ...base, approval: [] }), /^Needs a person's approval: none$/m)
  })

  void it("does not change whether the run passed", () => {
    const results = [{ code: 0, file: "/out/01-x.log", name: "x", output: "" }]
    assert.equal(passed({ approval: ["tsconfig.json"], changed: [], notRun: [], results, tree: [] }), true)
  })

  void it("names a changed tsconfig.json and still passes with passing checks", async () => {
    const repo = sampleRepo()
    const out = mkdtempSync(join(tmpdir(), "check-task-out-"))
    try {
      repo.commit("config", { "tsconfig.json": "{}\n" })
      const { ok, report } = await checkTask({ base: "main", cwd: repo.dir, extras: [], out }, [trueCheck])
      assert.equal(ok, true)
      assert.match(report, /^Needs a person's approval: tsconfig\.json \(configures a check\)$/m)
    } finally {
      repo.remove()
      rmSync(out, { force: true, recursive: true })
    }
  })
})

const pass = { code: 0, output: "" }

const fake = (name: string, log: string[], code = 0) => ({
  name,
  run: () => {
    log.push(name)
    return { code, output: "" }
  }
})

const stagedFrom = (
  specs: ReturnType<typeof specsFor>,
  make: (name: string) => StagedCheck["check"]
): readonly StagedCheck[] => specs.map((spec) => ({ check: make(spec.name), keys: spec.keys, stage: spec.stage }))

const specsFor = (changed: readonly string[], extras: readonly string[] = []) =>
  selectChecks({ changed, existing: changed, extras, packages }).checks

void describe("staged run", () => {
  const scenarios: Readonly<Record<string, { changed: readonly string[]; extras?: readonly string[] }>> = {
    agents: { changed: [".agents/a.md"] },
    docs: { changed: ["docs/a.md"] },
    extras: { changed: ["docs/a.md"], extras: ["echo one", "pnpm lint"] },
    packages: { changed: ["packages/domain/src/a.ts", "packages/frontend/src/b.ts"] },
    scripts: { changed: ["scripts/a.ts"] }
  }

  for (const [title, { changed, extras }] of Object.entries(scenarios)) {
    void it(`puts every selected check of a ${title} change in exactly one stage, in stage order`, async () => {
      const specs = specsFor(changed, extras)
      const ran: string[] = []
      const staged = stagedFrom(specs, (name) => fake(name, ran))
      assert.equal(staged.length, specs.length)
      const run = await withDirectoryResult((dir) => runStaged(staged, dir))
      assert.deepEqual([...ran].sort(), specs.map((spec) => spec.name).sort())
      assert.deepEqual(run.results.map((result) => result.name).sort(), [...ran].sort())
      const stages = run.results.map((result) => result.stage ?? 0)
      assert.deepEqual(stages, [...stages].sort())
      assert.ok(stages.every((stage) => stage >= 1 && stage <= 3))
      assert.equal(run.notRun.length, 0)
    })
  }

  void it("puts extras last and in the tests stage even when they look like standing checks", () => {
    const specs = specsFor(["docs/a.md"], ["pnpm lint"])
    const staged = stagedFrom(specs, (name) => fake(name, []))
    assert.equal(staged.at(-1)?.stage, 3)
  })

  const mixed = specsFor(
    ["docs/a.md", "scripts/a.ts", "packages/domain/a.ts", "packages/frontend/a.ts", ".agents/a.md"],
    ["echo extra"]
  )
  const dprintName = mixed.find((spec) => spec.name.startsWith("pnpm exec dprint check"))?.name ?? "missing"

  void it("places every check in its stage", () => {
    const expected: Readonly<Record<string, number>> = {
      [dprintName]: 1,
      "echo extra": 3,
      [guideLinkCheckName]: 1,
      [linkCheckName]: 1,
      "pnpm --filter @x/domain run test": 3,
      "pnpm --filter @x/frontend run test:integration": 3,
      "pnpm --filter @x/frontend run test:unit": 3,
      "pnpm build": 2,
      "pnpm check:changes": 2,
      "pnpm check:health": 2,
      "pnpm check:unused": 2,
      "pnpm format:check": 1,
      "pnpm lint": 1,
      "pnpm test:tooling": 3,
      "pnpm typecheck": 1
    }
    assert.deepEqual(Object.fromEntries(mixed.map((spec) => [spec.name, spec.stage])), expected)
  })

  void it("chains the checks of each stage by shared output", () => {
    const staged = stagedFrom(mixed, (name) => fake(name, []))
    const chains = (stage: number) =>
      chainsOf(staged.filter((item) => item.stage === stage)).map((chain) => chain.map((item) => item.check.name))
    assert.deepEqual(chains(2), [["pnpm build", "pnpm check:unused", "pnpm check:health", "pnpm check:changes"]])
    const one = chains(1)
    assert.equal(one.length, 5)
    assert.ok(one.some((chain) => chain.join() === "pnpm typecheck,pnpm lint"))
    for (const alone of ["pnpm format:check", dprintName, linkCheckName, guideLinkCheckName]) {
      assert.ok(one.some((chain) => chain.length === 1 && chain[0] === alone))
    }
    assert.equal(chains(3).length, 1)
  })

  void it("starts no later stage after a failed check and reports each later check as not run", async () => {
    const specs = specsFor(["scripts/a.ts"], ["echo extra"])
    const ran: string[] = []
    const staged = stagedFrom(specs, (name) => fake(name, ran, name === "pnpm lint" ? 1 : 0))
    const run = await withDirectoryResult((dir) => runStaged(staged, dir))
    assert.deepEqual([...ran].sort(), [guideLinkCheckName, "pnpm format:check", "pnpm lint", "pnpm typecheck"])
    assert.deepEqual(run.notRun.map((entry) => entry.name), [
      "pnpm build",
      "pnpm check:unused",
      "pnpm check:health",
      "pnpm check:changes",
      "pnpm test:tooling",
      "echo extra"
    ])
    assert.ok(run.notRun.every((entry) => entry.reason === "an earlier stage failed"))
    const report = { approval: [], changed: [], notRun: run.notRun, results: run.results, tree: [] }
    assert.equal(passed(report), false)
    assert.match(formatReport(report), /^Not run: pnpm build: an earlier stage failed/m)
  })

  void it("runs checks that share no output together and checks that share one in order", async () => {
    const specs = specsFor(["docs/a.md"]).filter((spec) => /typecheck|lint|format/.test(spec.name))
    const log: string[] = []
    let open = (): void => undefined
    const gate = new Promise<void>((resolve) => {
      open = resolve
    })
    const timeout = new Promise<string>((resolve) =>
      setTimeout(() => {
        resolve("timeout")
      }, 5000).unref()
    )
    const checks = stagedFrom(specs, (name) => ({
      name,
      run: async () => {
        log.push(`${name} start`)
        if (name === "pnpm typecheck") {
          log.push(`typecheck gate ${await Promise.race([gate.then(() => "open"), timeout])}`)
        }
        if (name === "pnpm format:check") open()
        log.push(`${name} end`)
        return pass
      }
    }))
    await withDirectoryResult((dir) => runStaged(checks, dir))
    const stageOne = log.filter((line) => /typecheck|lint|format/.test(line))
    assert.deepEqual(stageOne, [
      "pnpm typecheck start",
      "pnpm format:check start",
      "pnpm format:check end",
      "typecheck gate open",
      "pnpm typecheck end",
      "pnpm lint start",
      "pnpm lint end"
    ])
  })
})

const withDirectoryResult = async <T>(use: (dir: string) => Promise<T>): Promise<T> => {
  const dir = mkdtempSync(join(tmpdir(), "check-task-test-"))
  try {
    return await use(dir)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

void describe("fix round", () => {
  const setup = async (use: (repo: ReturnType<typeof sampleRepo>, out: string, full: string) => Promise<void>) => {
    const repo = sampleRepo()
    const out = mkdtempSync(join(tmpdir(), "check-task-out-"))
    try {
      const full = repo.commit("tooling", {
        "package.json": "{\"scripts\":{\"test:tooling\":\"true\"}}\n",
        "scripts/a.ts": "export const a = 1\n"
      })
      await use(repo, out, full)
    } finally {
      repo.remove()
      rmSync(out, { force: true, recursive: true })
    }
  }

  const options = (dir: string, out: string, since?: string) => ({ base: "main", cwd: dir, extras: [], out, since })

  void it("carries the full pass's tooling test forward on a Markdown-only change", async () => {
    await setup(async (repo, out, full) => {
      const first = await checkTask(options(repo.dir, out), [trueCheck])
      assert.equal(first.ok, true)
      assert.match(first.report, /^Pass: full$/m)
      assert.match(first.report, /- pnpm test:tooling: passed/)
      repo.commit("fix", { "docs/a.md": "# A\n" })
      const round = await checkTask(options(repo.dir, out, full), [trueCheck])
      assert.equal(round.ok, true)
      assert.match(round.report, new RegExp(`^Pass: fix round since ${full.slice(0, 12)}$`, "m"))
      assert.doesNotMatch(round.report, /- pnpm test:tooling: /)
      assert.match(round.report, /- links: changed Markdown.*: passed/)
      assert.match(round.report, new RegExp(`^Carried forward: pnpm test:tooling \\(from ${full.slice(0, 12)}\\)`, "m"))
    })
  })

  void it("is refused with no record", async () => {
    await setup(async (repo, out, full) => {
      await assert.rejects(checkTask(options(repo.dir, out, full), [trueCheck]), /run a full pass/)
    })
  })

  void it("is refused when the full pass failed", async () => {
    await setup(async (repo, out, full) => {
      assert.equal((await checkTask(options(repo.dir, out), [{ command: "exit 1", keys: [], stage: 3 }])).ok, false)
      await assert.rejects(checkTask(options(repo.dir, out, full), [trueCheck]), /run a full pass/)
    })
  })

  void it("is refused after the merge base changes", async () => {
    await setup(async (repo, out, full) => {
      await checkTask(options(repo.dir, out), [trueCheck])
      repo.git("checkout", "--quiet", "main")
      repo.commit("main moves", { "other.txt": "x\n" })
      repo.git("checkout", "--quiet", "-")
      repo.git("merge", "--quiet", "--no-edit", "main")
      await assert.rejects(checkTask(options(repo.dir, out, full), [trueCheck]), /merge base.*run a full pass/)
    })
  })

  void it("is refused when the stage definition fingerprint differs", async () => {
    await setup(async (repo, out, full) => {
      await checkTask(options(repo.dir, out), [trueCheck])
      const file = join(
        repo.git("rev-parse", "--absolute-git-dir"),
        "check-task",
        `${repo.git("rev-parse", `${full}^{tree}`)}.json`
      )
      const record = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>
      writeFileSync(file, JSON.stringify({ ...record, fingerprint: "other" }))
      await assert.rejects(checkTask(options(repo.dir, out, full), [trueCheck]), /definition changed.*run a full pass/)
    })
  })
})
