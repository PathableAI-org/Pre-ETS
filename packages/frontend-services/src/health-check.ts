/** The standard form of a startup health check, which any service can expose. It knows nothing of the pipeline. */
import { type Effect, Schema } from "effect"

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

export interface HealthCheck<Name extends string> {
  /** One attempt of the service's harmless request. The runner owns the time limit. */
  readonly attempt: Effect.Effect<void, HealthCheckAttemptFailed>
  /**
   * Who retries. `"runner"`: the runner retries the attempt within the time limit. `"service"`: the attempt retries on
   * its own, as the collector's exporter does, and the runner makes it once, within the time limit.
   */
  readonly retries: "runner" | "service"
  readonly service: Name
}

/** The shape a service's Context service has, so that the runner can list it. */
export interface HealthChecked<Name extends string> {
  readonly healthCheck: HealthCheck<Name>
}
