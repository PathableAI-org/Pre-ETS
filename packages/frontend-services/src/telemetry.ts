/** Telemetry: the server's export, the collector's health check and the settings browser tracing needs. */
import * as NodeSdk from "@effect/opentelemetry/NodeSdk"
import { Context, Duration, Effect, Fiber, Layer, Result, Scope } from "effect"

import type { OtelEnabled, OtelSettings } from "./config.js"

import type { HealthCheck, HealthChecked } from "./health-check.js"
import { annotateOutcome, BrowserTracing } from "./observability.js"
import { resetGlobals, startNodeSdk, TelemetryFailedToStart } from "./telemetry/sdk.js"
import { startSpanCheck } from "./telemetry/start-span.js"

export { TelemetryFailedToStart }

export const collectorServiceName = "collector"

/**
 * How long a failed start waits for the collector to accept the telemetry held (docs/spec/startup/telemetry.md). It is
 * the telemetry layer's `shutdownTimeout`, so releasing the runtime sends what telemetry holds within it.
 */
export const failedStartSendLimit = Duration.seconds(3)

/**
 * That the OpenTelemetry setup has happened. The SDK's objects are global, so no effect needs a value from it; requiring
 * the tag is what enforces the setup. Its check is the collector's, made before any other service's. With telemetry off
 * no collector is configured, and the check succeeds without contacting anything.
 */
export class Telemetry extends Context.Service<Telemetry, HealthChecked<typeof collectorServiceName>>()("Telemetry") {}

/** The collector's check; with telemetry off there is nothing to contact. */
const collectorCheck = (check: HealthCheck) =>
  Telemetry.of({ check, retries: "service", serviceName: collectorServiceName })

/**
 * Fails with `failure` after recording it through the bridge's `services`. What is sent holds the part's name and
 * this error's own stack trace, never what the part threw.
 *
 * Span `Startup.startTelemetry`, made only for a failed start, which ends as an error. `preets.outcome`:
 * `failed_to_start`. Attribute: `preets.telemetry.part`, also on the log record `Telemetry failed to start` inside it.
 */
const failStart = <R>(failure: TelemetryFailedToStart, services: Context.Context<R>) =>
  Effect.logError("Telemetry failed to start").pipe(
    Effect.annotateLogs("preets.telemetry.part", failure.part),
    Effect.andThen(annotateOutcome("failed_to_start")),
    Effect.andThen(Effect.fail(failure)),
    Effect.withSpan("Startup.startTelemetry", { attributes: { "preets.telemetry.part": failure.part } }),
    Effect.provideContext(services)
  )

/**
 * Starts the OpenTelemetry SDK for the layer's lifetime, and fails when a part cannot start, after recording it through
 * the parts that did. Release unregisters the globals first, then sends what telemetry holds, and the whole of it is
 * bounded by one `failedStartSendLimit`.
 */
const startTelemetry = Effect.fnUntraced(function*(settings: OtelEnabled) {
  const instrumentations: { disable(): void }[] = []
  const scope = yield* Effect.acquireRelease(Scope.make("parallel"), (child, exit) =>
    Effect.suspend(() => {
      for (const instrumentation of instrumentations) instrumentation.disable()
      resetGlobals()
      // `Scope.close` cannot be interrupted, so the limit is on the wait for it. A flush the collector refuses is not a
      // failure of the release.
      return Effect.forkDetach(Effect.ignoreCause(Scope.close(child, exit))).pipe(
        Effect.flatMap(Fiber.await),
        Effect.interruptible,
        Effect.timeoutOption(failedStartSendLimit)
      )
    }))
  const { configuration, parts } = yield* startNodeSdk(settings, instrumentations).pipe(
    Scope.provide(scope)
  )
  const services = yield* Layer.buildWithScope(
    NodeSdk.layer(() => ({ ...configuration, shutdownTimeout: failedStartSendLimit })),
    scope
  )
  if (Result.isFailure(parts)) return yield* failStart(parts.failure, services)
  const { exporter, spanProcessor } = parts.success.tracing
  return Context.add(services, Telemetry, collectorCheck(startSpanCheck(exporter, spanProcessor)))
})

/**
 * The server's export and the browser tracing settings. Building it contacts nothing, unless a part cannot start: the
 * failure is then sent to the collector. With telemetry on, the check sends the start span and maps its export's result to
 * one of the four reasons.
 */
export const telemetryLayer = (
  settings: OtelSettings
): Layer.Layer<Telemetry | BrowserTracing, TelemetryFailedToStart> =>
  Layer.merge(
    settings.disabled
      ? Layer.succeed(Telemetry, collectorCheck(Effect.void))
      : Layer.effectContext(startTelemetry(settings)),
    BrowserTracing.layer(settings)
  )
