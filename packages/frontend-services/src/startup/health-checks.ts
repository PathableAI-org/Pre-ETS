/** The health check runner and the third step, which uses it. */
import { type Context, Duration, Effect, type ManagedRuntime } from "effect"

import type { HealthCheck, HealthChecked } from "../health-check.js"
import type { ServiceName, ServicesDidNotAnswer, StartupFailed } from "./failure.js"
import type { StartingRuntime, StartupServices } from "./runtime.js"

/** Each check's time in total, every retry included (docs/spec/startup/health_checks.md). */
export const healthCheckTimeLimit = Duration.seconds(10)

/**
 * Runs one check within the time limit. A check whose `retries` is `"runner"` is retried within that limit; one whose
 * `retries` is `"service"` is attempted once, since it retries on its own.
 */
export const checkHealth = (_check: HealthCheck<ServiceName>): Effect.Effect<void, ServicesDidNotAnswer> =>
  Effect.die(new Error("not implemented: run one health check"))

/** Checks every listed service and names every one that failed. Each must be provided. */
export const checkServices = <const Keys extends readonly Context.Key<unknown, HealthChecked<ServiceName>>[]>(
  _keys: Keys
): Effect.Effect<void, ServicesDidNotAnswer, Keys[number]["Identifier"]> =>
  Effect.die(new Error("not implemented: check services"))

/** Checks the collector first, when there is one, and the other services only once it has answered. */
export const runHealthChecks = (
  _starting: StartingRuntime
): Effect.Effect<ManagedRuntime.ManagedRuntime<StartupServices, never>, StartupFailed> =>
  Effect.die(new Error("not implemented: run startup health checks"))
