/** Telemetry: the server's export, the collector's health check and the settings browser tracing needs. */
import { Context, Duration, Effect, Layer, Schema } from "effect"

import type { OtelSettings } from "./config.js"
import type { HealthChecked } from "./health-check.js"
import type { BrowserTracing } from "./observability.js"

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

/**
 * The server's export and the browser tracing settings. Once there is a consumer, it is to be built through
 * `observability.ts`'s public entry, for example by giving `observabilityLayer` a `shutdownTimeout` option, set to
 * `failedStartSendLimit`, and providing `BrowserTracing.layer(otel)`. With telemetry on, the check sends the start span
 * through an exporter wrapper that records the export's result and maps it to one of the four reasons.
 */
export const telemetryLayer = (
  _settings: OtelSettings
): Layer.Layer<Telemetry | BrowserTracing, TelemetryFailedToStart> =>
  Layer.effectContext(Effect.die(new Error("not implemented: telemetry layer")))
