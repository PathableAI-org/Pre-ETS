import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import {
  type ChangeSet,
  type Classification,
  classifyRisk,
  loadRiskConfig,
  parseTaskFile,
  readChangeSet,
  readRequirements,
  type Requirement,
  resolveInputs
} from "../../scripts/risk.ts"
import { sampleRepo } from "./support.ts"

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const fixtures = join(root, "tests", "tooling", "fixtures", "risk")
const cases = join(fixtures, "cases")

interface Case {
  readonly changes: ChangeSet
  readonly expected: Classification
  readonly name: string
  readonly requirements: readonly Requirement[]
}

const requirementFixture = readFileSync(join(fixtures, "requirements", "PREETS-TENANT-009.md"), "utf8")

void describe("risk classification of a change set", () => {
  for (const file of readdirSync(cases).filter((name) => name.endsWith(".json")).sort()) {
    const fixture = JSON.parse(readFileSync(join(cases, file), "utf8")) as Case
    void it(fixture.name, () => {
      assert.deepEqual(classifyRisk(fixture.changes, loadRiskConfig(), fixture.requirements), fixture.expected)
    })
  }
})

void describe("telemetry reversibility floor by added line", () => {
  const table: readonly (readonly [string, readonly string[]])[] = [
    ["R3", ["trace.getActiveSpan()?.setAttribute(\"preets.visit.id\", id)"]],
    ["R3", ["currentSpan.setAttribute(\"preets.tenant\", alias)"]],
    ["R3", ["span", "  .setAttribute(\"preets.tenant\", alias)"]],
    ["R3", ["yield* span.attribute(\"preets.visit.id\", id)"]],
    ["R3", ["span.event(\"visit.created\", now, { \"preets.visit.id\": id })"]],
    ["R3", ["yield* Effect.annotateCurrentSpan(\"preets.visit.id\", id)"]],
    ["R3", ["Effect.annotateLogsScoped({ \"preets.visit.id\": id })"]],
    ["R3", ["Effect.withSpan(\"Visit.create\", { attributes })"]],
    ["R3", ["Effect.withSpan(\"Visit.create\", {", "  attributes: { \"preets.visit.id\": id }", "})"]],
    ["R3", ["attributes: { \"preets.visit.id\": id },"]],
    ["R3", ["resourceAttributes: { \"service.name\": \"backend\" }"]],
    ["R3", ["spanProcessor: new BatchSpanProcessor(new OTLPTraceExporter({ url }))"]],
    ["R3", ["new SimpleSpanProcessor(new ConsoleSpanExporter())"]],
    ["R3", ["Otlp.layerJson({ baseUrl, resource: { serviceName: \"backend\" } })"]],
    ["R3", ["OtlpTracer.layer({ url })"]],
    ["R3", ["import { OtlpProxy } from \"effect/observability\""]],
    ["R3", ["OtlpProxy.layer({ headers })"]],
    ["R3", ["PrometheusMetrics.layerHttp({ path: \"/metrics\" })"]],
    ["R3", ["OtlpResource.make({ serviceName: \"backend\" })"]],
    ["R3", ["new PrometheusExporter({ port })"]],
    ["R3", ["tracer().startSpan(fact.name, { attributes: fact.attributes, startTime })"]],
    ["R3", ["Effect.withSpan(effect, \"Visit.create\", { attributes })"]],
    ["R3", ["Effect.withSpan(spanName, { attributes: { visitId: id } })"]],
    ["R3", ["const attributes = { \"preets.visit.id\": id }"]],
    ["R3", ["failTenant(cause, { \"preets.tenant.alias\": alias })"]],
    ["R1", ["export const listReports = Effect.fn(\"Report.list\")(function* () {})"]],
    ["R1", ["el.setAttribute(\"aria-expanded\", \"true\")"]],
    ["R1", ["control.setAttribute(\"aria-describedby\", id)"]],
    ["R1", ["// Unlike withSpan, this helper only formats dates."]],
    ["R1", [" * Calls annotateCurrentSpan once."]],
    ["R1", ["attributes: Schema.Record(Schema.String, Schema.String),"]],
    ["R1", ["attributes: { src: \"logo.png\" }"]],
    ["R1", ["attributes: { version: \"1.2.3\" }"]],
    ["R1", ["const ReportExporter = Layer.succeed(Exporter, exporter)"]]
  ]
  for (const [floor, lines] of table) {
    void it(`${floor} for ${lines.join(" / ")}`, () => {
      const changes: ChangeSet = {
        base: "base",
        files: [{ addedLines: lines, path: "packages/backend/src/foo.ts", status: "M" }],
        head: "head"
      }
      assert.equal(classifyRisk(changes, loadRiskConfig(), []).reversibility.floor, floor)
    })
  }

  void it("reports the matched text of each pattern as the reason", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["Effect.withSpan(\"Visit.create\", { attributes })", "withSpan"],
      ["const attributes = { \"preets.visit.id\": id }", "preets.visit.id"]
    ]
    for (const [line, match] of cases) {
      const changes: ChangeSet = {
        base: "base",
        files: [{ addedLines: [line], path: "packages/backend/src/foo.ts", status: "M" }],
        head: "head"
      }
      assert.deepEqual(classifyRisk(changes, loadRiskConfig(), []).reversibility.reasons, [
        `packages/backend/src/foo.ts: telemetry attribute or exporter (${match})`
      ])
    }
  })

  void it("reports the earlier pattern in config order when several match", () => {
    const changes: ChangeSet = {
      base: "base",
      files: [{
        addedLines: ["const a = { \"preets.a\": 1 }", "Effect.withSpan(\"x\", { attributes: a })"],
        path: "packages/backend/src/foo.ts",
        status: "M"
      }],
      head: "head"
    }
    assert.deepEqual(classifyRisk(changes, loadRiskConfig(), []).reversibility.reasons, [
      "packages/backend/src/foo.ts: telemetry attribute or exporter (withSpan)"
    ])
  })
})

void describe("reading requirements from a revision", () => {
  const repo = sampleRepo()
  after(repo.remove)
  repo.commit("requirement", { "docs/requirements/tenant/PREETS-TENANT-009.md": requirementFixture })

  void it("parses the frontmatter id and classifications", () => {
    assert.deepEqual(readRequirements(repo.dir, "HEAD", ["PREETS-TENANT-009"]), [
      { classifications: ["Functional", "Security"], id: "PREETS-TENANT-009" }
    ])
  })

  void it("throws naming each unknown ID", () => {
    assert.throws(
      () => readRequirements(repo.dir, "HEAD", ["PREETS-TENANT-009", "PREETS-NOPE-001"]),
      /PREETS-NOPE-001/
    )
  })

  void it("reads a change set with added lines", () => {
    const base = repo.git("rev-parse", "HEAD")
    repo.commit("migration", { "packages/backend/migrations/V1__x.sql": "SELECT 1;\n" })
    const changes = readChangeSet(repo.dir, base, "HEAD", loadRiskConfig())
    assert.deepEqual(changes.files, [
      { addedLines: ["SELECT 1;"], path: "packages/backend/migrations/V1__x.sql", status: "A" }
    ])
  })

  void it("fills before and after of a modified package.json and requires the architecture reviewer", () => {
    repo.commit("package", { "packages/frontend/package.json": "{\"dependencies\":{\"a\":\"1.0.0\"}}\n" })
    const base = repo.git("rev-parse", "HEAD")
    repo.commit("dependency", {
      "packages/frontend/package.json": "{\"dependencies\":{\"a\":\"1.0.0\",\"b\":\"2.0.0\"}}\n"
    })
    const config = loadRiskConfig()
    const changes = readChangeSet(repo.dir, base, "HEAD", config)
    assert.equal(changes.files[0]?.before, "{\"dependencies\":{\"a\":\"1.0.0\"}}\n")
    assert.equal(changes.files[0].after, "{\"dependencies\":{\"a\":\"1.0.0\",\"b\":\"2.0.0\"}}\n")
    const architecture = classifyRisk(changes, config, []).required.find((role) =>
      role.role === "architecture-reviewer"
    )
    assert.deepEqual(architecture?.reasons, ["packages/frontend/package.json: new dependency b"])
  })

  void it("reads before at the merge base when base advanced with the same dependency", () => {
    const pkg = (dependencies: string): string => `{"dependencies":{${dependencies}}}\n`
    repo.git("checkout", "--quiet", "main")
    repo.commit("package", { "packages/frontend/package.json": pkg("") })
    repo.git("checkout", "--quiet", "-b", "diverged")
    repo.git("checkout", "--quiet", "main")
    repo.commit("base adds b", { "packages/frontend/package.json": pkg("\"b\":\"2.0.0\"") })
    repo.git("checkout", "--quiet", "diverged")
    repo.commit("branch adds b", { "packages/frontend/package.json": pkg("\"b\":\"2.0.0\"") })
    const config = loadRiskConfig()
    const changes = readChangeSet(repo.dir, "main", "HEAD", config)
    const architecture = classifyRisk(changes, config, []).required.find((role) =>
      role.role === "architecture-reviewer"
    )
    assert.deepEqual(architecture?.reasons, ["packages/frontend/package.json: new dependency b"])
  })

  void it("reports a git mv as a rename with its previous path", () => {
    repo.commit("original", { "src/old-name.ts": "export const value = 1\nexport const other = 2\n" })
    const base = repo.git("rev-parse", "HEAD")
    repo.git("mv", "src/old-name.ts", "src/new-name.ts")
    repo.git("commit", "--quiet", "--message", "rename")
    const changes = readChangeSet(repo.dir, base, "HEAD", loadRiskConfig())
    assert.deepEqual(changes.files.map(({ path, previousPath, status }) => ({ path, previousPath, status })), [
      { path: "src/new-name.ts", previousPath: "src/old-name.ts", status: "R" }
    ])
  })
})

void describe("the classify command", () => {
  const repo = sampleRepo()
  after(repo.remove)
  repo.commit("requirement", { "docs/requirements/tenant/PREETS-TENANT-009.md": requirementFixture })
  repo.git("checkout", "--quiet", "-b", "change")
  repo.commit("session change", { "packages/frontend-services/src/session/store.ts": "export const store = 1\n" })

  const classify = (...args: readonly string[]) =>
    spawnSync("node", [join(root, "scripts", "classify.ts"), ...args], { cwd: repo.dir, encoding: "utf8" })

  void it("prints the floors and required roles as JSON", () => {
    const result = classify("--base", "main", "--head", "HEAD", "--requirements", "PREETS-TENANT-009")
    assert.equal(result.status, 0, result.stderr)
    const output = JSON.parse(result.stdout) as Classification
    assert.equal(output.blastRadius.floor, "B3")
    assert.equal(output.data.floor, "D2")
    assert.equal(output.reversibility.floor, "R1")
    assert.equal(output.regulatory, "PREETS-TENANT-009 (Security)")
    assert.deepEqual(output.required.map((role) => role.role), [
      "code-reviewer",
      "scope-reviewer",
      "security-reviewer",
      "architecture-reviewer",
      "verifier"
    ])
  })

  void it("reads the regulatory attribute from the requirements of a task file", () => {
    const dir = mkdtempSync(join(tmpdir(), "classify-regulatory-"))
    try {
      const path = join(dir, "task.md")
      writeFileSync(path, taskText("PREETS-TENANT-009 AC1", "no", "none"))
      const result = classify("--base", "main", "--head", "HEAD", "--task", path)
      assert.equal(result.status, 0, result.stderr)
      assert.equal((JSON.parse(result.stdout) as Classification).regulatory, "PREETS-TENANT-009 (Security)")
    } finally {
      rmSync(dir, { force: true, recursive: true })
    }
  })

  void it("exits 2 with the usage line when --head is missing", () => {
    const result = classify("--base", "main")
    assert.equal(result.status, 2)
    assert.match(result.stderr, /usage: pnpm classify/)
  })

  void it("exits 2 naming an unknown requirement", () => {
    const result = classify("--base", "main", "--head", "HEAD", "--requirements", "PREETS-NOPE-001")
    assert.equal(result.status, 2)
    assert.match(result.stderr, /PREETS-NOPE-001/)
  })
})

const taskText = (requirements: string, noBehavior: string, added: string): string =>
  `---\nrequirements: ${requirements}\nno-behavior: ${noBehavior}\nadded-reviewers: ${added}\n---\n\n# Task\n`

void describe("the final reviewer list", () => {
  const config = loadRiskConfig()
  const change = (path: string): ChangeSet => ({
    base: "b",
    files: [{ addedLines: ["export const a = 1"], path, status: "M" }],
    head: "h"
  })
  const task = (text: string) => ({ ...parseTaskFile(text), path: "task.md" })
  const names = (result: Classification) => result.required.map((role) => role.role)
  const session = change("packages/frontend-services/src/session/store.ts")
  const plain = change("src/plain.ts")

  void it("matches the three-argument result without the new inputs", () => {
    assert.deepEqual(classifyRisk(session, config, [], undefined), classifyRisk(session, config, []))
    assert.deepEqual(classifyRisk(session, config, [], {}), classifyRisk(session, config, []))
    assert.equal("values" in classifyRisk(session, config, []), false)
  })

  void it("removes the verifier for no-behavior: yes and lists it under removed", () => {
    const result = classifyRisk(session, config, [], { task: task(taskText("none", "yes", "none")) })
    assert.equal(names(result).includes("verifier"), false)
    const verifier = classifyRisk(session, config, []).required.find((role) => role.role === "verifier")
    assert.deepEqual(result.removed, [
      { reasons: [...(verifier?.reasons ?? []), "task file: no-behavior: yes"].sort(), role: "verifier" }
    ])
  })

  void it("keeps the checker for orchestration guidance under no-behavior: yes", () => {
    const result = classifyRisk(change(".agents/agent-rules.md"), config, [], {
      task: task(taskText("none", "yes", "none"))
    })
    assert.deepEqual(result.required.find((role) => role.role === "checker"), {
      reasons: [".agents/agent-rules.md: orchestration guidance"],
      role: "checker"
    })
  })

  void it("requires the architecture reviewer for a guardrail path without raising a floor", () => {
    const result = classifyRisk(change(".claude/agents/code-reviewer.md"), config, [])
    assert.deepEqual(result.required.find((role) => role.role === "architecture-reviewer")?.reasons, [
      ".claude/agents/code-reviewer.md: agent guardrails"
    ])
    assert.equal(result.blastRadius.floor, "B1")
    assert.equal(names(result).includes("verifier"), false)
    assert.equal(
      names(classifyRisk(change("docs/engineering/x.md"), config, [])).includes("architecture-reviewer"),
      false
    )
  })

  for (
    const path of [".agents/roles/code-reviewer.md", ".agents/orchestration.yml", ".agents/verification-harness.md"]
  ) {
    void it(`requires the architecture reviewer for ${path} as an agent guardrail`, () => {
      assert.deepEqual(
        classifyRisk(change(path), config, []).required.find((role) => role.role === "architecture-reviewer")?.reasons,
        [`${path}: agent guardrails`]
      )
    })
  }

  void it("adds a reviewer named by its short name, with a reason", () => {
    const result = classifyRisk(plain, config, [], { task: task(taskText("none", "no", "architecture")) })
    assert.deepEqual(result.required.find((role) => role.role === "architecture-reviewer"), {
      reasons: ["task file: added-reviewers"],
      role: "architecture-reviewer"
    })
    assert.deepEqual(result.removed, [])
  })

  void it("adds the roles a raised value requires, saying it was raised", () => {
    const result = classifyRisk(plain, config, [], { raised: { blastRadius: "B3" } })
    assert.deepEqual(result.values, { blastRadius: "B3", data: "D0", reversibility: "R1" })
    const architecture = result.required.find((role) => role.role === "architecture-reviewer")
    assert.deepEqual(architecture?.reasons, ["blast radius B3 (raised above floor B1)"])
    assert.equal(names(result).includes("verifier"), true)
    assert.equal(result.blastRadius.floor, "B1")
  })

  void it("reads none and requirement IDs with AC numbers from the task file", () => {
    assert.deepEqual(parseTaskFile(taskText("none", "no", "none")).requirements, [])
    const parsed = parseTaskFile(taskText("PREETS-TENANT-009 AC1, AC3; PREETS-VISIT-002 AC2", "no", "code, ux"))
    assert.deepEqual(parsed.requirements, ["PREETS-TENANT-009", "PREETS-VISIT-002"])
    assert.deepEqual(parsed.addedReviewers, ["code-reviewer", "ux-reviewer"])
  })

  void it("rejects a malformed requirement ID instead of dropping it", () => {
    assert.throws(
      () => parseTaskFile(taskText("PREETS-VISIT-002 AC1; PREETS-SESSION-xyz AC2", "no", "none")),
      /PREETS-SESSION-xyz/
    )
    assert.throws(() => parseTaskFile(taskText("PREETS-SESSION-001oops", "no", "none")), /PREETS-SESSION-001oops/)
  })

  void it("reads the IDs from a value with AC ranges and free words", () => {
    const value = "PREETS-SESSION-006 AC1–3, PREETS-SESSION-008 AC4, and PREETS-SESSION-013 AC2 at current"
    assert.deepEqual(parseTaskFile(taskText(value, "no", "none")).requirements, [
      "PREETS-SESSION-006",
      "PREETS-SESSION-008",
      "PREETS-SESSION-013"
    ])
  })

  void it("reads IDs wrapped in backticks, brackets, quotes or bold, and before a colon", () => {
    const ids = (value: string): readonly string[] => parseTaskFile(taskText(value, "no", "none")).requirements
    assert.deepEqual(ids("`PREETS-HIPAA-001`, PREETS-SESSION-006 AC1"), ["PREETS-HIPAA-001", "PREETS-SESSION-006"])
    assert.deepEqual(ids("[PREETS-HIPAA-001]"), ["PREETS-HIPAA-001"])
    assert.deepEqual(ids("\"PREETS-HIPAA-001\""), ["PREETS-HIPAA-001"])
    assert.deepEqual(ids("**PREETS-HIPAA-001**"), ["PREETS-HIPAA-001"])
    assert.deepEqual(ids("PREETS-SESSION-006: AC1"), ["PREETS-SESSION-006"])
  })

  void it("rejects a wrapped malformed requirement ID", () => {
    assert.throws(
      () => parseTaskFile(taskText("PREETS-HIPAA-001, `PREETS-SESSION-xyz`", "no", "none")),
      /malformed requirement ID PREETS-SESSION-xyz/
    )
  })

  void it("rejects a raise below its floor, an unknown reviewer, and a contradictory task file", () => {
    assert.throws(() => classifyRisk(session, config, [], { raised: { blastRadius: "B2" } }), /below/)
    assert.throws(() => parseTaskFile(taskText("none", "no", "wizard")), /unknown reviewer name wizard/)
    assert.throws(() => parseTaskFile(taskText("none", "no", "checker")), /unknown reviewer name checker/)
    assert.throws(() => parseTaskFile(taskText("none", "yes", "verifier")), /no-behavior is yes/)
    assert.throws(() => parseTaskFile(taskText("PREETS", "no", "none")), /no requirement ID/)
    assert.throws(() => parseTaskFile("---\nrequirements: none\n---\n"), /missing front matter key no-behavior/)
  })

  void it("accepts a raise equal to the floor and changes nothing", () => {
    const result = classifyRisk(session, config, [], { raised: { blastRadius: "B3" } })
    assert.deepEqual(result.required, classifyRisk(session, config, []).required)
  })

  void describe("through the command", () => {
    const repo = sampleRepo()
    const dir = mkdtempSync(join(tmpdir(), "classify-task-"))
    after(() => {
      repo.remove()
      rmSync(dir, { force: true, recursive: true })
    })
    repo.git("checkout", "--quiet", "-b", "change")
    repo.commit("plain change", { "src/plain.ts": "export const a = 1\n" })
    const run = (...args: readonly string[]) =>
      spawnSync("node", [join(root, "scripts", "classify.ts"), "--base", "main", "--head", "HEAD", ...args], {
        cwd: repo.dir,
        encoding: "utf8"
      })

    void it("prints the final list for a task file and --raise", () => {
      const path = join(dir, "task.md")
      writeFileSync(path, taskText("none", "yes", "ux"))
      const result = run("--task", path, "--raise", "B3,R2")
      assert.equal(result.status, 0, result.stderr)
      const output = JSON.parse(result.stdout) as Classification
      assert.deepEqual(output.required.map((role) => role.role), [
        "code-reviewer",
        "scope-reviewer",
        "architecture-reviewer",
        "ux-reviewer"
      ])
      assert.deepEqual(output.removed?.map((role) => role.role), ["verifier"])
      assert.deepEqual(output.values, { blastRadius: "B3", data: "D0", reversibility: "R2" })
      assert.deepEqual(output.raised, { blastRadius: "B3", reversibility: "R2" })
      assert.equal(output.task?.path, path)
    })

    void it("exits 2 for --task with --requirements", () => {
      const path = join(dir, "task.md")
      writeFileSync(path, taskText("none", "no", "none"))
      const result = run("--task", path, "--requirements", "PREETS-TENANT-009")
      assert.equal(result.status, 2)
      assert.match(result.stderr, /requirements come from the task file/)
    })
  })
})

void describe("resolving classifier inputs", () => {
  const read = (): string => taskText("PREETS-TENANT-009", "no", "none")
  const none = { ids: [], raises: [], task: undefined }

  void it("passes requirement IDs through with no task or raise", () => {
    const result = resolveInputs({ ...none, ids: ["PREETS-A-001"] }, read)
    assert.deepEqual(result, { adjustments: { raised: undefined, task: undefined }, ids: ["PREETS-A-001"] })
  })

  void it("takes the requirements and path from the task file", () => {
    const result = resolveInputs({ ...none, task: "t.md" }, read)
    assert.deepEqual(result.ids, ["PREETS-TENANT-009"])
    assert.equal(result.adjustments.task?.path, "t.md")
    assert.equal(result.adjustments.raised, undefined)
  })

  void it("parses a raise alone", () => {
    const result = resolveInputs({ ...none, raises: ["B3"] }, read)
    assert.deepEqual(result.adjustments.raised, { blastRadius: "B3" })
    assert.equal(result.adjustments.task, undefined)
  })

  void it("combines a task and a raise", () => {
    const result = resolveInputs({ ...none, raises: ["D2"], task: "t.md" }, read)
    assert.deepEqual(result.adjustments.raised, { data: "D2" })
    assert.deepEqual(result.ids, ["PREETS-TENANT-009"])
  })

  void it("rejects --task with --requirements", () => {
    assert.throws(
      () => resolveInputs({ ...none, ids: ["PREETS-A-001"], task: "t.md" }, read),
      /--task and --requirements/
    )
  })
})

void describe("the checker for orchestration guidance", () => {
  const config = loadRiskConfig()
  const checker = (path: string) =>
    classifyRisk({ base: "b", files: [{ addedLines: [], path, status: "M" }], head: "h" }, config, []).required.find((
      role
    ) => role.role === "checker")

  for (
    const path of [
      ".agents/skills/orchestrate/review.md",
      ".agents/agent-rules.md",
      ".agents/roles/code-reviewer.md",
      ".agents/orchestration.yml",
      ".agents/verification-harness.md",
      ".claude/agents/checker.md",
      "docs/engineering/orchestration-scenarios.md",
      ".claude/skills/orchestrate"
    ]
  ) {
    void it(`lists the checker for ${path}`, () => {
      assert.deepEqual(checker(path), { reasons: [`${path}: orchestration guidance`], role: "checker" })
    })
  }

  for (const path of ["docs/engineering/fallow.md", ".agents/skills/drift-review/SKILL.md"]) {
    void it(`does not list the checker for ${path}`, () => {
      assert.equal(checker(path), undefined)
    })
  }
})

void describe("the classify command with --paths", () => {
  const repo = sampleRepo()
  const dir = mkdtempSync(join(tmpdir(), "classify-paths-"))
  after(() => {
    repo.remove()
    rmSync(dir, { force: true, recursive: true })
  })
  repo.commit("tracked files", {
    "docs/requirements/tenant/PREETS-TENANT-009.md": requirementFixture,
    "packages/frontend-services/src/session/other.ts": "export const other = 1\n",
    "packages/frontend-services/src/session/store.ts": "export const store = 1\n",
    "src/plain.ts": "export const plain = 1\n"
  })
  const run = (...args: readonly string[]) =>
    spawnSync("node", [join(root, "scripts", "classify.ts"), ...args], { cwd: repo.dir, encoding: "utf8" })
  const parse = (...args: readonly string[]) => {
    const result = run(...args)
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout) as Classification & {
      readonly files: readonly string[]
      readonly newFiles: readonly string[]
      readonly notPredicted: readonly string[]
      readonly paths: readonly string[]
    }
  }
  const names = (output: Classification) => output.required.map((role) => role.role)

  void it("expands a glob against tracked files and reports paths, files and notPredicted", () => {
    const output = parse("--paths", "packages/frontend-services/src/session/*.ts,src/plain.ts", "--paths", "src/*.ts")
    assert.deepEqual(output.paths, ["packages/frontend-services/src/session/*.ts", "src/plain.ts", "src/*.ts"])
    assert.deepEqual(output.files, [
      "packages/frontend-services/src/session/other.ts",
      "packages/frontend-services/src/session/store.ts",
      "src/app.ts",
      "src/plain.ts"
    ])
    assert.equal(output.notPredicted.length, 4)
    assert.equal("base" in output, false)
    assert.equal(output.blastRadius.floor, "B3")
    assert.deepEqual(output.newFiles, [])
  })

  void it("lists a mistyped path once, in order, under newFiles", () => {
    const output = parse("--paths", "src/plian.ts, src/plain.ts,src/plian.ts,docs/new.md")
    assert.deepEqual(output.newFiles, ["src/plian.ts", "docs/new.md"])
  })

  void it("takes an unmatched pattern as a new file", () => {
    const output = parse("--paths", "packages/x/package.json")
    assert.deepEqual(output.files, ["packages/x/package.json"])
    assert.deepEqual(output.newFiles, ["packages/x/package.json"])
    assert.equal(names(output).includes("architecture-reviewer"), true)
  })

  void it("gives floors and the required list with --requirements", () => {
    const output = parse(
      "--paths",
      "packages/frontend-services/src/session/store.ts",
      "--requirements",
      "PREETS-TENANT-009"
    )
    assert.equal(output.regulatory, "PREETS-TENANT-009 (Security)")
    assert.equal(names(output).includes("security-reviewer"), true)
    assert.equal(names(output).includes("verifier"), true)
  })

  void it("reads the task file's requirements with --task", () => {
    const path = join(dir, "task.md")
    writeFileSync(path, taskText("PREETS-TENANT-009", "no", "none"))
    const output = parse("--paths", "src/plain.ts", "--task", path)
    assert.equal(output.regulatory, "PREETS-TENANT-009 (Security)")
    assert.equal(names(output).includes("verifier"), true)
    assert.equal(output.task?.path, path)
  })

  void it("trims whitespace around comma-separated paths", () => {
    const output = parse("--paths", "src/plain.ts, packages/frontend-services/src/session/store.ts ,, ")
    assert.deepEqual(output.files, ["packages/frontend-services/src/session/store.ts", "src/plain.ts"])
  })

  void it("expands a directory pattern to its tracked files and gives its floors", () => {
    for (const pattern of ["packages/frontend-services/src/session", "packages/frontend-services/src/session/"]) {
      const output = parse("--paths", pattern)
      assert.deepEqual(output.files, [
        "packages/frontend-services/src/session/other.ts",
        "packages/frontend-services/src/session/store.ts"
      ])
      assert.equal(output.blastRadius.floor, "B3")
    }
  })

  void it("removes leading ./ segments from a pattern before expanding it", () => {
    const plain = parse("--paths", "packages/frontend-services/src/session")
    const output = parse("--paths", "./packages/frontend-services/src/session")
    assert.deepEqual(output.paths, ["packages/frontend-services/src/session"])
    assert.deepEqual(output.files, plain.files)
    assert.equal(output.blastRadius.floor, plain.blastRadius.floor)
    assert.deepEqual(output.newFiles, [])
    assert.deepEqual(parse("--paths", "././src/plain.ts").files, ["src/plain.ts"])
  })

  void it("exits 2 with the usage line for a --paths with only empty items", () => {
    for (const args of [
      ["--paths", " , "],
      ["--paths", " , ", "--base", "main", "--head", "HEAD"]
    ]) {
      const result = run(...args)
      assert.equal(result.status, 2)
      assert.match(result.stderr, /usage: pnpm classify/)
    }
  })

  void it("treats a file added after --head as a new file there", () => {
    repo.commit("later", { "late/only.ts": "export const late = 1\n" })
    assert.deepEqual(parse("--paths", "late/*.ts").files, ["late/only.ts"])
    assert.deepEqual(parse("--paths", "late/*.ts", "--head", "HEAD~1").files, ["late/*.ts"])
  })

  void it("applies --raise", () => {
    const output = parse("--paths", "src/plain.ts", "--raise", "B3")
    assert.equal(output.values?.blastRadius, "B3")
    assert.equal(names(output).includes("architecture-reviewer"), true)
  })

  void it("exits 2 for --paths with --base", () => {
    const result = run("--paths", "src/plain.ts", "--base", "main")
    assert.equal(result.status, 2)
    assert.match(result.stderr, /mutually exclusive/)
  })
})
