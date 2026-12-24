/** The first step: judge a plain environment record. */
import type { ConfigProvider } from "effect"
import { Effect } from "effect"

import type { RedisSettings } from "../redis.js"
import type { TelemetrySettings } from "../telemetry.js"
import type { StartupFailed } from "./failure.js"

/** A plain environment record, in the shape `ConfigProvider.fromEnvRecord` takes. */
export type EnvironmentRecord = Parameters<typeof ConfigProvider.fromEnvRecord>[0]

declare const validated: unique symbol

/** Made only by `validateConfiguration`. */
export interface ValidConfiguration {
  readonly [validated]: true
  readonly redis: RedisSettings
  readonly telemetry: TelemetrySettings
}

export const validateConfiguration = (
  _env: EnvironmentRecord
): Effect.Effect<ValidConfiguration, StartupFailed> => Effect.die(new Error("not implemented: validate configuration"))
