import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"

import { buildRuntime, type EnvironmentRecord, validateConfiguration } from "../../src/startup.ts"
import { fakeCollector, fakeRedis, unusedPort } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"

enableOtelSdk()

/** Builds the runtime and its services, released with the test's scope. */
const build = (env: EnvironmentRecord) =>
  validateConfiguration(env).pipe(
    Effect.flatMap(buildRuntime),
    Effect.tap(({ runtime }) => Effect.addFinalizer(() => runtime.disposeEffect)),
    Effect.tap(({ runtime }) => runtime.contextEffect)
  )

describe("Building the runtime", () => {
  it.live("SPEC-CONFIG-008: builds with nothing listening at any address", () =>
    Effect.gen(function*() {
      const storePort = yield* unusedPort
      const collectorPort = yield* unusedPort
      yield* build({
        OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${collectorPort.toString()}`,
        OTEL_SERVICE_NAME: "pre-ets-frontend",
        REDIS_URL: `redis://127.0.0.1:${storePort.toString()}`
      })
    }))

  it.live("SPEC-CONFIG-008: opens no connection to a service that is listening", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      yield* build({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: "pre-ets-frontend",
        REDIS_URL: redis.url.href
      })
      // Long enough for a connection the build started in the background to arrive.
      yield* Effect.sleep("200 millis")
      expect(redis.connections()).toBe(0)
      expect(collector.connections()).toBe(0)
    }))
})
