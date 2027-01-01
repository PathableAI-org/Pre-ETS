import { Effect } from "effect"

import { buildRuntime, type EnvironmentRecord, start, validateConfiguration } from "../../src/startup.ts"

/** A whole start, whose runtime is disposed with the test's scope. */
export const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

/** What validation gives for a whole environment record, or its `InvalidConfiguration`. */
export const validated = (env: EnvironmentRecord) =>
  Effect.map(validateConfiguration(env), ({ redis, telemetry }) => ({
    browserTracing: telemetry.disabled ? undefined : telemetry.browserTracing,
    redis,
    telemetry
  }))

/** A runtime built from an environment record and not yet checked. The caller releases it. */
export const built = (env: EnvironmentRecord) => validateConfiguration(env).pipe(Effect.flatMap(buildRuntime))
