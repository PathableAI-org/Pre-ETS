import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { copyFileSync, rmSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"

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
  ["orphan_file", /FAIL lint \S+lib\/extra\.qnt: orphan file/],
  ["free_const", /FAIL lint \S+free_const\.qnt: free const Limit in entry/],
  ["tlc_timeout", /FAIL verify \S+tlc_timeout\.qnt: verify timed out after 1s/]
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
      const { output, status } = runCheck(workspace, sharedRequirements)
      assert.notEqual(status, 0, output)
      assert.match(output, /FAIL run \S+broken_probe\.qnt: invariant belowTwo violated/)
    } finally {
      rmSync(probe)
    }
  })
})
