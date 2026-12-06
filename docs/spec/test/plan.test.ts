import assert from "node:assert/strict"
import { join } from "node:path"
import { describe, it } from "node:test"

import { plan, simulation } from "../scripts/plan.ts"

const fixtures = join(import.meta.dirname, "fixtures")

const gates = (root: string): Record<string, string[]> => {
  const result: Record<string, string[]> = {}
  for (const [verb, ...rest] of plan(join(fixtures, root)).commands) {
    const path = rest.find((arg) => arg.endsWith(".qnt")) ?? ""
    const name = path.slice(join(fixtures, root).length + 1)
    const gate = [
      verb,
      ...(rest.includes("tlc") ? ["tlc"] : []),
      ...(rest.includes("--observation") ? ["observation"] : [])
    ]
    ;(result[name] ??= []).push(gate.join(" "))
  }
  return result
}

void describe("plan", () => {
  void it("plans a passing root from the parser output with no findings", () => {
    const result = plan(join(fixtures, "passing"))
    assert.deepEqual(result.findings, [])
    assert.deepEqual(gates("passing"), {
      "a/b/c/deep.qnt": ["typecheck", "run", "run observation", "verify tlc", "verify"],
      "checked.qnt": ["typecheck", "test"],
      "params.qnt": ["typecheck", "run", "verify tlc", "verify"],
      "relay.qnt": ["typecheck", "run", "verify tlc", "verify"],
      "shapes.qnt": ["typecheck"]
    })
    assert.ok(
      result.commands.some((command) => command.join(" ").includes(`${simulation.join(" ")} --observation reachedTwo`))
    )
  })

  void it("reports a file that no runnable file imports", () => {
    assert.deepEqual(plan(join(fixtures, "orphan")).findings, [
      "lonely.qnt: neither runnable nor imported by a runnable file"
    ])
  })

  void it("reports a stateful file with no init", () => {
    const findings = plan(join(fixtures, "stateful")).findings
    assert.ok(findings.includes("counter.qnt: declares a var but has no runnable main module"))
  })

  void it("does not run a main module with a free const", () => {
    const result = plan(join(fixtures, "free-const"))
    assert.deepEqual(gates("free-const"), { "open.qnt": ["typecheck"] })
    assert.ok(result.findings.includes("open.qnt: declares a var but has no runnable main module"))
  })
})
