/** Telemetry: the server's export, the collector's health check and the settings browser tracing needs. */
import { Context, type Duration, Effect, Layer, type Redacted, Schema } from "effect"

import type { HealthCheck } from "./health-check.js"

export const collectorServiceName = "collector"

export type TelemetrySettings =
  | { readonly enabled: false }
  | {
    readonly browserTracing: boolean
    readonly enabled: true
    readonly endpoint: URL
    readonly headers: Redacted.Redacted<Readonly<Record<string, string>>> | undefined
  }

/** What the browser may be told. It has no field that can carry the collector headers. */
export interface BrowserTracingSettings {
  readonly endpoint: URL
}

/** A part of telemetry other than its collector could not start. It names the part and nothing the part was given. */
export class TelemetryFailedToStart extends Schema.TaggedError<TelemetryFailedToStart>()("TelemetryFailedToStart", {
  part: Schema.Literals(["Tracing", "Logging", "Metrics"])
}) {}

export class Telemetry extends Context.Service<Telemetry, {
  /** Undefined when telemetry is off. */
  readonly browserTracing: BrowserTracingSettings | undefined
  /** The collector's check, made before any other service's. Undefined when telemetry is off. */
  readonly collector: HealthCheck<typeof collectorServiceName> | undefined
  /** Sends the telemetry held, waiting at most `limit` for the collector to accept it. */
  readonly flush: (limit: Duration.Duration) => Effect.Effect<void>
}>()("Telemetry") {
  static readonly layer = (_settings: TelemetrySettings): Layer.Layer<Telemetry, TelemetryFailedToStart> =>
    Layer.effect(Telemetry, Effect.die(new Error("not implemented: telemetry layer")))
}
