/**
 * The startup pipeline: validate telemetry's settings, start telemetry, validate the system configuration, build the
 * runtime, run the health checks. Each step takes what only the step before it makes. A proof of concept that only tests
 * call.
 */
import { Effect, Exit, type ManagedRuntime } from "effect"

import type { EnvironmentRecord } from "./startup/environment.js"
import type { StartupServices } from "./startup/runtime.js"

import { validateTelemetrySettings } from "./startup/configuration.js"
import { StartupFailed } from "./startup/failure.js"
import { runHealthChecks } from "./startup/health-checks.js"
import { buildRuntime, type StartedTelemetry, startTelemetry, validateSystemConfiguration } from "./startup/runtime.js"

export {
  judgeSystemConfiguration,
  validateTelemetrySettings,
  type ValidTelemetrySettings
} from "./startup/configuration.js"
export type { EnvironmentRecord } from "./startup/environment.js"
export { ServicesDidNotAnswer, StartupFailed } from "./startup/failure.js"
export {
  checkHealth,
  checkServices,
  healthCheckedServices,
  healthCheckTimeLimit,
  runHealthChecks
} from "./startup/health-checks.js"
export { Host, hostFromText, hostFromUrl, isLoopbackHost } from "./startup/host.js"
export { InvalidConfiguration } from "./startup/invalid-configuration.js"
export {
  buildRuntime,
  type StartedTelemetry,
  type StartingRuntime,
  startTelemetry,
  type StartupServices,
  validateSystemConfiguration,
  type ValidConfiguration
} from "./startup/runtime.js"
export {
  type RedisURL,
  RedisURLFromString,
  RedisURLFromURL,
  type SessionStoreSettings
} from "./startup/session-store.js"
export type { TelemetrySettings } from "./startup/telemetry-settings.js"
export { failedStartSendLimit } from "./telemetry.js"

/** The steps that follow started telemetry, up to a runtime whose services answered. */
const startServices = (telemetry: StartedTelemetry, env: EnvironmentRecord) =>
  validateSystemConfiguration(telemetry, env).pipe(
    Effect.mapError((reason) => new StartupFailed({ reason })),
    Effect.flatMap((configuration) =>
      // Holds the built runtime until the checks own it, so an interruption between the steps releases it too.
      Effect.acquireUseRelease(
        buildRuntime(configuration),
        runHealthChecks,
        ({ runtime }, exit) => Exit.isSuccess(exit) ? Effect.void : runtime.disposeEffect
      )
    )
  )

/**
 * Runs the five steps. A failure or an interruption once telemetry has started releases everything the start opened, and
 * sends the telemetry held within `failedStartSendLimit`.
 */
export const start = (
  env: EnvironmentRecord
): Effect.Effect<ManagedRuntime.ManagedRuntime<StartupServices, never>, StartupFailed> =>
  validateTelemetrySettings(env).pipe(
    Effect.mapError((reason) => new StartupFailed({ reason })),
    Effect.flatMap((settings) =>
      // Nothing can interrupt between a started telemetry and the release being attached to what follows.
      Effect.uninterruptibleMask((restore) =>
        restore(startTelemetry(settings)).pipe(
          Effect.flatMap((telemetry) =>
            restore(startServices(telemetry, env)).pipe(Effect.onError(() => telemetry.runtime.disposeEffect))
          )
        )
      )
    )
  )
