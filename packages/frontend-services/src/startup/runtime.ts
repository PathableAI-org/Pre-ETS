/** The second step: build the runtime, contacting no service. */
import { type Brand, Effect, type ManagedRuntime } from "effect"

import type { BrowserTracing } from "../observability.js"
import type { RedisService } from "../redis.js"
import type { Telemetry } from "../telemetry.js"
import type { ValidConfiguration } from "./configuration.js"
import type { StartupFailed } from "./failure.js"

export type StartupServices = RedisService | Telemetry | BrowserTracing

/** A runtime whose services have not been checked yet. Made only by `buildRuntime`. */
export type StartingRuntime = Brand.Branded<
  {
    /** Disposing it releases everything the build opened. */
    readonly runtime: ManagedRuntime.ManagedRuntime<StartupServices, never>
  },
  "StartingRuntime"
>

export const buildRuntime = (_configuration: ValidConfiguration): Effect.Effect<StartingRuntime, StartupFailed> =>
  Effect.die(new Error("not implemented: build runtime"))
