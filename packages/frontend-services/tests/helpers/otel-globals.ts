/** What a test observes of the OpenTelemetry globals. */
import { context, createContextKey, isSpanContextValid, logs, metrics, propagation, trace } from "@opentelemetry/api"
import { Effect } from "effect"

/** What is observable of each global: whether something other than the API's no-op answers. */
export const globals = () => {
  const span = trace.getTracer("test").startSpan("probe")
  const key = createContextKey("probe")
  return {
    context: context.with(context.active().setValue(key, true), () => context.active().getValue(key) === true),
    logger: logs.getLoggerProvider().constructor.name !== "ProxyLoggerProvider",
    meter: metrics.getMeterProvider().constructor.name !== "NoopMeterProvider",
    propagator: propagation.fields().length > 0,
    tracer: isSpanContextValid(span.spanContext())
  }
}

/** What `globals` reports when every global is set, or when none is. */
export const allGlobals = (set: boolean) => ({ context: set, logger: set, meter: set, propagator: set, tracer: set })

/** Ends a span through the global tracer, for telemetry to hold. */
export const heldSpan = Effect.sync(() => {
  trace.getTracer("test").startSpan("held").end()
})
