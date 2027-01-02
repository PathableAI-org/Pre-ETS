import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Cause, Effect, Exit, type Layer, Result } from "effect"
import { inspect } from "node:util"

import type { BrowserTracingSettings, OtelEnabled } from "../src/config.ts"
import { BrowserTracing } from "../src/observability.ts"
import { Telemetry, telemetryLayer } from "../src/telemetry.ts"
import { fakeCollector, type FakeCollectorOptions, unusedPort } from "./helpers/local-servers.ts"
import { enableOtelSdk } from "./helpers/otel-sdk-enabled.ts"
import { everythingIn } from "./helpers/startup.ts"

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

/** These tests are about the check: telemetry that does not start is not an outcome they expect. */
const attempt = (endpoint: URL) =>
  Telemetry.use(({ check }) => check).pipe(
    Effect.provide(telemetryLayer(settings(endpoint))),
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attemptAgainst = Effect.fnUntraced(function*(behavior: FakeCollectorOptions["behavior"]) {
  const server = yield* fakeCollector({ behavior })
  yield* attempt(server.url)
})

/**
 * For tests that wait in real time: the exporter retries a collector that does not accept for up to its 8 s export
 * timeout, and releasing the layer waits up to its 3 s send limit.
 */
const exporterTimeout = 15_000

describe("The collector's health check", () => {
  for (
    const [name, behavior] of [
      ["refuses the credentials", 401],
      ["forbids the credentials", 403],
      ["gives a reply that makes no sense", "garbage"],
      ["says it is unavailable", 503],
      ["rejects what the request holds", 400]
    ] as const
  ) {
    it.live(`SPEC-START-019: fails when the collector ${name}`, () =>
      Effect.gen(function*() {
        const result = yield* Effect.result(attemptAgainst(behavior))
        expect(Result.isFailure(result)).toBe(true)
      }), exporterTimeout)
  }

  it.live("SPEC-START-019: fails when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const result = yield* Effect.result(attempt(new URL(`http://127.0.0.1:${port.toString()}`)))
      expect(Result.isFailure(result)).toBe(true)
    }), exporterTimeout)
})

describe("The error of a failed collector check", () => {
  const failures = [
    ["the collector refuses the credentials", Effect.map(fakeCollector({ behavior: 401 }), ({ port }) => port)],
    ["nothing listens", unusedPort]
  ] as const

  // The health check runner builds a start's failure from this error, and filters nothing that it copies.
  for (const [name, collectorPort] of failures) {
    it.live(`holds no header value, IP address or port when ${name}`, () =>
      Effect.gen(function*() {
        const port = yield* collectorPort
        const exit = yield* Effect.exit(attempt(new URL(`http://127.0.0.1:${port.toString()}`)))
        expect(Exit.isFailure(exit)).toBe(true)
        const failure = yield* Effect.flip(exit)
        const shown = [
          everythingIn(failure),
          // `everythingIn` shows an IP address object as a number, which only its own inspection writes out.
          inspect(failure, { depth: Number.POSITIVE_INFINITY, showHidden: true }),
          Exit.isFailure(exit) ? Cause.pretty(exit.cause) : ""
        ].join("\n")
        for (const hidden of ["synthetic-key", "127.0.0.1", port.toString()]) expect(shown).not.toContain(hidden)
      }), exporterTimeout)
  }
})

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("gives the browser tracing settings no field that can carry the collector headers", () => {
    expectTypeOf<BrowserTracing["Service"]["settings"]>().toEqualTypeOf<BrowserTracingSettings | undefined>()
    expectTypeOf<keyof BrowserTracingSettings>().toEqualTypeOf<
      "endpoint" | "exportTiming" | "serviceInstanceId" | "serviceName" | "serviceVersion"
    >()
  })

  it("provides telemetry and the browser tracing settings, with telemetry on or off", () => {
    expectTypeOf<Layer.Success<ReturnType<typeof telemetryLayer>>>().toEqualTypeOf<Telemetry | BrowserTracing>()
  })
})

describe("The browser tracing settings", () => {
  it.effect("are absent with telemetry off", () =>
    Effect.gen(function*() {
      // That nothing is contacted with telemetry off is the pipeline's SPEC-START-020 test, which configures an endpoint.
      const browserTracing = yield* Telemetry.use(({ check }) => check).pipe(
        Effect.andThen(BrowserTracing),
        Effect.provide(telemetryLayer({ disabled: true }))
      )
      expect(browserTracing.settings).toBeUndefined()
    }))

  it.live("hold the endpoint and never the collector headers", () =>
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
