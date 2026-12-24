/** Telemetry: the server's export, the collector's health check and the settings browser tracing needs. */
import * as NodeSdk from "@effect/opentelemetry/NodeSdk"
import { Context, Duration, Effect, Fiber, Layer, Schema, Scope } from "effect"

import type { OtelEnabled, OtelSettings } from "./config.js"

import { type HealthCheck, HealthCheckAttemptFailed, type HealthChecked, healthCheckTimeLimit } from "./health-check.js"
import { BrowserTracing } from "./observability.js"
import { resetGlobals, startNodeSdk } from "./telemetry/sdk.js"
import { startSpanCheck } from "./telemetry/start-span.js"

export const collectorServiceName = "collector"

/**
 * How long a failed start waits for the collector to accept the telemetry held (docs/spec/startup/telemetry.md). It is
 * the telemetry layer's `shutdownTimeout`, so releasing the runtime sends what telemetry holds within it.
 */
export const failedStartSendLimit = Duration.seconds(3)

/** A part of telemetry other than its collector could not start. It names the part and nothing the part was given. */
export class TelemetryFailedToStart extends Schema.TaggedError<TelemetryFailedToStart>()("TelemetryFailedToStart", {
  part: Schema.Literals(["Tracing", "Logging", "Metrics", "Instrumentation"])
}) {}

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
 * Starts the OpenTelemetry SDK for the layer's lifetime. Release unregisters the globals first, then sends what
 * telemetry holds, and the whole of it is bounded by one `failedStartSendLimit`.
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
  const { configuration, exporter, spanProcessor } = yield* startNodeSdk(
    settings,
    (part) => new TelemetryFailedToStart({ part }),
    instrumentations
  ).pipe(Scope.provide(scope))
  const services = yield* Layer.buildWithScope(
    NodeSdk.layer(() => ({ ...configuration, shutdownTimeout: failedStartSendLimit })),
    scope
  )
  return Context.add(services, Telemetry, collectorCheck(startSpanCheck(exporter, spanProcessor)))
})

/**
 * The server's export and the browser tracing settings. Building it contacts nothing. With telemetry on, the check
 * sends the start span and maps its export's result to one of the four reasons.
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

/**
 * The Start telemetry step (docs/spec/startup/pipeline.md): builds telemetry, then checks the collector once within the
 * health check time limit. A failed check releases the layer.
 */
export const telemetryReady = (
  settings: OtelSettings
): Layer.Layer<Telemetry | BrowserTracing, TelemetryFailedToStart | HealthCheckAttemptFailed> =>
  Layer.tap(telemetryLayer(settings), (services) =>
    Context.get(services, Telemetry).check.pipe(
      Effect.timeoutOrElse({
        duration: healthCheckTimeLimit,
        orElse: () => Effect.fail(new HealthCheckAttemptFailed({ reason: "NoAnswerInTime" }))
      })
    ))
