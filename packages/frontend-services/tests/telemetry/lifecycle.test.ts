/** What building, checking and releasing the telemetry layer does to the process and to the collector. */
import { describe, expect, it } from "@effect/vitest"
import { context, createContextKey, isSpanContextValid, logs, metrics, propagation, trace } from "@opentelemetry/api"
import { Effect, Fiber, Layer } from "effect"
import { TestClock } from "effect/testing"
import { vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { BrowserTracing } from "../../src/observability.ts"
import { failedStartSendLimit, Telemetry, telemetryLayer, telemetryReady } from "../../src/telemetry.ts"
import { fakeCollector, unusedPort } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"

enableOtelSdk()

const settings = (endpoint: URL, exportTiming: "batch" | "immediate" = "immediate"): OtelEnabled => ({
  browserTracing: undefined,
  disabled: false,
  endpoint,
  exportTiming,
  headers: { "x-api-key": "synthetic-key" },
  serviceName: "pre-ets-frontend",
  serviceVersion: "UNKNOWN"
})

const nothingListening = Effect.map(unusedPort, (port) => new URL(`http://127.0.0.1:${port.toString()}`))

/** What is observable of each global: whether something other than the API's no-op answers. */
const globals = () => {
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

const allGlobals = (set: boolean) => ({ context: set, logger: set, meter: set, propagator: set, tracer: set })

const heldSpan = Effect.sync(() => {
  trace.getTracer("test").startSpan("held").end()
})

/** Sets one environment variable until the test's scope closes, then restores what it held. */
const setEnv = (name: string, value: string) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const previous = process.env[name]
      process.env[name] = value
      return previous
    }),
    (previous) =>
      Effect.sync(() => {
        if (previous === undefined) Reflect.deleteProperty(process.env, name)
        else process.env[name] = previous
      })
  )

/** Builds the layer, runs `use` inside it, and answers how long the release took. */
const releaseMillis = <E>(endpoint: URL, use: Effect.Effect<void, E, Telemetry>) =>
  Effect.gen(function*() {
    let releasedFrom = 0
    yield* use.pipe(
      Effect.ensuring(Effect.sync(() => {
        releasedFrom = performance.now()
      })),
      Effect.provide(telemetryLayer(settings(endpoint, "batch")))
    )
    return performance.now() - releasedFrom
  })

describe("Building the telemetry layer", () => {
  it.live("V-001 builds with nothing listening at the collector endpoint", () =>
    Effect.gen(function*() {
      const endpoint = yield* nothingListening
      yield* Layer.build(telemetryLayer(settings(endpoint)))
    }))

  it.live("V-001 opens no connection to a listening collector", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      // Read before release, which sends what telemetry holds.
      const connections = yield* Effect.sleep("500 millis").pipe(
        Effect.andThen(Effect.sync(server.connections)),
        Effect.provide(telemetryLayer(settings(server.url)))
      )
      expect(connections).toBe(0)
    }))

  it.live("sets the OpenTelemetry globals and releasing it resets them", () =>
    Effect.gen(function*() {
      const endpoint = yield* nothingListening
      expect(globals()).toStrictEqual(allGlobals(false))
      const during = yield* Effect.sync(globals).pipe(Effect.provide(telemetryLayer(settings(endpoint, "batch"))))
      expect(during).toStrictEqual(allGlobals(true))
      expect(globals()).toStrictEqual(allGlobals(false))
    }), 10_000)

  it.live("V-011 sends an Effect.log run inside the layer to the collector's logs endpoint", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* Effect.log("synthetic log line").pipe(Effect.provide(telemetryLayer(settings(server.url))))
      expect(server.requests.map(({ path }) => path)).toContain("/v1/logs")
    }))
})

describe("Releasing the telemetry layer", () => {
  it.live("V-005 sends a span it still holds", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* releaseMillis(server.url, heldSpan)
      expect(server.requests.map(({ path }) => path)).toContain("/v1/traces")
    }))

  it.live("V-005 waits at most 3 seconds for a collector that never answers", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector({ behavior: "silent-after-first" })
      const millis = yield* releaseMillis(
        server.url,
        Telemetry.use(({ check }) => check).pipe(Effect.andThen(heldSpan))
      )
      expect(server.requests.length).toBeGreaterThan(1)
      expect(millis).toBeLessThan(3500)
    }), 15_000)
})

describe("The Start telemetry step", () => {
  it.live("completes only once the collector has accepted the start span", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      const paths = yield* Effect.sync(() => server.requests.map(({ path }) => path)).pipe(
        Effect.provide(telemetryReady(settings(server.url, "batch")))
      )
      expect(paths).toContain("/v1/traces")
    }))

  it.live("fails with the collector's reason", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector({ behavior: 401 })
      const failure = yield* Effect.flip(Layer.build(telemetryReady(settings(server.url))))
      expect(failure).toMatchObject({ _tag: "HealthCheckAttemptFailed", reason: "RefusedCredentials" })
      expect(globals()).toStrictEqual(allGlobals(false))
    }))

  it.effect("ends an attempt still unfinished at 10 seconds with NoAnswerInTime", () =>
    Effect.gen(function*() {
      // Answers the first request, made here, and never the start span.
      const server = yield* fakeCollector({ behavior: "silent-after-first" })
      yield* Effect.promise(() => fetch(server.url, { method: "POST" }))
      const fiber = yield* Effect.forkChild(Effect.flip(Layer.build(telemetryReady(settings(server.url)))))
      yield* Effect.promise(() => vi.waitUntil(() => server.requests.length > 1))
      // The test clock stands for the step's limit; the export's own 8 s timeout runs on real timers.
      yield* TestClock.adjust("9999 millis")
      expect(server.requests).toHaveLength(2)
      expect(fiber.pollUnsafe()).toBeUndefined()
      yield* TestClock.adjust("1 milli")
      // The failed step releases the layer, which waits for its own limit.
      yield* TestClock.adjust(failedStartSendLimit)
      const failure = yield* Fiber.join(fiber)
      expect(failure).toMatchObject({ _tag: "HealthCheckAttemptFailed", reason: "NoAnswerInTime" })
    }))

  it.live("V-006 sends nothing and gives no browser tracing settings with telemetry off", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      // Disabled settings hold no endpoint, so the collector is configured where an SDK reads it for itself.
      yield* setEnv("OTEL_EXPORTER_OTLP_ENDPOINT", server.url.toString())
      // Release, which sends what telemetry holds, is over before the connections are read.
      const browserTracing = yield* heldSpan.pipe(
        Effect.andThen(BrowserTracing),
        Effect.provide(telemetryReady({ disabled: true }))
      )
      expect(browserTracing.settings).toBeUndefined()
      expect(server.connections()).toBe(0)
    }))
})
