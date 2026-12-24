/** The whole pipeline: only what joining the steps adds. Each step's own rules are tested beside that step. */
import { describe, expect, it } from "@effect/vitest"
import { Context, Duration, Effect } from "effect"

import { RedisService } from "../../src/redis.ts"
import {
  failedStartSendLimit,
  InvalidConfiguration,
  ServicesDidNotAnswer,
  start,
  StartupFailed
} from "../../src/startup.ts"
import { Telemetry } from "../../src/telemetry.ts"
import { fakeCollector, fakeRedis } from "../helpers/local-servers.ts"
import { planned } from "../helpers/planned.ts"

/** Above the health check time limit, so that a check that retries until its limit still finishes. */
const timeout = 20_000

const started = (env: Readonly<Record<string, string | undefined>>) =>
  Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

describe("The startup pipeline", () => {
  it("V-005 waits at most 3 seconds to send a failed start's telemetry", () => {
    expect(Duration.toMillis(failedStartSendLimit)).toBe(3000)
  })

  planned.live("V-002 asks no service when the configuration is invalid", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const failure = yield* Effect.flip(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_PASSWORD: "",
        REDIS_URL: redis.url.href
      }))
      expect(failure).toStrictEqual(
        new StartupFailed({
          reason: new InvalidConfiguration({ settings: [{ problem: "Invalid", setting: "REDIS_PASSWORD" }] })
        })
      )
      expect(redis.connections()).toBe(0)
      expect(collector.connections()).toBe(0)
    }))

  planned.live("V-004 never contacts Redis when the collector's check fails", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector({ behavior: 401 })
      const failure = yield* Effect.flip(
        started({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
      )
      expect(failure.reason).toStrictEqual(
        new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "collector" }] })
      )
      expect(redis.connections()).toBe(0)
    }), timeout)

  planned.live("V-004 contacts the collector before Redis", () =>
    Effect.gen(function*() {
      const contacts: string[] = []
      const redis = yield* fakeRedis({ contacts })
      const collector = yield* fakeCollector({ contacts })
      yield* started({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
      expect(contacts[0]).toBe("collector")
      expect(contacts).toContain("redis")
    }), timeout)

  planned.live(
    "V-005 releases what a failed start opened and sends the telemetry it holds",
    () =>
      Effect.gen(function*() {
        // Asks for a password that is not set, so the check connects and is refused.
        const redis = yield* fakeRedis({ password: "secret" })
        const collector = yield* fakeCollector()
        // The test's scope stays open while the servers are read, so only the pipeline can have released.
        const failure = yield* Effect.flip(
          start({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
        )
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        )
        expect(redis.connections()).toBeGreaterThan(0)
        yield* redis.closed
        yield* collector.closed
        expect(collector.requests.filter((request) => request.path === "/v1/traces").length).toBeGreaterThan(0)
      }),
    timeout
  )

  planned.live(
    "V-006 contacts no collector and gives the browser no settings with telemetry off",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        const runtime = yield* started({
          BROWSER_TRACING_ENABLED: "true",
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
          OTEL_SDK_DISABLED: "true",
          REDIS_URL: redis.url.href
        })
        const telemetry = Context.get(yield* runtime.contextEffect, Telemetry)
        expect(telemetry.collector).toBeUndefined()
        expect(telemetry.browserTracing).toBeUndefined()
        expect(collector.connections()).toBe(0)
      }),
    timeout
  )

  planned.live("V-008 gives a runtime that can use Redis", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const runtime = yield* started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_URL: redis.url.href
      })
      const service = Context.get(yield* runtime.contextEffect, RedisService)
      yield* service.redis.send("SET", "startup-proof", "usable")
      expect(yield* service.redis.send("GET", "startup-proof")).toBe("usable")
    }), timeout)
})
