// The run: the one thing the scenario does to the application.

import { When } from "@cucumber/cucumber"
import assert from "node:assert/strict"

import type { AcceptanceWorld } from "../support/world.ts"

import { listenSettings } from "../support/application.ts"
import { freePort, startProcess } from "../support/process-driver.ts"
import { repositoryRoot, startCommand, startDeadlineMs } from "../support/workspace-settings.ts"

When("a container starts", async function(this: AcceptanceWorld) {
  assert.ok(this.settings, "no step has arranged the system configuration")
  const port = await freePort()
  const started = await startProcess({
    command: startCommand,
    cwd: repositoryRoot,
    deadlineMs: startDeadlineMs,
    port,
    settings: { ...this.settings, ...listenSettings(port) }
  })
  this.cleanups.push(started.stop)
  this.started = started
})
