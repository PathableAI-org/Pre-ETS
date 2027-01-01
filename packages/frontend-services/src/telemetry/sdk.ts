/**
 * The OTLP pipeline and the global Node SDK, taken from observability/sdk.ts and split by part, so that a
 * constructor's failure names its part (#962). Unlike the original, the exporters take no OTLP settings from the process
 * environment. The original is deleted when startup moves to this module.
 */
import type * as NodeSdk from "@effect/opentelemetry/NodeSdk"
import type { IExporterMetricsHelper, ISerializer } from "@opentelemetry/otlp-transformer"
import type { ReadableLogRecord } from "@opentelemetry/sdk-logs"
import type { ResourceMetrics } from "@opentelemetry/sdk-metrics"

import { context, logs, metrics, propagation, trace } from "@opentelemetry/api"
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http"
import { RedisInstrumentation } from "@opentelemetry/instrumentation-redis"
import { RuntimeNodeInstrumentation } from "@opentelemetry/instrumentation-runtime-node"
import {
  getSharedConfigurationDefaults,
  OTLPExporterBase,
  type OtlpSharedConfiguration
} from "@opentelemetry/otlp-exporter-base"
import { createOtlpHttpExportDelegate, httpAgentFactoryFromOptions } from "@opentelemetry/otlp-exporter-base/node-http"
import {
  LogsExporterMetricsHelper,
  MetricsExporterMetricsHelper,
  ProtobufLogsSerializer,
  ProtobufMetricsSerializer,
  ProtobufTraceSerializer,
  TraceExporterMetricsHelper
} from "@opentelemetry/otlp-transformer"
import { BatchLogRecordProcessor, SimpleLogRecordProcessor } from "@opentelemetry/sdk-logs"
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics"
import * as otelSdk from "@opentelemetry/sdk-node"
import { BatchSpanProcessor, type ReadableSpan, SimpleSpanProcessor, type SpanExporter } from "@opentelemetry/sdk-trace"
import { Array as Arr, Effect, Result, Schema } from "effect"

import type { OtelEnabled } from "../config.js"

import { QueryFreeSpanProcessor } from "../observability.js"

import { ResultRecordingExporter } from "./start-span.js"

/** How long the start span's export may take, under the health check time limit, so it ends with its own reason. */
const traceExportTimeoutMillis = 8000

/** A part of telemetry other than its collector could not start. It names one such part and nothing it was given. */
export class TelemetryFailedToStart extends Schema.TaggedError<TelemetryFailedToStart>()("TelemetryFailedToStart", {
  part: Schema.Literals(["Tracing", "Logging", "Metrics", "Instrumentation"])
}) {}

/** Runs one part's constructors. The cause is dropped: it may hold what the part was given. */
const startPart = <A>(part: TelemetryFailedToStart["part"], construct: () => A) =>
  Result.try({ catch: () => new TelemetryFailedToStart({ part }), try: construct })

/**
 * `immediate` exports each span and log record on its own; its in-flight limit is lifted because the simple processors
 * do not retry. See observability/sdk.ts.
 */
const concurrency = (settings: OtelEnabled) =>
  settings.exportTiming === "batch" ? {} : { concurrencyLimit: Number.POSITIVE_INFINITY }

/** What differs between the three signals. `componentType` names the exporter in its own metrics, which are off. */
interface Signal<Internal, Response> {
  readonly componentType: string
  readonly metricsHelper: IExporterMetricsHelper<Internal>
  readonly path: "logs" | "metrics" | "traces"
  readonly serializer: ISerializer<Internal, Response>
}

const proxiedAgent = httpAgentFactoryFromOptions({ keepAlive: true })

/**
 * The library's factory takes proxies from the process environment. An http collector gets none, because its headers
 * would cross the proxy in clear text, and the telemetry spec keeps them off an unencrypted network
 * (docs/spec/startup/telemetry.md, the value rules). An https collector keeps the proxy, which only tunnels TLS that is
 * verified against the collector. `node:http` is imported late so that its instrumentation can still patch it.
 */
const agentFactory: typeof proxiedAgent = async (protocol) => {
  if (protocol !== "http:") return proxiedAgent(protocol)
  const { Agent } = await import("node:http")
  return new Agent({ keepAlive: true })
}

/**
 * An OTLP/HTTP protobuf exporter whose OTLP settings come from `settings` and `overrides` alone. The `OTLP*Exporter`
 * classes are not used because they also read headers and other OTLP settings from the process environment, under what
 * they are given.
 */
const makeExporter = <Internal, Response>(
  settings: OtelEnabled,
  signal: Signal<Internal, Response>,
  overrides: Partial<OtlpSharedConfiguration> = {}
) =>
  new OTLPExporterBase<Internal>(createOtlpHttpExportDelegate(
    {
      ...getSharedConfigurationDefaults(),
      ...overrides,
      agentFactory,
      headers: () => Promise.resolve({ ...settings.headers, "Content-Type": "application/x-protobuf" }),
      url: new URL(`${settings.endpoint.href.replace(/\/$/, "")}/v1/${signal.path}`).href
    },
    signal.serializer,
    signal.componentType,
    signal.metricsHelper,
    undefined
  ))

const makeSpanProcessor = (settings: OtelEnabled) => {
  const exporter = new ResultRecordingExporter(
    makeExporter<ReadableSpan[], unknown>(
      settings,
      {
        componentType: "otlp_http_span_exporter",
        metricsHelper: TraceExporterMetricsHelper,
        path: "traces",
        serializer: ProtobufTraceSerializer
      },
      { ...concurrency(settings), timeoutMillis: traceExportTimeoutMillis }
    )
  )
  const processor = (delegate: SpanExporter) =>
    settings.exportTiming === "batch"
      ? new BatchSpanProcessor({ exporter: delegate })
      : new SimpleSpanProcessor({ exporter: delegate })
  return { exporter, spanProcessor: new QueryFreeSpanProcessor(processor(exporter)) }
}

const makeLogRecordProcessor = (settings: OtelEnabled) => {
  const exporter = makeExporter<ReadableLogRecord[], unknown>(
    settings,
    {
      componentType: "otlp_http_log_exporter",
      metricsHelper: LogsExporterMetricsHelper,
      path: "logs",
      serializer: ProtobufLogsSerializer
    },
    concurrency(settings)
  )
  return settings.exportTiming === "batch"
    ? new BatchLogRecordProcessor({ exporter })
    : new SimpleLogRecordProcessor({ exporter })
}

/** A metric reader binds to one producer, so the Node SDK and the Effect bridge each get their own. */
const makeMetricReaders = (settings: OtelEnabled) => {
  // The exporter selects no temporality or aggregation, so the reader applies its defaults: cumulative, and each
  // instrument's default aggregation.
  const reader = () =>
    new PeriodicExportingMetricReader({
      exporter: makeExporter<ResourceMetrics, unknown>(settings, {
        componentType: "otlp_http_metric_exporter",
        metricsHelper: MetricsExporterMetricsHelper,
        path: "metrics",
        serializer: ProtobufMetricsSerializer
      })
    })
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
 * Starts every part that can start, and the global Node SDK with them, into the current scope, which shuts them down. A
 * throw from the Node SDK counts as Instrumentation. Instrumentations are enabled by their constructors, so each one
 * built is recorded in `enabled` for the caller to disable, also when a later one throws.
 *
 * Returns the Effect bridge's configuration for the parts that started, and `parts`: every part, or the error of the
 * first that failed. The Node SDK also reads `OTEL_SDK_DISABLED` from the process environment: when that says off while
 * `settings` say on, it starts nothing and the collector's check ends with NoAnswerInTime. Startup decodes `settings`
 * from the same variable, so they agree there.
 */
export const startNodeSdk = Effect.fnUntraced(function*(settings: OtelEnabled, enabled: { disable(): void }[]) {
  const tracing = startPart("Tracing", () => makeSpanProcessor(settings))
  const logging = startPart("Logging", () => makeLogRecordProcessor(settings))
  const metricReaders = startPart("Metrics", () => makeMetricReaders(settings))
  const instrumentation = startPart("Instrumentation", () =>
    instrumentationConstructors.map((construct) => {
      const built = construct()
      enabled.push(built)
      return built
    }))
  const spanProcessors = Arr.getSuccesses([tracing]).map(({ spanProcessor }) => spanProcessor)
  const logRecordProcessors = Arr.getSuccesses([logging])
  const readers = Arr.getSuccesses([metricReaders])

  const sdk = startPart("Instrumentation", () =>
    new otelSdk.NodeSDK({
      instrumentations: Arr.getSuccesses([instrumentation]).flat(),
      // These three are given even when empty: for one left out, the SDK builds its own from the process environment.
      logRecordProcessors,
      metricReaders: readers.map(({ global }) => global),
      spanProcessors,
      // No detector runs, not even one `OTEL_NODE_RESOURCE_DETECTORS` names: the environment ones would let variables
      // change the resource, and see observability/sdk.ts for what the host and process ones would export.
      resourceDetectors: [],
      serviceName: settings.serviceName
    }))
  // Registered before the start, which can throw with some of its providers already made.
  if (Result.isSuccess(sdk)) {
    yield* Effect.addFinalizer(() => Effect.ignoreCause(Effect.promise(() => sdk.success.shutdown())))
  }
  const running = Result.flatMap(sdk, (made) =>
    startPart("Instrumentation", () => {
      made.start()
    }))
  if (Result.isFailure(running)) {
    // The Node SDK's shutdown covers this reader only once its start has reached it.
    for (const { global } of readers) {
      yield* Effect.addFinalizer(() => Effect.ignoreCause(Effect.promise(() => global.shutdown())))
    }
  }
  return {
    configuration: {
      loggerMergeWithExisting: true,
      logRecordProcessor: logRecordProcessors,
      metricReader: readers.map(({ bridge }) => bridge),
      resource: { serviceName: settings.serviceName, serviceVersion: settings.serviceVersion },
      spanProcessor: spanProcessors
    } satisfies NodeSdk.Configuration,
    parts: Result.all({ tracing, logging, metricReaders, instrumentation, running })
  }
})
