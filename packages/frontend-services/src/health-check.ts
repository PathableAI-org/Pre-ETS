/** The standard form of a startup health check, which any service can expose. It knows nothing of the pipeline. */
import { Duration, type Effect, Schema } from "effect"

/** Each check's time in total, every retry included (docs/spec/startup/health_checks.md). */
export const healthCheckTimeLimit = Duration.seconds(10)

/** Why a check failed, the four reasons of docs/spec/startup/health_checks.md. */
export const FailureReason = Schema.Literals([
  "NoAnswerInTime",
  "RefusedCredentials",
  "UnreadableAnswer",
  "RequestNotAccepted"
])

export type FailureReason = typeof FailureReason.Type

/** One failed attempt. It holds the reason alone: nothing the service sent, the request held or where the service is. */
export class HealthCheckAttemptFailed extends Schema.TaggedError<HealthCheckAttemptFailed>()(
  "HealthCheckAttemptFailed",
  { reason: FailureReason }
) {}

/**
 * One attempt of a service's harmless request. `healthCheckTimeLimit` belongs to whoever makes the attempt: the runner,
 * or the Start telemetry step, which applies it itself.
 */
export type HealthCheck<R = never> = Effect.Effect<void, HealthCheckAttemptFailed, R>

/**
 * Who retries. `"runner"`: the runner retries the attempt within the time limit. `"service"`: the attempt retries on
 * its own, as the collector's exporter does, and whoever makes the attempt makes it once, within the time limit.
 */
export type Retries = "runner" | "service"

/**
 * The fields a service's built shape, its Context service type, carries. `check` belongs to the built service, so any
 * setup happens when its layer builds it. Listing a service with the runner checks these fields at compile time, and
 * each service's test asserts that its shape satisfies this interface.
 */
export interface HealthChecked<Name extends string> {
  readonly check: HealthCheck
  readonly retries: Retries
  readonly serviceName: Name
}
