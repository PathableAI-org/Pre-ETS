/**
 * The OTLP pipeline and the global Node SDK, copied from observability/sdk.ts and split by part, so that a
 * constructor's failure names its part (#962). The original is deleted when startup moves to this module.
 */
import type * as NodeSdk from "@effect/opentelemetry/NodeSdk"

import { context, logs, metrics, propagation, trace } from "@opentelemetry/api"
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-proto"
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-proto"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto"
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http"
import { RedisInstrumentation } from "@opentelemetry/instrumentation-redis"
import { RuntimeNodeInstrumentation } from "@opentelemetry/instrumentation-runtime-node"
import { resourceAttributesEnvDetector, serviceNameEnvDetector } from "@opentelemetry/resources"
import { BatchLogRecordProcessor, SimpleLogRecordProcessor } from "@opentelemetry/sdk-logs"
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics"
import * as otelSdk from "@opentelemetry/sdk-node"
import { BatchSpanProcessor, SimpleSpanProcessor, type SpanExporter } from "@opentelemetry/sdk-trace"
import { Effect, Schema } from "effect"

import type { OtelEnabled } from "../config.js"

import { QueryFreeSpanProcessor } from "../observability.js"

import { ResultRecordingExporter } from "./start-span.js"

/** How long the start span's export may take, under the health check time limit, so it ends with its own reason. */
const traceExportTimeoutMillis = 8000

/** A part of telemetry other than its collector could not start. It names the part and nothing the part was given. */
export class TelemetryFailedToStart extends Schema.TaggedError<TelemetryFailedToStart>()("TelemetryFailedToStart", {
  part: Schema.Literals(["Tracing", "Logging", "Metrics", "Instrumentation"])
}) {}

/** Runs one part's constructors. The cause is dropped: it may hold what the part was given. */
const startPart = <A>(part: TelemetryFailedToStart["part"], construct: () => A) =>
  Effect.try({ catch: () => new TelemetryFailedToStart({ part }), try: construct })

const exporterOptions = (settings: OtelEnabled, signal: "logs" | "metrics" | "traces") => ({
  headers: { ...settings.headers },
  url: `${settings.endpoint.toString()}v1/${signal}`
})

/**
 * `immediate` exports each span and log record on its own; its in-flight limit is lifted because the simple processors
 * do not retry. See observability/sdk.ts.
 */
const concurrency = (settings: OtelEnabled) =>
  settings.exportTiming === "batch" ? {} : { concurrencyLimit: Number.POSITIVE_INFINITY }

const makeSpanProcessor = (settings: OtelEnabled) => {
  const exporter = new ResultRecordingExporter(
    new OTLPTraceExporter({
      ...exporterOptions(settings, "traces"),
      ...concurrency(settings),
      timeoutMillis: traceExportTimeoutMillis
    })
  )
  const processor = (delegate: SpanExporter) =>
    settings.exportTiming === "batch"
      ? new BatchSpanProcessor({ exporter: delegate })
      : new SimpleSpanProcessor({ exporter: delegate })
  return { exporter, spanProcessor: new QueryFreeSpanProcessor(processor(exporter)) }
}

const makeLogRecordProcessor = (settings: OtelEnabled) => {
  const exporter = new OTLPLogExporter({ ...exporterOptions(settings, "logs"), ...concurrency(settings) })
  return settings.exportTiming === "batch"
    ? new BatchLogRecordProcessor({ exporter })
    : new SimpleLogRecordProcessor({ exporter })
}

/** A metric reader binds to one producer, so the Node SDK and the Effect bridge each get their own. */
const makeMetricReaders = (settings: OtelEnabled) => {
  const reader = () =>
    new PeriodicExportingMetricReader({ exporter: new OTLPMetricExporter(exporterOptions(settings, "metrics")) })
  return { bridge: reader(), global: reader() }
}

const instrumentationConstructors = [
  () => new HttpInstrumentation(),
  () => new RedisInstrumentation(),
  () => new RuntimeNodeInstrumentation()
]

/**
 * Unregisters the OpenTelemetry globals, which the Node SDK's shutdown leaves in place. It does nothing for a global
 * that was never set.
 */
export const resetGlobals = (): void => {
  trace.disable()
  logs.disable()
  metrics.disable()
  propagation.disable()
  context.disable()
}

/**
 * Builds every part and starts the global Node SDK into the current scope, which shuts it down. Instrumentations are
 * enabled by their constructors, so each is recorded in `enabled` for the caller to disable. The Node SDK also reads
 * `OTEL_SDK_DISABLED` from the process environment: when that says off while `settings` say on, it starts nothing and
 * the collector's check ends with NoAnswerInTime. Startup decodes `settings` from the same variable, so they agree there.
 */
export const startNodeSdk = Effect.fnUntraced(function*(settings: OtelEnabled, enabled: { disable(): void }[]) {
  const { exporter, spanProcessor } = yield* startPart("Tracing", () => makeSpanProcessor(settings))
  const logRecordProcessor = yield* startPart("Logging", () => makeLogRecordProcessor(settings))
  const readers = yield* startPart("Metrics", () => makeMetricReaders(settings))
  const instrumentations = yield* Effect.forEach(
    instrumentationConstructors,
    (construct) =>
      startPart("Instrumentation", () => {
        const instrumentation = construct()
        enabled.push(instrumentation)
        return instrumentation
      })
  )
  const sdk = yield* startPart("Tracing", () =>
    new otelSdk.NodeSDK({
      instrumentations,
      logRecordProcessors: [logRecordProcessor],
      metricReaders: [readers.global],
      // Only the environment detectors run; see observability/sdk.ts for what the others would export.
      resourceDetectors: [resourceAttributesEnvDetector, serviceNameEnvDetector],
      spanProcessors: [spanProcessor]
    }))
  yield* Effect.addFinalizer(() => Effect.ignoreCause(Effect.promise(() => sdk.shutdown())))
  yield* startPart("Tracing", () => {
    sdk.start()
  })
  return {
    configuration: {
      loggerMergeWithExisting: true,
      logRecordProcessor,
      metricReader: readers.bridge,
      resource: { serviceName: settings.serviceName, serviceVersion: settings.serviceVersion },
      spanProcessor
    } satisfies NodeSdk.Configuration,
    exporter,
    spanProcessor
  }
})
