// Arrangement: what the scenario sets up outside the application's process.

import { Given } from "@cucumber/cucumber"
import assert from "node:assert/strict"
import { copyFile, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { AcceptanceWorld } from "../support/world.ts"

import { exampleTenantFile, settingsForService, tenantFileName, tenantSettings } from "../support/application.ts"
import { type ServiceName, startService } from "../support/services.ts"
import { repositoryRoot } from "../support/workspace-settings.ts"

Given("a {service} that answers", async function(this: AcceptanceWorld, name: ServiceName) {
  const service = await startService(name)
  this.cleanups.push(service.stop)
  this.serviceAddresses.set(name, service.address)
})

Given("a configuration directory that holds only a valid tenant file for the static alias", async function(
  this: AcceptanceWorld
) {
  const directory = await mkdtemp(join(tmpdir(), "preets-acceptance-"))
  this.cleanups.push(() => rm(directory, { force: true, recursive: true }))
  await copyFile(join(repositoryRoot, exampleTenantFile), join(directory, tenantFileName))
  this.configurationDirectory = directory
})

Given("system configuration that is valid for those services", function(this: AcceptanceWorld) {
  assert.ok(this.configurationDirectory, "no step has arranged the configuration directory")
  const services = [...this.serviceAddresses].map(([name, address]) => settingsForService(name, address))
  this.settings = Object.assign(tenantSettings(this.configurationDirectory), ...services) as Record<string, string>
})
