/** The first step: judge a plain environment record. */
import { type Brand, Effect } from "effect"

import type { OtelSettings } from "../config.js"
import type { RedisSettings } from "../redis.js"
import type { EnvironmentRecord } from "./environment.js"
import type { StartupFailed } from "./failure.js"

/** Made only by `validateConfiguration`. */
export type ValidConfiguration = Brand.Branded<
  { readonly redis: RedisSettings; readonly telemetry: OtelSettings },
  "ValidConfiguration"
>

export const validateConfiguration = (
  _env: EnvironmentRecord
): Effect.Effect<ValidConfiguration, StartupFailed> => Effect.die(new Error("not implemented: validate configuration"))
