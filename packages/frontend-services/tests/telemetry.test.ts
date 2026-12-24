import type { Resource } from "@effect/opentelemetry/Resource"

import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Effect, type Layer, Redacted } from "effect"

import type { BrowserTracingSettings } from "../src/config.ts"
import { BrowserTracing } from "../src/observability.ts"
import { Collector, telemetryLayer, type TelemetrySettings } from "../src/telemetry.ts"
import { fakeCollector, type FakeCollectorOptions, unusedPort } from "./helpers/local-servers.ts"
import { planned } from "./helpers/planned.ts"

const headers = Redacted.make({ "x-api-key": "synthetic-key" })

type EnabledSettings = Extract<TelemetrySettings, { readonly enabled: true }>
type DisabledSettings = Extract<TelemetrySettings, { readonly enabled: false }>

const settings = (endpoint: URL): EnabledSettings => ({ browserTracing: true, enabled: true, endpoint, headers })

/** The collector's check, from the service that telemetry on provides. */
const collectorCheck = (endpoint: URL) =>
  Collector.use(({ healthCheck }) => Effect.succeed(healthCheck)).pipe(
    Effect.provide(telemetryLayer(settings(endpoint))),
    // These tests are about the check: telemetry that does not start is not an outcome they expect.
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attempt = (endpoint: URL) =>
  Collector.use(({ healthCheck }) => healthCheck.attempt).pipe(
    Effect.provide(telemetryLayer(settings(endpoint))),
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attemptAgainst = Effect.fnUntraced(function*(behavior: FakeCollectorOptions["behavior"]) {
  const server = yield* fakeCollector({ behavior })
  yield* attempt(server.url)
  return server
})

describe("The collector's health check", () => {
  planned.live("V-003 leaves the retries to the exporter", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const check = yield* collectorCheck(new URL(`http://127.0.0.1:${port.toString()}`))
      expect(check.retries).toBe("service")
    }))

  planned.live(
    "V-003 passes when the collector accepts a span, sent with the collector headers",
    () =>
      Effect.gen(function*() {
        const server = yield* attemptAgainst(200)
        const [request] = server.requests
        expect(request?.path).toBe("/v1/traces")
        expect(request?.headers["x-api-key"]).toBe("synthetic-key")
        expect(request?.bytes).toBeGreaterThan(0)
      })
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
    planned.live(`V-003 fails with ${reason} when the collector ${name}`, () =>
      Effect.gen(function*() {
        const failure = yield* Effect.flip(attemptAgainst(behavior))
        expect(failure.reason).toBe(reason)
      }))
  }

  planned.live("V-003 fails with NoAnswerInTime when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const failure = yield* Effect.flip(attempt(new URL(`http://127.0.0.1:${port.toString()}`)))
      expect(failure.reason).toBe("NoAnswerInTime")
    }))
})

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("V-007 gives the browser tracing settings no field that can carry the collector headers", () => {
    expectTypeOf<BrowserTracing["Service"]["settings"]>().toEqualTypeOf<BrowserTracingSettings | undefined>()
    expectTypeOf<keyof BrowserTracingSettings>().toEqualTypeOf<
      "endpoint" | "exportTiming" | "serviceInstanceId" | "serviceName" | "serviceVersion"
    >()
  })

  it("provides the collector only with telemetry on", () => {
    const on = (enabled: EnabledSettings) => telemetryLayer(enabled)
    const off = (disabled: DisabledSettings) => telemetryLayer(disabled)
    expectTypeOf<Layer.Success<ReturnType<typeof on>>>().toEqualTypeOf<Resource | BrowserTracing | Collector>()
    expectTypeOf<Layer.Success<ReturnType<typeof off>>>().toEqualTypeOf<Resource | BrowserTracing>()
  })
})

describe("The browser tracing settings", () => {
  planned.effect("V-006 are absent with telemetry off", () =>
    Effect.gen(function*() {
      const browserTracing = yield* BrowserTracing.pipe(Effect.provide(telemetryLayer({ enabled: false })))
      expect(browserTracing.settings).toBeUndefined()
    }))

  planned.effect("V-007 hold the endpoint and never the collector headers", () =>
    Effect.gen(function*() {
      const endpoint = new URL("https://collector.example.test")
      const browserTracing = yield* BrowserTracing.pipe(
        Effect.provide(telemetryLayer(settings(endpoint))),
        Effect.catchTag("TelemetryFailedToStart", Effect.die)
      )
      // The other values are not decided by the telemetry settings, so only their presence is pinned.
      expect(browserTracing.settings?.endpoint).toStrictEqual(endpoint)
      const keys = Object.keys(browserTracing.settings ?? {})
      expect(keys).toHaveLength(4)
      expect(keys).toStrictEqual(expect.arrayContaining(["endpoint", "exportTiming", "serviceName", "serviceVersion"]))
      expect(JSON.stringify(browserTracing.settings)).not.toContain("synthetic-key")
    }))
})
