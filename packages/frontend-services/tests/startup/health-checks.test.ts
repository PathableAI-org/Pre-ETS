import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Clock, Context, Duration, Effect, Exit, Fiber, Layer } from "effect"
import { TestClock } from "effect/testing"
import { vi } from "vitest"

import {
  type FailureReason,
  type HealthCheck,
  HealthCheckAttemptFailed,
  type HealthChecked
} from "../../src/health-check.ts"
import { BrowserTracing } from "../../src/observability.ts"
import { RedisService } from "../../src/redis.ts"
import {
  buildRuntime,
  checkHealth,
  checkServices,
  type EnvironmentRecord,
  failedStartSendLimit,
  type healthCheckedServices,
  healthCheckTimeLimit,
  runHealthChecks,
  ServicesDidNotAnswer,
  StartupFailed,
  type StartupServices,
  validateConfiguration
} from "../../src/startup.ts"
import type { Telemetry } from "../../src/telemetry.ts"
import { fakeCollector, fakeRedis } from "../helpers/local-servers.ts"
import { allGlobals, globals, heldSpan } from "../helpers/otel-globals.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"

enableOtelSdk()

class Checked extends Context.Service<Checked, HealthChecked<"redis">>()("Checked") {}
class Unchecked extends Context.Service<Unchecked, { readonly name: string }>()("Unchecked") {}
class Unnamed extends Context.Service<Unnamed, HealthChecked<"search">>()("Unnamed") {}

type Listable = Parameters<typeof checkServices>[0][number]

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("lists only a service that has a health check under a known name", () => {
    expectTypeOf<typeof Checked>().toExtend<Listable>()
    expectTypeOf<typeof RedisService>().toExtend<Listable>()
    expectTypeOf<typeof Unchecked>().not.toExtend<Listable>()
    expectTypeOf<typeof Telemetry>().toExtend<Listable>()
    expectTypeOf<typeof BrowserTracing>().not.toExtend<Listable>()
    expectTypeOf<typeof Unnamed>().not.toExtend<Listable>()
  })

  it("checks at startup only services the built runtime provides", () => {
    expectTypeOf<(typeof healthCheckedServices)[number]["Identifier"]>().toExtend<StartupServices>()
    expectTypeOf<typeof healthCheckedServices>().toExtend<Parameters<typeof checkServices>[0]>()
  })

  it("requires every listed service to run the checks", () => {
    const listed = () => checkServices([Checked, RedisService])
    type Checks = ReturnType<typeof listed>
    expectTypeOf<Effect.Services<Checks>>().toEqualTypeOf<Checked | RedisService>()
    expectTypeOf<Checks>().not.toExtend<Effect.Effect<unknown, unknown>>()
  })
})

class FirstService extends Context.Service<FirstService, HealthChecked<"redis">>()("FirstService") {}
class SecondService extends Context.Service<SecondService, HealthChecked<"collector">>()("SecondService") {}

const failing = (reason: FailureReason) => Effect.fail(new HealthCheckAttemptFailed({ reason }))

const redisCheck = (check: HealthCheck): HealthChecked<"redis"> => ({
  check,
  retries: "runner",
  serviceName: "redis"
})

const collectorCheck = (check: HealthCheck): HealthChecked<"collector"> => ({
  check,
  retries: "service",
  serviceName: "collector"
})

/** Accepts from `seconds` on the test clock, which starts at zero, and fails as unavailable before that. */
const acceptsAfter = (seconds: number) =>
  redisCheck(Effect.gen(function*() {
    const elapsed = yield* Clock.currentTimeMillis
    if (elapsed < seconds * 1000) return yield* failing("RequestNotAccepted")
  }))

/** Runs the effect while the test clock passes the time limit of 10 seconds. */
const pastTheLimit = Effect.fnUntraced(function*<A, E, R>(effect: Effect.Effect<A, E, R>) {
  const fiber = yield* Effect.forkChild(effect)
  yield* TestClock.adjust("10 seconds")
  return yield* Fiber.join(fiber)
})

const failureFor = (check: HealthChecked<"redis">) => pastTheLimit(Effect.flip(checkHealth(check)))

const failureOf = (reason: FailureReason) => new ServicesDidNotAnswer({ services: [{ reason, service: "redis" }] })

describe("The health check runner", () => {
  it("SPEC-START-016: gives each check 10 seconds", () => {
    expect(Duration.toMillis(healthCheckTimeLimit)).toBe(10_000)
  })

  it.effect("passes a service that accepts the request", () => checkHealth(redisCheck(Effect.void)))

  it.effect(
    "passes a service that accepts on a retry 9 seconds in",
    () => pastTheLimit(checkHealth(acceptsAfter(9)))
  )

  it.effect(
    "attempts a check that owns its retries once, within the time limit",
    () =>
      Effect.gen(function*() {
        let attempts = 0
        const check = collectorCheck(Effect.suspend(() => {
          attempts += 1
          return failing("RequestNotAccepted")
        }))
        const failure = yield* pastTheLimit(Effect.flip(checkHealth(check)))
        expect(failure).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RequestNotAccepted", service: "collector" }] })
        )
        expect(attempts).toBe(1)
      })
  )

  it.effect("retries an attempt that got no answer in time", () =>
    Effect.gen(function*() {
      let attempts = 0
      const check = redisCheck(Effect.suspend(() => {
        attempts += 1
        return attempts === 1 ? failing("NoAnswerInTime") : Effect.void
      }))
      yield* pastTheLimit(checkHealth(check))
    }))

  it.effect("SPEC-START-016: gives no answer in time to an attempt that never ends", () =>
    Effect.gen(function*() {
      expect(yield* failureFor(redisCheck(Effect.never))).toStrictEqual(failureOf("NoAnswerInTime"))
    }))

  it.effect(
    "SPEC-START-016: gives no answer in time to a service that would accept 11 seconds in",
    () =>
      Effect.gen(function*() {
        const slow = redisCheck(Effect.sleep("11 seconds"))
        expect(yield* failureFor(slow)).toStrictEqual(failureOf("NoAnswerInTime"))
      })
  )

  for (const reason of ["NoAnswerInTime", "RefusedCredentials", "UnreadableAnswer", "RequestNotAccepted"] as const) {
    it.effect(`SPEC-START-019: names the service with ${reason} when every attempt fails so`, () =>
      Effect.gen(function*() {
        expect(yield* failureFor(redisCheck(failing(reason)))).toStrictEqual(failureOf(reason))
      }))
  }

  it.effect(
    "SPEC-START-016: ends every listed check within 10 seconds, naming each service that did not answer and why",
    () =>
      Effect.gen(function*() {
        const services = Layer.mergeAll(
          Layer.succeed(FirstService, redisCheck(failing("RefusedCredentials"))),
          Layer.succeed(SecondService, collectorCheck(Effect.never))
        )
        const failure = yield* pastTheLimit(
          Effect.flip(checkServices([FirstService, SecondService])).pipe(Effect.provide(services))
        )
        expect(failure.services).toHaveLength(2)
        expect(failure.services).toStrictEqual(expect.arrayContaining([
          { reason: "RefusedCredentials", service: "redis" },
          { reason: "NoAnswerInTime", service: "collector" }
        ]))
      })
  )

  it.effect("gives the listed checks their 10 seconds at the same time", () =>
    Effect.gen(function*() {
      const services = Layer.mergeAll(
        Layer.succeed(FirstService, redisCheck(Effect.never)),
        Layer.succeed(SecondService, collectorCheck(Effect.never))
      )
      const fiber = yield* Effect.forkChild(
        Effect.flip(checkServices([FirstService, SecondService])).pipe(Effect.provide(services))
      )
      yield* TestClock.adjust("10 seconds")
      expect(fiber.pollUnsafe()).toStrictEqual(Exit.succeed(
        new ServicesDidNotAnswer({
          services: [
            { reason: "NoAnswerInTime", service: "redis" },
            { reason: "NoAnswerInTime", service: "collector" }
          ]
        })
      ))
    }))

  it.effect("names only the service that failed", () =>
    Effect.gen(function*() {
      const services = Layer.mergeAll(
        Layer.succeed(FirstService, redisCheck(Effect.void)),
        Layer.succeed(SecondService, collectorCheck(failing("RequestNotAccepted")))
      )
      const failure = yield* pastTheLimit(
        Effect.flip(checkServices([FirstService, SecondService])).pipe(Effect.provide(services))
      )
      expect(failure.services).toStrictEqual([{ reason: "RequestNotAccepted", service: "collector" }])
    }))

  for (const reason of ["RefusedCredentials", "UnreadableAnswer"] as const) {
    it.effect(`attempts a check that fails with ${reason} once`, () =>
      Effect.gen(function*() {
        let attempts = 0
        const check = redisCheck(Effect.suspend(() => {
          attempts += 1
          return failing(reason)
        }))
        expect(yield* failureFor(check)).toStrictEqual(failureOf(reason))
        expect(attempts).toBe(1)
      }))
  }

  it.effect("SPEC-START-016: ends a check whose retry never ends, with the last finished attempt's reason", () =>
    Effect.gen(function*() {
      let attempts = 0
      const check = redisCheck(Effect.suspend(() => {
        attempts += 1
        return attempts === 1 ? failing("RequestNotAccepted") : Effect.never
      }))
      expect(yield* failureFor(check)).toStrictEqual(failureOf("RequestNotAccepted"))
      expect(attempts).toBe(2)
    }))

  it.effect("fails a check that owns its retries at once, without waiting for the time limit", () =>
    Effect.gen(function*() {
      const fiber = yield* Effect.forkChild(Effect.flip(checkHealth(collectorCheck(failing("RequestNotAccepted")))))
      yield* TestClock.adjust("1 milli")
      expect(fiber.pollUnsafe()).toStrictEqual(Exit.succeed(
        new ServicesDidNotAnswer({ services: [{ reason: "RequestNotAccepted", service: "collector" }] })
      ))
    }))
})

/** Builds the runtime for a collector and a Redis, with what else the record sets, released with the test's scope. */
const starting = Effect.fnUntraced(function*(collector: URL, env: EnvironmentRecord = {}) {
  const redis = yield* fakeRedis()
  const configuration = yield* validateConfiguration({
    OTEL_EXPORTER_OTLP_ENDPOINT: collector.href,
    OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=synthetic-key",
    OTEL_SERVICE_NAME: "pre-ets-frontend",
    REDIS_URL: redis.url.href,
    ...env
  })
  return yield* Effect.acquireRelease(buildRuntime(configuration), ({ runtime }) => runtime.disposeEffect)
})

const refusedBy = (reason: FailureReason) =>
  new StartupFailed({ reason: new ServicesDidNotAnswer({ services: [{ reason, service: "collector" }] }) })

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

describe("Checking the collector", () => {
  it.live("SPEC-START-019: completes only once the collector has accepted the start span", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* runHealthChecks(yield* starting(server.url, { TELEMETRY_EXPORT_TIMING: "batch" }))
      expect(server.requests.map(({ path }) => path)).toContain("/v1/traces")
    }))

  it.live("SPEC-START-019: fails with the collector's reason and resets the OpenTelemetry globals", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector({ behavior: 401 })
      const failure = yield* Effect.flip(runHealthChecks(yield* starting(server.url)))
      expect(failure).toStrictEqual(refusedBy("RefusedCredentials"))
      expect(globals()).toStrictEqual(allGlobals(false))
    }))

  it.effect("SPEC-START-016: ends an attempt still unfinished at 10 seconds with NoAnswerInTime", () =>
    Effect.gen(function*() {
      // Answers the first request, made here, and never the start span.
      const server = yield* fakeCollector({ behavior: "silent-after-first" })
      yield* Effect.promise(() => fetch(server.url, { method: "POST" }))
      const fiber = yield* Effect.forkChild(Effect.flip(runHealthChecks(yield* starting(server.url))))
      yield* Effect.promise(() => vi.waitUntil(() => server.requests.length > 1))
      // The test clock stands for the step's limit; the export's own 8 s timeout runs on real timers.
      yield* TestClock.adjust("9999 millis")
      expect(server.requests).toHaveLength(2)
      expect(fiber.pollUnsafe()).toBeUndefined()
      yield* TestClock.adjust("1 milli")
      // The failed step releases the runtime, which waits for its own limit.
      yield* TestClock.adjust(failedStartSendLimit)
      expect(yield* Fiber.join(fiber)).toStrictEqual(refusedBy("NoAnswerInTime"))
    }))

  it.live("SPEC-START-020: sends nothing and gives no browser tracing settings with telemetry off", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      // Disabled settings hold no endpoint, so the collector is configured where an SDK reads it for itself.
      yield* setEnv("OTEL_EXPORTER_OTLP_ENDPOINT", server.url.toString())
      const runtime = yield* runHealthChecks(yield* starting(server.url, { OTEL_SDK_DISABLED: "true" }))
      yield* heldSpan
      const context = yield* runtime.contextEffect
      // Release, which sends what telemetry holds, is over before the connections are read.
      yield* runtime.disposeEffect
      expect(Context.get(context, BrowserTracing).settings).toBeUndefined()
      expect(server.connections()).toBe(0)
    }))
})
