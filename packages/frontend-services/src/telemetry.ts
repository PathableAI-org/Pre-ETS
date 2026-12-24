/** Telemetry: the server's export, the collector's health check and the settings browser tracing needs. */
import type { Resource } from "@effect/opentelemetry/Resource"

import { Context, Duration, Effect, Layer, Schema } from "effect"

import type { OtelEnabled, OtelSettings } from "./config.js"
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

/** The collector as a service, which exists only with telemetry on. Its check is made before any other service's. */
export class Collector extends Context.Service<Collector, HealthChecked<typeof collectorServiceName>>()("Collector") {}

/**
 * The server's export, the browser tracing settings and, with telemetry on, the collector. Once there is a consumer, it
 * is to be built through `observability.ts`'s public entry, for example by giving `observabilityLayer` a
 * `shutdownTimeout` option, set to `failedStartSendLimit`, and providing `BrowserTracing.layer(otel)`. The collector's
 * check sends the start span through an exporter wrapper that records the export's result and maps it to one of the
 * four reasons.
 */
export function telemetryLayer(
  settings: OtelEnabled
): Layer.Layer<Resource | BrowserTracing | Collector, TelemetryFailedToStart>
export function telemetryLayer(
  settings: Exclude<OtelSettings, OtelEnabled>
): Layer.Layer<Resource | BrowserTracing>
export function telemetryLayer(_settings: OtelSettings) {
  return Layer.effectContext(Effect.die(new Error("not implemented: telemetry layer")))
}
