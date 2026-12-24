import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Effect, type Layer } from "effect"

import type { BrowserTracingSettings, OtelEnabled } from "../src/config.ts"
import type { HealthChecked } from "../src/health-check.ts"
import { BrowserTracing } from "../src/observability.ts"
import { Telemetry, telemetryLayer } from "../src/telemetry.ts"
import { fakeCollector, type FakeCollectorOptions, unusedPort } from "./helpers/local-servers.ts"
import { enableOtelSdk } from "./helpers/otel-sdk-enabled.ts"

enableOtelSdk()

const settings = (endpoint: URL): OtelEnabled => {
  const server = {
    endpoint,
    exportTiming: "immediate",
    serviceName: "pre-ets-frontend",
    serviceVersion: "UNKNOWN"
  } as const
  return { ...server, browserTracing: server, disabled: false, headers: { "x-api-key": "synthetic-key" } }
}

/** Who retries the collector's check, from the service that telemetry on provides. */
const collectorRetries = (endpoint: URL) =>
  Telemetry.use(({ retries }) => Effect.succeed(retries)).pipe(
    Effect.provide(telemetryLayer(settings(endpoint))),
    // These tests are about the check: telemetry that does not start is not an outcome they expect.
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attempt = (endpoint: URL) =>
  Telemetry.use(({ check }) => check).pipe(
    Effect.provide(telemetryLayer(settings(endpoint))),
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attemptAgainst = Effect.fnUntraced(function*(behavior: FakeCollectorOptions["behavior"]) {
  const server = yield* fakeCollector({ behavior })
  yield* attempt(server.url)
  return server
})

/**
 * For tests that wait in real time: the exporter retries a collector that does not accept for up to its 8 s export
 * timeout, and releasing the layer waits up to its 3 s send limit.
 */
const exporterTimeout = 15_000

describe("The collector's health check", () => {
  it.live("V-003 leaves the retries to the exporter", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const retries = yield* collectorRetries(new URL(`http://127.0.0.1:${port.toString()}`))
      expect(retries).toBe("service")
    }))

  it.live(
    "V-003 passes when the collector accepts a span, sent with the collector headers",
    () =>
      Effect.gen(function*() {
        const server = yield* attemptAgainst(200)
        const [request] = server.requests
        expect(request?.path).toBe("/v1/traces")
        expect(request?.headers["x-api-key"]).toBe("synthetic-key")
        expect(request?.bytes).toBeGreaterThan(0)
      }),
    exporterTimeout
  )

  for (
    const [name, behavior, reason] of [
      ["refuses the credentials", 401, "RefusedCredentials"],
      ["forbids the credentials", 403, "RefusedCredentials"],
      ["gives a reply that makes no sense", "garbage", "UnreadableAnswer"],
      ["says it is unavailable", 503, "RequestNotAccepted"],
      ["rejects what the request holds", 400, "RequestNotAccepted"]
    ] as const
  ) {
    it.live(`V-003 fails with ${reason} when the collector ${name}`, () =>
      Effect.gen(function*() {
        const failure = yield* Effect.flip(attemptAgainst(behavior))
        expect(failure.reason).toBe(reason)
      }), exporterTimeout)
  }

  it.live("V-003 fails with NoAnswerInTime when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const failure = yield* Effect.flip(attempt(new URL(`http://127.0.0.1:${port.toString()}`)))
      expect(failure.reason).toBe("NoAnswerInTime")
    }), exporterTimeout)
})

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("V-007 gives the browser tracing settings no field that can carry the collector headers", () => {
    expectTypeOf<BrowserTracing["Service"]["settings"]>().toEqualTypeOf<BrowserTracingSettings | undefined>()
    expectTypeOf<keyof BrowserTracingSettings>().toEqualTypeOf<
      "endpoint" | "exportTiming" | "serviceInstanceId" | "serviceName" | "serviceVersion"
    >()
  })

  it("gives the collector the fields of a health checked service", () => {
    expectTypeOf<Telemetry["Service"]>().toExtend<HealthChecked<"collector">>()
  })

  it("provides telemetry and the browser tracing settings, with telemetry on or off", () => {
    expectTypeOf<Layer.Success<ReturnType<typeof telemetryLayer>>>().toEqualTypeOf<Telemetry | BrowserTracing>()
  })
})

describe("The browser tracing settings", () => {
  it.effect("V-006 are absent with telemetry off", () =>
    Effect.gen(function*() {
      // That nothing is contacted with telemetry off is the pipeline's V-006 test, which configures an endpoint.
      const browserTracing = yield* Telemetry.use(({ check }) => check).pipe(
        Effect.andThen(BrowserTracing),
        Effect.provide(telemetryLayer({ disabled: true }))
      )
      expect(browserTracing.settings).toBeUndefined()
    }))

  it.live("V-007 hold the endpoint and never the collector headers", () =>
    Effect.gen(function*() {
      const endpoint = new URL("https://collector.example.test")
      const browserTracing = yield* BrowserTracing.pipe(
        Effect.provide(telemetryLayer(settings(endpoint))),
        Effect.catchTag("TelemetryFailedToStart", Effect.die)
      )
      // The other values are not decided by the telemetry settings, so only their presence is pinned.
      expect(browserTracing.settings?.endpoint).toStrictEqual(endpoint)
      const keys = Object.keys(browserTracing.settings ?? {})
      expect(keys).toStrictEqual(expect.arrayContaining(["endpoint", "exportTiming", "serviceName", "serviceVersion"]))
      expect(JSON.stringify(browserTracing.settings)).not.toContain("synthetic-key")
    }), exporterTimeout)
})
