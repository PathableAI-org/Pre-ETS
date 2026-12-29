/** What building and releasing the telemetry layer does to the process and to the collector. */
import { describe, expect, it } from "@effect/vitest"
import { Effect, Layer, Metric } from "effect"
import { vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { Telemetry, telemetryLayer } from "../../src/telemetry.ts"
import { fakeCollector, recordingServer, unusedPort } from "../helpers/local-servers.ts"
import { allGlobals, globals, heldSpan } from "../helpers/otel-globals.ts"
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
  it.live("builds with nothing listening at the collector endpoint", () =>
    Effect.gen(function*() {
      const endpoint = yield* nothingListening
      yield* Layer.build(telemetryLayer(settings(endpoint)))
    }))

  it.live("opens no connection to a listening collector", () =>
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

  it.live("sends an Effect.log run inside the layer to the collector's logs endpoint", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* Effect.log("synthetic log line").pipe(Effect.provide(telemetryLayer(settings(server.url))))
      expect(server.requests.map(({ path }) => path)).toContain("/v1/logs")
    }))
})

/** Header variables the OTLP exporters would read, each with a header of its own. */
const environmentHeaders = {
  OTEL_EXPORTER_OTLP_HEADERS: "x-environment-all",
  OTEL_EXPORTER_OTLP_LOGS_HEADERS: "x-environment-logs",
  OTEL_EXPORTER_OTLP_METRICS_HEADERS: "x-environment-metrics",
  OTEL_EXPORTER_OTLP_TRACES_HEADERS: "x-environment-traces"
}

/** Sets each variable, or unsets it where the value is `undefined`, until the scope closes. */
const setEnvironment = (variables: Readonly<Record<string, string | undefined>>) =>
  Effect.forEach(
    Object.entries(variables),
    ([variable, value]) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const previous = process.env[variable]
          vi.stubEnv(variable, value)
          return previous
        }),
        (previous) => Effect.sync(() => vi.stubEnv(variable, previous))
      )
  )

/** Sends a log record, a metric and a span through the layer, which the release flushes. */
const exportEachSignal = (endpoint: URL) =>
  Effect.log("synthetic log line").pipe(
    Effect.andThen(Metric.update(Metric.counter("synthetic_count"), 1)),
    Effect.withSpan("synthetic span"),
    Effect.provide(telemetryLayer(settings(endpoint)))
  )

const everySignalPath = new Set(["/v1/logs", "/v1/metrics", "/v1/traces"])

describe("The collector headers", () => {
  it.live(
    "SPEC-TELEMETRY-006: come from the settings and never from the process environment",
    () =>
      Effect.gen(function*() {
        yield* setEnvironment(
          Object.fromEntries(
            Object.entries(environmentHeaders).map((
              [variable, header]
            ) => [variable, `${header}=synthetic-environment-value`])
          )
        )
        const server = yield* fakeCollector()
        yield* exportEachSignal(server.url)
        expect(new Set(server.requests.map(({ path }) => path))).toStrictEqual(everySignalPath)
        for (const { headers } of server.requests) {
          expect(headers["x-api-key"]).toBe("synthetic-key")
          for (const header of Object.values(environmentHeaders)) expect(headers).not.toHaveProperty(header)
        }
      }),
    10_000
  )

  it.live(
    "reach an http collector directly, not through a proxy the process environment names",
    () =>
      Effect.gen(function*() {
        const proxy = yield* recordingServer("HTTP/1.1 502 Bad Gateway\r\ncontent-length: 0\r\n\r\n")
        const proxyUrl = `http://127.0.0.1:${proxy.port.toString()}`
        yield* setEnvironment({
          HTTP_PROXY: proxyUrl,
          HTTPS_PROXY: proxyUrl,
          NODE_USE_ENV_PROXY: "1",
          NO_PROXY: undefined,
          http_proxy: proxyUrl,
          https_proxy: proxyUrl,
          no_proxy: undefined
        })
        const server = yield* fakeCollector()
        yield* exportEachSignal(server.url)
        expect(proxy.connections()).toBe(0)
        expect(new Set(server.requests.map(({ path }) => path))).toStrictEqual(everySignalPath)
        for (const { headers } of server.requests) expect(headers["x-api-key"]).toBe("synthetic-key")
      }),
    10_000
  )
})

describe("Releasing the telemetry layer", () => {
  it.live("sends a span it still holds", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* releaseMillis(server.url, heldSpan)
      expect(server.requests.map(({ path }) => path)).toContain("/v1/traces")
    }))

  it.live("SPEC-START-017: waits at most 3 seconds for a collector that never answers", () =>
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
