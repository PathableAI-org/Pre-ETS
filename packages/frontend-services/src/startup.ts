/**
 * The startup pipeline: validate the configuration, build the runtime, run the health checks. Each step takes what only
 * the step before it makes. A proof of concept that only tests call.
 */
import { Duration, Effect, type ManagedRuntime } from "effect"

import type { EnvironmentRecord } from "./startup/configuration.js"
import type { StartupFailed } from "./startup/failure.js"
import type { StartupServices } from "./startup/runtime.js"

export { type EnvironmentRecord, validateConfiguration, type ValidConfiguration } from "./startup/configuration.js"
export { InvalidConfiguration, ServicesDidNotAnswer, StartupFailed } from "./startup/failure.js"
export { checkHealth, checkServices, healthCheckTimeLimit, runHealthChecks } from "./startup/health-checks.js"
export { buildRuntime, type StartingRuntime, type StartupServices } from "./startup/runtime.js"

/** How long a failed start waits for the collector to accept the telemetry held (docs/spec/startup/telemetry.md). */
export const failedStartSendLimit = Duration.seconds(3)

/**
 * Runs the three steps. A failure after the runtime is built sends the telemetry held, within `failedStartSendLimit`,
 * and releases everything the start opened.
 */
export const start = (
  _env: EnvironmentRecord
): Effect.Effect<ManagedRuntime.ManagedRuntime<StartupServices, never>, StartupFailed> =>
  Effect.die(new Error("not implemented: startup pipeline"))
