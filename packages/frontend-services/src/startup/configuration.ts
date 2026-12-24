/** The first step: judge a plain environment record. */
import { Effect } from "effect"

import type { RedisSettings } from "../redis.js"
import type { TelemetrySettings } from "../telemetry.js"
import type { StartupFailed } from "./failure.js"

declare const validated: unique symbol

/** Made only by `validateConfiguration`. */
export interface ValidConfiguration {
  readonly [validated]: true
  readonly redis: RedisSettings
  readonly telemetry: TelemetrySettings
}

export const validateConfiguration = (
  _env: Readonly<Record<string, string | undefined>>
): Effect.Effect<ValidConfiguration, StartupFailed> => Effect.die(new Error("not implemented: validate configuration"))
