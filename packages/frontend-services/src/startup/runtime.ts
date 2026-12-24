/** The second step: build the runtime, contacting no service. */
import { Effect, type ManagedRuntime } from "effect"

import type { RedisService } from "../redis.js"
import type { Telemetry } from "../telemetry.js"
import type { ValidConfiguration } from "./configuration.js"
import type { StartupFailed } from "./failure.js"

export type StartupServices = RedisService | Telemetry

declare const built: unique symbol

/** A runtime whose services have not been checked yet. Made only by `buildRuntime`. */
export interface StartingRuntime {
  readonly [built]: true
  /** Disposing it releases everything the build opened. */
  readonly runtime: ManagedRuntime.ManagedRuntime<StartupServices, never>
}

export const buildRuntime = (_configuration: ValidConfiguration): Effect.Effect<StartingRuntime, StartupFailed> =>
  Effect.die(new Error("not implemented: build runtime"))
