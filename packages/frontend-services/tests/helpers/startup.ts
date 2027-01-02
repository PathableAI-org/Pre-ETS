import { Effect, Schema } from "effect"
import { inspect } from "node:util"

import {
  buildRuntime,
  type EnvironmentRecord,
  judgeSystemConfiguration,
  ServicesDidNotAnswer,
  start,
  startTelemetry,
  validateSystemConfiguration,
  validateTelemetrySettings
} from "../../src/startup.ts"

/** A whole start, whose runtime is disposed with the test's scope. */
export const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

/** The services a failure names, or the failure itself when it is of another kind. */
export const namedServices = (failure: unknown) =>
  Schema.is(ServicesDidNotAnswer)(failure) ? failure.services.map(({ service }) => service) : failure

/**
 * Everything an error holds, as text. An Effect error prints itself without its `cause`, which is not enumerable either,
 * so neither its own printing nor its visible properties would show a value kept there.
 */
export const everythingIn = (error: unknown) =>
  inspect(error, { customInspect: false, depth: Number.POSITIVE_INFINITY, showHidden: true })

/** What validation gives for a whole environment record, or its `InvalidConfiguration`. */
export const validated = (env: EnvironmentRecord) =>
  Effect.flatMap(
    validateTelemetrySettings(env),
    (telemetry) =>
      Effect.map(judgeSystemConfiguration(telemetry, env), ({ browserTracing, redis }) => ({
        browserTracing,
        redis,
        telemetry
      }))
  )

/** A runtime built from an environment record and not yet checked. The caller releases it. */
export const built = (env: EnvironmentRecord) =>
  validateTelemetrySettings(env).pipe(
    Effect.flatMap(startTelemetry),
    Effect.flatMap((telemetry) =>
      validateSystemConfiguration(telemetry, env).pipe(
        Effect.flatMap(buildRuntime),
        Effect.onError(() => telemetry.runtime.disposeEffect)
      )
    )
  )
