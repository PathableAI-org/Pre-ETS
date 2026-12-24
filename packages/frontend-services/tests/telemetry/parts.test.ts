/** A part of telemetry whose constructor throws. Each constructor is replaced by one that throws when asked to. */
import { describe, expect, it } from "@effect/vitest"
import type * as LogExporterModule from "@opentelemetry/exporter-logs-otlp-proto"
import type * as MetricExporterModule from "@opentelemetry/exporter-metrics-otlp-proto"
import type * as TraceExporterModule from "@opentelemetry/exporter-trace-otlp-proto"
import type * as RedisModule from "@opentelemetry/instrumentation-redis"

import { isSpanContextValid, trace } from "@opentelemetry/api"
import { Effect, Layer } from "effect"
import { vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { telemetryLayer } from "../../src/telemetry.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"

enableOtelSdk()

const broken = vi.hoisted(() => {
  const state = { constructor: "" }
  return {
    state,
    /** A subclass of `real` whose construction throws while `name` is the broken one. */
    breakable: <Args extends unknown[], A extends object>(name: string, real: new(...args: Args) => A) =>
      new Proxy(real, {
        construct: (target, args: Args) => {
          if (state.constructor === name) throw new Error("synthetic-key")
          return new target(...args)
        }
      })
  }
})

vi.mock("@opentelemetry/exporter-trace-otlp-proto", async (original) => {
  const module = await original<typeof TraceExporterModule>()
  return { OTLPTraceExporter: broken.breakable("trace exporter", module.OTLPTraceExporter) }
})
vi.mock("@opentelemetry/exporter-logs-otlp-proto", async (original) => {
  const module = await original<typeof LogExporterModule>()
  return { OTLPLogExporter: broken.breakable("log exporter", module.OTLPLogExporter) }
})
vi.mock("@opentelemetry/exporter-metrics-otlp-proto", async (original) => {
  const module = await original<typeof MetricExporterModule>()
  return { OTLPMetricExporter: broken.breakable("metric exporter", module.OTLPMetricExporter) }
})
vi.mock("@opentelemetry/instrumentation-redis", async (original) => {
  const module = await original<typeof RedisModule>()
  return { RedisInstrumentation: broken.breakable("instrumentation", module.RedisInstrumentation) }
})

const settings: OtelEnabled = {
  browserTracing: undefined,
  disabled: false,
  endpoint: new URL("http://127.0.0.1:1"),
  exportTiming: "immediate",
  headers: { "x-api-key": "synthetic-key" },
  serviceName: "pre-ets-frontend",
  serviceVersion: "UNKNOWN"
}

describe("A part of telemetry that cannot start", () => {
  for (
    const [constructor, part] of [
      ["trace exporter", "Tracing"],
      ["log exporter", "Logging"],
      ["metric exporter", "Metrics"],
      ["instrumentation", "Instrumentation"]
    ] as const
  ) {
    it.live(`fails naming ${part} and no value when the ${constructor} throws`, () =>
      Effect.gen(function*() {
        broken.state.constructor = constructor
        const failure = yield* Effect.flip(Layer.build(telemetryLayer(settings)))
        expect(failure).toMatchObject({ _tag: "TelemetryFailedToStart", part })
        expect(Object.keys(failure)).toHaveLength(2)
        expect(isSpanContextValid(trace.getTracer("test").startSpan("probe").spanContext())).toBe(false)
      }))
  }
})
