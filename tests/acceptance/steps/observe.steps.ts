// What an operator observes: the exit status, the output and whether a request is answered.

import { Then } from "@cucumber/cucumber"
import assert from "node:assert/strict"

import type { StartOutcome } from "../support/process-driver.ts"
import type { AcceptanceWorld } from "../support/world.ts"

const describeOutcome = (outcome: StartOutcome) => {
  switch (outcome.state) {
    case "exited":
      return `the process exited before it served, with status ${String(outcome.status)}`
    case "neither":
      return "the process neither exited nor served before the start deadline"
    case "serving":
      return "the process served"
  }
}

Then("the container takes a request", function(this: AcceptanceWorld) {
  assert.ok(this.started, "no step has started a container")
  const { outcome, output } = this.started
  if (outcome.state !== "serving") {
    this.attach(output(), "text/plain")
    assert.fail(describeOutcome(outcome))
  }
})
