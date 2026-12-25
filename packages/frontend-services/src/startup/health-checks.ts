/** The health check runner and the third step, which uses it. */
import { Array as Arr, type Context, Duration, Effect, type ManagedRuntime, Ref, Result, Schedule } from "effect"

import type { StartingRuntime, StartupServices } from "./runtime.js"

import {
  type FailureReason,
  HealthCheckAttemptFailed,
  type HealthChecked,
  healthCheckTimeLimit
} from "../health-check.js"
import { annotateOutcome } from "../observability.js"
import { RedisService } from "../redis.js"
import { Telemetry } from "../telemetry.js"
import { type ServiceName, ServicesDidNotAnswer, StartupFailed } from "./failure.js"

/** The services a start checks: the collector first, then the rest. Adding a service means adding its tag at the end. */
export const healthCheckedServices = [Telemetry, RedisService] as const

export { healthCheckTimeLimit } from "../health-check.js"

/**
 * The pause after each failed attempt of a check the runner retries. A provisional engineering choice, as the retry
 * policy of `checkHealth` is.
 */
const healthCheckRetryPause = Duration.seconds(1)

/**
 * Runs one check within the time limit. A check whose `retries` is `"runner"` is retried within that limit; one whose
 * `retries` is `"service"` is attempted once, since it retries on its own.
 *
 * docs/spec/startup/health_checks.md leaves how often a check retries, and which reason is given when its attempts fail
 * for different reasons, under "Not decided here". These are provisional engineering choices for that gap:
 * `NoAnswerInTime` and `RequestNotAccepted` are retried after a pause of 1 second, while `RefusedCredentials` and
 * `UnreadableAnswer` end the check at once. The reason given is that of the last attempt that finished, and
 * `NoAnswerInTime` when none finished within the limit.
 */
export const checkHealth = Effect.fnUntraced(
  function*(check: HealthChecked<ServiceName>): Effect.fn.Return<void, ServicesDidNotAnswer> {
    // What the limit reports: it stands until an attempt finishes with a reason of its own.
    const lastReason = yield* Ref.make<FailureReason>("NoAnswerInTime")
    const attempt = check.check.pipe(Effect.tapError(({ reason }) => Ref.set(lastReason, reason)))
    const attempts = check.retries === "service" ? attempt : Effect.retry(attempt, {
      schedule: Schedule.spaced(healthCheckRetryPause),
      while: ({ reason }) => reason === "NoAnswerInTime" || reason === "RequestNotAccepted"
    })

    yield* attempts.pipe(
      Effect.timeoutOrElse({
        duration: healthCheckTimeLimit,
        orElse: () =>
          Effect.flatMap(Ref.get(lastReason), (reason) => Effect.fail(new HealthCheckAttemptFailed({ reason })))
      }),
      Effect.mapError(({ reason }) => new ServicesDidNotAnswer({ services: [{ reason, service: check.serviceName }] }))
    )
  }
)

/** Checks every listed service and names every one that failed. Each must be provided. */
export const checkServices = Effect.fnUntraced(
  function*<const Keys extends readonly Context.Key<unknown, HealthChecked<ServiceName>>[]>(
    keys: Keys
  ): Effect.fn.Return<void, ServicesDidNotAnswer, Keys[number]["Identifier"]> {
    const results = yield* Effect.forEach(
      keys,
      (key: Context.Key<Keys[number]["Identifier"], HealthChecked<ServiceName>>) =>
        Effect.result(Effect.flatMap(key, checkHealth)),
      { concurrency: "unbounded" }
    )
    const failed = results.flatMap((result) => Result.isFailure(result) ? result.failure.services : [])
    if (Arr.isArrayNonEmpty(failed)) return yield* new ServicesDidNotAnswer({ services: failed })
  }
)

/**
 * Checks the collector, the first of `healthCheckedServices`, then all the others, naming every one of those that
 * fails. It gives the built runtime once all have answered, and disposes it on failure or interruption.
 */
export const runHealthChecks = (
  { runtime }: StartingRuntime
): Effect.Effect<ManagedRuntime.ManagedRuntime<StartupServices, never>, StartupFailed> => {
  const [collector, ...rest] = healthCheckedServices
  return runtime.contextEffect.pipe(
    Effect.flatMap((context) =>
      collector.pipe(
        Effect.flatMap(checkHealth),
        // The span is what puts a later check's failure in a trace (docs/spec/startup/pipeline.md). Its
        // `preets.outcome` is `answered` when every service after the collector answered, `did_not_answer` otherwise.
        Effect.andThen(
          checkServices(rest).pipe(
            Effect.tapError(() => annotateOutcome("did_not_answer")),
            Effect.tap(() => annotateOutcome("answered")),
            Effect.withSpan("Startup.checkServices")
          )
        ),
        Effect.provideContext(context)
      )
    ),
    Effect.mapError((reason) => new StartupFailed({ reason })),
    Effect.as(runtime),
    Effect.onError(() => runtime.disposeEffect)
  )
}
