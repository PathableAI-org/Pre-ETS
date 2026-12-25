/**
 * The startup pipeline: validate the configuration, build the runtime, run the health checks. Each step takes what only
 * the step before it makes. A proof of concept that only tests call.
 */
import { Effect, Exit, type ManagedRuntime } from "effect"

import type { EnvironmentRecord } from "./startup/environment.js"
import type { StartupFailed } from "./startup/failure.js"
import type { StartupServices } from "./startup/runtime.js"

import { validateConfiguration } from "./startup/configuration.js"
import { runHealthChecks } from "./startup/health-checks.js"
import { buildRuntime } from "./startup/runtime.js"

export { validateConfiguration, type ValidConfiguration } from "./startup/configuration.js"
export type { EnvironmentRecord } from "./startup/environment.js"
export { InvalidConfiguration, ServicesDidNotAnswer, StartupFailed } from "./startup/failure.js"
export {
  checkHealth,
  checkServices,
  healthCheckedServices,
  healthCheckTimeLimit,
  runHealthChecks
} from "./startup/health-checks.js"
export { buildRuntime, type StartingRuntime, type StartupServices } from "./startup/runtime.js"
export { failedStartSendLimit } from "./telemetry.js"

/**
 * Runs the three steps. A failure after the runtime is built sends the telemetry held, within `failedStartSendLimit`,
 * and releases everything the start opened.
 */
export const start = (
  env: EnvironmentRecord
): Effect.Effect<ManagedRuntime.ManagedRuntime<StartupServices, never>, StartupFailed> =>
  validateConfiguration(env).pipe(
    Effect.flatMap((configuration) =>
      // Holds the built runtime until the checks own it, so an interruption between the steps releases it too.
      Effect.acquireUseRelease(
        buildRuntime(configuration),
        runHealthChecks,
        ({ runtime }, exit) => Exit.isSuccess(exit) ? Effect.void : runtime.disposeEffect
      )
    )
  )
