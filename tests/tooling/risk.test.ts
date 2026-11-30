import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import {
  type ChangeSet,
  type Classification,
  classifyRisk,
  loadRiskConfig,
  readChangeSet,
  readRequirements,
  type Requirement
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
