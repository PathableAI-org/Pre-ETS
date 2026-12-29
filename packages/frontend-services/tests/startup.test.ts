/** The whole pipeline: only what joining the steps adds. Each step's own rules are tested beside that step. */
import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Context, Duration, Effect, Result } from "effect"

import { BrowserTracing } from "../src/observability.ts"
import { RedisService } from "../src/redis.ts"
import {
  type buildRuntime,
  type EnvironmentRecord,
  failedStartSendLimit,
  InvalidConfiguration,
  type runHealthChecks,
  ServicesDidNotAnswer,
  start,
  type StartingRuntime,
  StartupFailed,
  type ValidConfiguration
} from "../src/startup.ts"
import { Telemetry } from "../src/telemetry.ts"
import { fakeCollector, fakeRedis } from "./helpers/local-servers.ts"
import { enableOtelSdk } from "./helpers/otel-sdk-enabled.ts"

enableOtelSdk()

/** Above the health check time limit, so that a check that retries until its limit still finishes. */
const timeout = 20_000

const serviceName = "pre-ets-frontend"

const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("SPEC-START-011: takes each step's input only from the step before it", () => {
    expectTypeOf<EnvironmentRecord>().not.toExtend<Parameters<typeof buildRuntime>[0]>()
    expectTypeOf<EnvironmentRecord>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
    expectTypeOf<ValidConfiguration>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
  })

  it("builds a starting runtime, which a valid configuration is not", () => {
    expectTypeOf<Effect.Success<ReturnType<typeof buildRuntime>>>().toEqualTypeOf<StartingRuntime>()
    expectTypeOf<ValidConfiguration>().not.toExtend<StartingRuntime>()
  })
})

describe("The startup pipeline", () => {
  it("SPEC-START-017: sets the failed start send limit to 3 seconds", () => {
    expect(Duration.toMillis(failedStartSendLimit)).toBe(3000)
  })

  it.live("asks no service when the configuration is invalid", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const failure = yield* Effect.flip(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: serviceName,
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

  it.live(
    "SPEC-START-001, SPEC-START-019: never contacts Redis when the collector's check fails",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector({ behavior: 401 })
        const failure = yield* Effect.flip(
          started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            OTEL_SERVICE_NAME: serviceName,
            REDIS_URL: redis.url.href
          })
        )
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "collector" }] })
        )
        expect(redis.connections()).toBe(0)
      }),
    timeout
  )

  it.live("SPEC-START-001: contacts the collector before Redis", () =>
    Effect.gen(function*() {
      const contacts: string[] = []
      const redis = yield* fakeRedis({ contacts })
      const collector = yield* fakeCollector({ contacts })
      yield* started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: serviceName,
        REDIS_URL: redis.url.href
      })
      expect(contacts[0]).toBe("collector:/v1/traces")
      expect(contacts).toContain("redis")
    }), timeout)

  it.live(
    "SPEC-START-019: fails when Redis refuses, releasing what it opened and sending the telemetry it holds",
    () =>
      Effect.gen(function*() {
        // Asks for a password that is not set, so the check connects and is refused.
        const contacts: string[] = []
        const redis = yield* fakeRedis({ contacts, password: "secret" })
        const collector = yield* fakeCollector({ contacts })
        // The test's scope stays open while the servers are read, so only the pipeline can have released.
        const failure = yield* Effect.flip(
          start({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            OTEL_SERVICE_NAME: serviceName,
            REDIS_URL: redis.url.href
          })
        )
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        )
        expect(redis.connections()).toBeGreaterThan(0)
        yield* redis.closed
        yield* collector.closed
        // The collector's check sends a span before Redis is asked, so only a later one carries the failed check.
        const lastRedisContact = contacts.lastIndexOf("redis")
        expect(lastRedisContact).toBeGreaterThanOrEqual(0)
        expect(contacts.slice(lastRedisContact + 1)).toContain("collector:/v1/traces")
      }),
    timeout
  )

  it.live(
    "SPEC-START-017: gives up sending a failed start's telemetry when the collector stops answering",
    () =>
      Effect.gen(function*() {
        const contacts: string[] = []
        const redis = yield* fakeRedis({ contacts, password: "secret" })
        const collector = yield* fakeCollector({ behavior: "silent-after-first", contacts })
        const failure = yield* Effect.flip(
          started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            OTEL_SERVICE_NAME: serviceName,
            REDIS_URL: redis.url.href
          })
        )
        const finished = performance.now()
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        )
        // The unanswered send happened, so the limit is what ended the wait.
        expect(contacts.slice(contacts.lastIndexOf("redis") + 1)).toContain("collector:/v1/traces")
        // Timed from the last Redis command, because how long the check retries is not decided. The margin is 1.5 s.
        expect(finished - (redis.lastContactAt() ?? 0)).toBeLessThan(4500)
      }),
    timeout
  )

  it.live(
    "SPEC-START-020: contacts no collector and gives the browser no settings with telemetry off",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        const runtime = yield* started({
          BROWSER_TRACING_ENABLED: "true",
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
          OTEL_SDK_DISABLED: "true",
          OTEL_SERVICE_NAME: serviceName,
          REDIS_URL: redis.url.href
        })
        const context = yield* runtime.contextEffect
        yield* Context.get(context, Telemetry).check
        expect(Context.get(context, BrowserTracing).settings).toBeUndefined()
        expect(collector.connections()).toBe(0)
      }),
    timeout
  )

  it.live(
    "SPEC-TELEMETRY-006, SPEC-START-019: sends the collector every header that is set, each value whole",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        yield* started({
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
          OTEL_EXPORTER_OTLP_HEADERS: "Authorization=Basic dXNlcjpwdw==,x-team=7",
          OTEL_SERVICE_NAME: serviceName,
          REDIS_URL: redis.url.href
        })
        const requests = [...collector.requests]
        expect(requests.map(({ path }) => path)).toContain("/v1/traces")
        expect(requests.map(({ headers }) => [headers.authorization, headers["x-team"]])).toStrictEqual(
          requests.map(() => ["Basic dXNlcjpwdw==", "7"])
        )
      }),
    timeout
  )

  it.live("SPEC-CONFIG-008: takes a password that Redis refuses as a failed check", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis({ password: "secret" })
      const collector = yield* fakeCollector()
      const outcome = yield* Effect.result(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: serviceName,
        REDIS_PASSWORD: "another",
        REDIS_URL: redis.url.href
      }))
      expect(outcome).toStrictEqual(Result.fail(
        new StartupFailed({
          reason: new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        })
      ))
    }), timeout)

  it.live("SPEC-START-019: gives Redis the password that is set", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis({ password: "secret" })
      const collector = yield* fakeCollector()
      const outcome = yield* Effect.result(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: serviceName,
        REDIS_PASSWORD: "secret",
        REDIS_URL: redis.url.href
      }))
      // The fake Redis refuses every command until it is given this password.
      expect(Result.map(outcome, () => "completed")).toStrictEqual(Result.succeed("completed"))
    }), timeout)

  it.live("SPEC-START-025: gives a runtime that can use Redis", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const runtime = yield* started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_SERVICE_NAME: serviceName,
        REDIS_URL: redis.url.href
      })
      const service = Context.get(yield* runtime.contextEffect, RedisService)
      yield* service.redis.send("SET", "startup-proof", "usable")
      expect(yield* service.redis.send("GET", "startup-proof")).toBe("usable")
    }), timeout)
})
