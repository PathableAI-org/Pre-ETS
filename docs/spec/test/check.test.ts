import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { copyFileSync, rmSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"

const workspace = resolve(dirname(import.meta.filename), "..")
const fixtures = join(workspace, "test/fixtures")
const sharedRequirements = join(fixtures, "requirements")

const runCheck = (root: string, requirements: string): { output: string; status: null | number } => {
  const result = spawnSync("node", [
    join(workspace, "scripts/check.ts"),
    "--root",
    root,
    "--requirements",
    requirements
  ], { encoding: "utf8" })
  return { output: `${result.stdout}${result.stderr}`, status: result.status }
}

const expectFailure = (name: string, expected: RegExp, requirements = sharedRequirements): void => {
  const { output, status } = runCheck(join(fixtures, name), requirements)
  assert.notEqual(status, 0, output)
  assert.match(output, expected)
}

const failing: readonly (readonly [string, RegExp])[] = [
  ["type_error", /FAIL typecheck \S+type_error\.qnt: /],
  ["broken_invariant", /FAIL run \S+broken_invariant\.qnt: invariant belowTwo violated/],
  ["broken_invariant_tlc", /FAIL verify \S+broken_invariant_tlc\.qnt: Invariant \w+ is violated/],
  ["unreachable_observation", /FAIL observation neverHundred \S+: observation neverHundred not reached/],
  ["failing_test", /FAIL test \S+failing_test\.qnt: /],
  ["missing_citation", /FAIL lint \S+: property nonNegative has no citation or technical tag/],
  ["unknown_requirement", /FAIL lint \S+: unknown requirement PREETS-FIXTURE-999/],
  ["technical_word", /FAIL lint \S+: property nonNegative has no citation or technical tag/],
  ["orphan_file", /FAIL lint \S+lib\/extra\.qnt: orphan file/],
  ["free_const", /FAIL lint \S+free_const\.qnt: free const Limit in entry/],
  ["tlc_timeout", /FAIL verify \S+tlc_timeout\.qnt: verify timed out after 1s/],
  ["dead_end", /FAIL deadlock \S+dead_end\.qnt: a reachable state has no next step/]
]

void describe("check on committed failing fixtures", () => {
  for (const [name, expected] of failing) {
    void it(`${name} fails the check`, () => {
      expectFailure(name, expected)
    })
  }

  void it("reverse_link fails the check", () => {
    expectFailure(
      "reverse_link",
      /FAIL lint \S+PREETS-FIXTURE-001\.md: requirement links into docs\/spec/,
      join(fixtures, "reverse_link/requirements")
    )
  })

  void it("a broken invariant fails as an entry by name", () => {
    const probe = join(workspace, "broken_probe.qnt")
    copyFileSync(join(fixtures, "broken_invariant/broken_invariant.qnt"), probe)
    try {
      const { output, status } = runCheck(workspace, join(workspace, "../requirements"))
      assert.notEqual(status, 0, output)
      assert.match(output, /FAIL run \S+broken_probe\.qnt: invariant belowTwo violated/)
    } finally {
      rmSync(probe)
    }
  })

  void it("a reference-style requirement link into the spec fails", () => {
    expectFailure(
      "ref_link",
      /FAIL lint \S+PREETS-FIXTURE-001\.md: requirement links into docs\/spec/,
      join(fixtures, "ref_link/requirements")
    )
  })

  void it("a parameterised module instantiated by the main module passes the free-const lint", () => {
    const { output } = runCheck(join(fixtures, "entry_param"), sharedRequirements)
    assert.match(output, /PASS lint /)
    assert.doesNotMatch(output, /free const/)
  })

  void it("a lint failure leaves the other gates running, and a /// technical tag counts", () => {
    const { output, status } = runCheck(join(fixtures, "lint_then_gates"), sharedRequirements)
    assert.notEqual(status, 0, output)
    assert.match(output, /FAIL lint \S+: property belowTwo has no citation or technical tag/)
    assert.doesNotMatch(output, /property nonNegative has no citation/)
    assert.match(output, /FAIL run \S+lint_then_gates\.qnt: invariant belowTwo violated/)
    assert.match(output, /PASS deadlock \S+lint_then_gates\.qnt/)
  })

  void it("SIGINT during verify leaves no process from the run", async () => {
    const child = spawn("node", [
      join(workspace, "scripts/check.ts"),
      "--root",
      join(fixtures, "tlc_slow"),
      "--requirements",
      sharedRequirements
    ], { stdio: "ignore" })
    const closed = new Promise<null | number>((done) => child.on("close", done))
    try {
      const running = (): string =>
        spawnSync("pgrep", ["-f", "quint.* verify .*tlc_slow"], { encoding: "utf8" }).stdout.trim()
      const deadline = Date.now() + 60_000
      while (running() === "" && Date.now() < deadline) {
        await sleep(200)
      }
      await sleep(5000)
      const before = running()
      assert.notEqual(before, "", "verify never started")
      child.kill("SIGINT")
      const status = await closed
      assert.notEqual(status, 0)
      const survivors = (): string =>
        spawnSync("pgrep", ["-f", "quint.* verify .*tlc_slow\\.qnt|quint-tlc-"], { encoding: "utf8" }).stdout.trim()
      const settle = Date.now() + 5000
      while (survivors() !== "" && Date.now() < settle) {
        await sleep(200)
      }
      const after = survivors()
      try {
        assert.equal(
          after,
          "",
          `surviving processes: ${
            spawnSync("ps", ["-o", "pid,ppid,stat,command", "-p", after.split("\n").join(",")], { encoding: "utf8" })
              .stdout
          }`
        )
      } finally {
        for (const pid of after.split("\n").filter((line) => line !== "")) {
          spawnSync("kill", ["-KILL", pid])
        }
      }
    } finally {
      child.kill("SIGKILL")
    }
  })
})
