import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Clock, Context, Duration, Effect, Fiber, Layer } from "effect"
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
  checkHealth,
  checkServices,
  type EnvironmentRecord,
  failedStartSendLimit,
  healthCheckTimeLimit,
  runHealthChecks,
  type ServicesDidNotAnswer
} from "../../src/startup.ts"
import type { Telemetry } from "../../src/telemetry.ts"
import { fakeCollector, fakeRedis } from "../helpers/local-servers.ts"
import { allGlobals, globals, heldSpan } from "../helpers/otel-globals.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"
import { built, namedServices } from "../helpers/startup.ts"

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

/**
 * Fails the first attempt with `reason`. Any later one, whenever it starts, accepts 9 seconds in on the test clock, which
 * starts at zero, so nothing here depends on how often the runner asks again.
 */
const acceptsOnARetry = (reason: FailureReason) => {
  let attempts = 0
  return redisCheck(Effect.suspend(() => {
    attempts += 1
    if (attempts === 1) return failing(reason)
    return Effect.flatMap(Clock.currentTimeMillis, (now) => Effect.sleep(Math.max(0, 9000 - now)))
  }))
}

/** What the effect gave once the test clock moved `limits` times 10 seconds, or "still running". */
const afterTheLimit = Effect.fnUntraced(function*<A, E, R>(effect: Effect.Effect<A, E, R>, limits = 1) {
  const fiber = yield* Effect.forkChild(effect)
  for (let moved = 0; moved < limits; moved += 1) yield* TestClock.adjust("10 seconds")
  const exit = fiber.pollUnsafe()
  return exit === undefined ? "still running" : yield* exit
})

/** "passed", or the services the failed check names. */
const outcome = <R>(check: Effect.Effect<void, ServicesDidNotAnswer, R>) =>
  Effect.match(check, { onFailure: namedServices, onSuccess: () => "passed" })

describe("The health check runner", () => {
  it("SPEC-START-016: gives each check 10 seconds", () => {
    expect(Duration.toMillis(healthCheckTimeLimit)).toBe(10_000)
  })

  // The two are what a service that is briefly away gives.
  for (const reason of ["NoAnswerInTime", "RequestNotAccepted"] as const) {
    it.effect(`SPEC-START-016: passes a service that accepts on a retry 9 seconds in, after ${reason}`, () =>
      Effect.gen(function*() {
        expect(yield* afterTheLimit(outcome(checkHealth(acceptsOnARetry(reason))))).toBe("passed")
      }))
  }

  it.effect("SPEC-START-016: ends an attempt that never ends", () =>
    Effect.gen(function*() {
      expect(yield* afterTheLimit(outcome(checkHealth(redisCheck(Effect.never))))).toStrictEqual(["redis"])
    }))

  for (const reason of ["NoAnswerInTime", "RefusedCredentials", "UnreadableAnswer", "RequestNotAccepted"] as const) {
    it.effect(`SPEC-START-019: fails naming the service when every attempt ends with ${reason}`, () =>
      Effect.gen(function*() {
        expect(yield* afterTheLimit(outcome(checkHealth(redisCheck(failing(reason)))))).toStrictEqual(["redis"])
      }))
  }

  it.effect("names every listed service that did not answer", () =>
    Effect.gen(function*() {
      const services = Layer.mergeAll(
        Layer.succeed(FirstService, redisCheck(failing("RefusedCredentials"))),
        Layer.succeed(SecondService, collectorCheck(Effect.never))
      )
      const checks = checkServices([FirstService, SecondService]).pipe(Effect.provide(services))
      // Twice the limit, which is what the two need when asked one after another.
      const named = yield* afterTheLimit(outcome(checks), 2)
      expect(named).toHaveLength(2)
      expect(named).toStrictEqual(expect.arrayContaining(["redis", "collector"]))
    }))

  // The spec leaves open whether the services are asked one after another or at once.
  it.effect("SPEC-START-016: ends the check of every listed service within its own 10 seconds", () =>
    Effect.gen(function*() {
      interface Times {
        asked?: number
        ended?: number
      }
      const redis: Times = {}
      const collector: Times = {}
      const endless = (times: Times) =>
        Clock.currentTimeMillis.pipe(
          Effect.flatMap((now) => {
            times.asked ??= now
            return Effect.never
          }),
          Effect.ensuring(Effect.flatMap(Clock.currentTimeMillis, (now) =>
            Effect.sync(() => {
              times.ended = now
            })))
        )
      const services = Layer.mergeAll(
        Layer.succeed(FirstService, redisCheck(endless(redis))),
        Layer.succeed(SecondService, collectorCheck(endless(collector)))
      )
      const checks = checkServices([FirstService, SecondService]).pipe(Effect.provide(services))
      const named = yield* afterTheLimit(outcome(checks), 2)
      expect(named).toHaveLength(2)
      expect(named).toStrictEqual(expect.arrayContaining(["redis", "collector"]))
      for (const { asked, ended } of [redis, collector]) {
        expect(asked).toBeDefined()
        expect((ended ?? Number.POSITIVE_INFINITY) - (asked ?? 0)).toBeLessThanOrEqual(10_000)
      }
    }))

  it.effect("names only the service that failed", () =>
    Effect.gen(function*() {
      const services = Layer.mergeAll(
        Layer.succeed(FirstService, redisCheck(Effect.void)),
        Layer.succeed(SecondService, collectorCheck(failing("RequestNotAccepted")))
      )
      const checks = checkServices([FirstService, SecondService]).pipe(Effect.provide(services))
      expect(yield* afterTheLimit(outcome(checks))).toStrictEqual(["collector"])
    }))

  it.effect("SPEC-START-016: ends a check whose retry never ends", () =>
    Effect.gen(function*() {
      let attempts = 0
      const check = redisCheck(Effect.suspend(() => {
        attempts += 1
        return attempts === 1 ? failing("RequestNotAccepted") : Effect.never
      }))
      expect(yield* afterTheLimit(outcome(checkHealth(check)))).toStrictEqual(["redis"])
    }))
})

/** Builds the runtime for a collector and a Redis, with what else the record sets, released with the test's scope. */
const starting = Effect.fnUntraced(function*(collector: URL, env: EnvironmentRecord = {}) {
  const redis = yield* fakeRedis()
  return yield* Effect.acquireRelease(
    built({
      OTEL_EXPORTER_OTLP_ENDPOINT: collector.href,
      OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=synthetic-key",
      REDIS_URL: redis.url.href,
      ...env
    }),
    ({ runtime }) => runtime.disposeEffect
  )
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

describe("Checking the collector", () => {
  it.live("SPEC-START-019: completes only once the collector has accepted the start span", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector()
      yield* runHealthChecks(yield* starting(server.url, { TELEMETRY_EXPORT_TIMING: "batch" }))
      expect(server.requests.map(({ path }) => path)).toContain("/v1/traces")
    }))

  it.live("SPEC-START-019: fails naming the collector and resets the OpenTelemetry globals", () =>
    Effect.gen(function*() {
      const server = yield* fakeCollector({ behavior: 401 })
      const failure = yield* Effect.flip(runHealthChecks(yield* starting(server.url)))
      expect(namedServices(failure.reason)).toStrictEqual(["collector"])
      expect(globals()).toStrictEqual(allGlobals(false))
    }))

  it.effect("SPEC-START-016: ends an attempt still unfinished at 10 seconds", () =>
    Effect.gen(function*() {
      // Answers the first request, made here, and never the start span.
      const server = yield* fakeCollector({ behavior: "silent-after-first" })
      yield* Effect.promise(() => fetch(server.url, { method: "POST" }))
      const fiber = yield* Effect.forkChild(Effect.flip(runHealthChecks(yield* starting(server.url))))
      yield* Effect.promise(() => vi.waitUntil(() => server.requests.length > 1))
      // The test clock stands for the step's limit; the export's own 8 s timeout runs on real timers.
      yield* TestClock.adjust("9999 millis")
      expect(fiber.pollUnsafe()).toBeUndefined()
      yield* TestClock.adjust("1 milli")
      // The failed step releases the runtime, which waits for its own limit.
      yield* TestClock.adjust(failedStartSendLimit)
      const failure = yield* Fiber.join(fiber)
      expect(namedServices(failure.reason)).toStrictEqual(["collector"])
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
