import { Effect } from "effect"

import {
  buildRuntime,
  type EnvironmentRecord,
  judgeSystemConfiguration,
  start,
  startTelemetry,
  validateSystemConfiguration,
  validateTelemetrySettings
} from "../../src/startup.ts"

/** A whole start, whose runtime is disposed with the test's scope. */
export const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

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
