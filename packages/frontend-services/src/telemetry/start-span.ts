/** The collector's harmless request: a real span recording this start, and what became of its export. */
import type { ReadableSpan, SpanExporter, SpanProcessor } from "@opentelemetry/sdk-trace"

import { ROOT_CONTEXT, trace } from "@opentelemetry/api"
import { Effect } from "effect"

import { type FailureReason, type HealthCheck, HealthCheckAttemptFailed } from "../health-check.js"

/** The SDK's `ExportResult`, read through the exporter interface: `@opentelemetry/core` is not a dependency here. */
export type ExportResult = Parameters<Parameters<SpanExporter["export"]>[1]>[0]

/** `ExportResultCode.SUCCESS`, from the same package. */
const exportSucceeded = 0

/** Passes every export to `delegate` and hands the result of a watched span's export to its watcher. */
export class ResultRecordingExporter implements SpanExporter {
  private readonly watchers = new Map<string, (result: ExportResult) => void>()

  constructor(private readonly delegate: SpanExporter) {}

  export(spans: ReadableSpan[], resultCallback: (result: ExportResult) => void): void {
    this.delegate.export(spans, (result) => {
      for (const span of spans) {
        const { spanId } = span.spanContext()
        this.watchers.get(spanId)?.(result)
        this.watchers.delete(spanId)
      }
      resultCallback(result)
    })
  }

  forceFlush(): Promise<void> {
    return this.delegate.forceFlush?.() ?? Promise.resolve()
  }

  shutdown(): Promise<void> {
    return this.delegate.shutdown()
  }

  unwatch(spanId: string): void {
    this.watchers.delete(spanId)
  }

  watch(spanId: string, watcher: (result: ExportResult) => void): void {
    this.watchers.set(spanId, watcher)
  }
}

/** The OTLP exporter's error for a status it retries, such as 503, once it stops retrying. It carries no status. */
const retryableStatusMessage = "Export failed with retryable status"

/** The statuses that say the collector refused the credentials. */
const credentialStatuses = new Set<unknown>([401, 403])

/**
 * The reason for a failed export, from the last answer. A numeric code is an HTTP status, and an `HPE_` code is Node's
 * HTTP parser. Every other error, such as a refused connection or a timeout, is no answer.
 */
const reasonFor = (error: Error | undefined): FailureReason => {
  const code = error !== undefined && "code" in error ? error.code : undefined
  if (credentialStatuses.has(code)) return "RefusedCredentials"
  if (typeof code === "number" || error?.message === retryableStatusMessage) return "RequestNotAccepted"
  return String(code).startsWith("HPE_") ? "UnreadableAnswer" : "NoAnswerInTime"
}

/**
 * Sends one start span through the global tracer and waits for its export's result. The processor is flushed so that
 * batch timing does not hold the span back; the flush's own outcome is not the span's, so it is not read.
 */
const exportStartSpan = (exporter: ResultRecordingExporter, processor: SpanProcessor) =>
  Effect.callback<ExportResult>((resume) => {
    const span = trace.getTracer("pre-ets-startup").startSpan("startup", {}, ROOT_CONTEXT)
    const { spanId } = span.spanContext()
    exporter.watch(spanId, (result) => {
      resume(Effect.succeed(result))
    })
    span.end()
    processor.forceFlush().catch(() => undefined)
    return Effect.sync(() => {
      exporter.unwatch(spanId)
    })
  })

export const startSpanCheck = (exporter: ResultRecordingExporter, processor: SpanProcessor): HealthCheck =>
  Effect.flatMap(exportStartSpan(exporter, processor), (result) => {
    const code: number = result.code
    return code === exportSucceeded
      ? Effect.void
      : Effect.fail(new HealthCheckAttemptFailed({ reason: reasonFor(result.error) }))
  })
