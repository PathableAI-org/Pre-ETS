import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Effect, Redacted } from "effect"

import { type BrowserTracingSettings, Telemetry, type TelemetrySettings } from "../src/telemetry.ts"
import { fakeCollector, type FakeCollectorOptions, unusedPort } from "./helpers/local-servers.ts"
import { planned } from "./helpers/planned.ts"

const headers = Redacted.make({ "x-api-key": "synthetic-key" })

const settings = (endpoint: URL): TelemetrySettings => ({ browserTracing: true, enabled: true, endpoint, headers })

const attempt = (endpoint: URL) =>
  Telemetry.use(({ collector }) =>
    collector === undefined ? Effect.die(new Error("telemetry on gave no collector check")) : collector.attempt
  ).pipe(
    Effect.provide(Telemetry.layer(settings(endpoint))),
    // These tests are about the check: telemetry that does not start is not an outcome they expect.
    Effect.catchTag("TelemetryFailedToStart", Effect.die)
  )

const attemptAgainst = Effect.fnUntraced(function*(behavior: FakeCollectorOptions["behavior"]) {
  const server = yield* fakeCollector({ behavior })
  yield* attempt(server.url)
  return server
})

describe("The collector's health check", () => {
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
    expectTypeOf<Telemetry["Service"]["browserTracing"]>().toEqualTypeOf<BrowserTracingSettings | undefined>()
    expectTypeOf<keyof BrowserTracingSettings>().toEqualTypeOf<"endpoint">()
  })
})

describe("The browser tracing settings", () => {
  planned.effect("V-007 hold the endpoint and never the collector headers", () =>
    Effect.gen(function*() {
      const endpoint = new URL("https://collector.example.test")
      const { browserTracing } = yield* Telemetry.pipe(Effect.provide(Telemetry.layer(settings(endpoint))))
      expect(browserTracing).toStrictEqual({ endpoint })
    }))
})
