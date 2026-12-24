/** The second step: build the runtime, contacting no service. */
import type { Resource } from "@effect/opentelemetry/Resource"

import { Effect, type ManagedRuntime } from "effect"

import type { HealthCheck } from "../health-check.js"
import type { BrowserTracing } from "../observability.js"
import type { RedisService } from "../redis.js"
import type { collectorServiceName } from "../telemetry.js"
import type { ValidConfiguration } from "./configuration.js"
import type { StartupFailed } from "./failure.js"

export type StartupServices = RedisService | Resource | BrowserTracing

declare const built: unique symbol

/** A runtime whose services have not been checked yet. Made only by `buildRuntime`. */
export interface StartingRuntime {
  readonly [built]: true
  /** The collector's check, read from the built context. Undefined when telemetry is off. */
  readonly collector: HealthCheck<typeof collectorServiceName> | undefined
  /** Disposing it releases everything the build opened. */
  readonly runtime: ManagedRuntime.ManagedRuntime<StartupServices, never>
}

export const buildRuntime = (_configuration: ValidConfiguration): Effect.Effect<StartingRuntime, StartupFailed> =>
  Effect.die(new Error("not implemented: build runtime"))
