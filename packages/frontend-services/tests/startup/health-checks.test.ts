import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Clock, Context, Duration, Effect, Exit, Fiber, Layer } from "effect"
import { TestClock } from "effect/testing"

import {
  type FailureReason,
  type HealthCheck,
  HealthCheckAttemptFailed,
  type HealthChecked
} from "../../src/health-check.ts"
import type { BrowserTracing } from "../../src/observability.ts"
import { RedisService } from "../../src/redis.ts"
import {
  checkHealth,
  checkServices,
  type healthCheckedServices,
  healthCheckTimeLimit,
  ServicesDidNotAnswer,
  type StartupServices
} from "../../src/startup.ts"
import type { Telemetry } from "../../src/telemetry.ts"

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
  it("V-003 gives each check 10 seconds", () => {
    expect(Duration.toMillis(healthCheckTimeLimit)).toBe(10_000)
  })

  it.effect("V-003 passes a service that accepts the request", () => checkHealth(redisCheck(Effect.void)))

  it.effect(
    "V-003 passes a service that accepts on a retry 9 seconds in",
    () => pastTheLimit(checkHealth(acceptsAfter(9)))
  )

  it.effect(
    "V-003 attempts a check that owns its retries once, within the time limit",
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

  it.effect("V-003 retries an attempt that got no answer in time", () =>
    Effect.gen(function*() {
      let attempts = 0
      const check = redisCheck(Effect.suspend(() => {
        attempts += 1
        return attempts === 1 ? failing("NoAnswerInTime") : Effect.void
      }))
      yield* pastTheLimit(checkHealth(check))
    }))

  it.effect("V-003 gives no answer in time to an attempt that never ends", () =>
    Effect.gen(function*() {
      expect(yield* failureFor(redisCheck(Effect.never))).toStrictEqual(failureOf("NoAnswerInTime"))
    }))

  it.effect(
    "V-003 gives no answer in time to a service that would accept 11 seconds in",
    () =>
      Effect.gen(function*() {
        const slow = redisCheck(Effect.sleep("11 seconds"))
        expect(yield* failureFor(slow)).toStrictEqual(failureOf("NoAnswerInTime"))
      })
  )

  for (const reason of ["NoAnswerInTime", "RefusedCredentials", "UnreadableAnswer", "RequestNotAccepted"] as const) {
    it.effect(`V-003 names the service with ${reason} when every attempt fails so`, () =>
      Effect.gen(function*() {
        expect(yield* failureFor(redisCheck(failing(reason)))).toStrictEqual(failureOf(reason))
      }))
  }

  it.effect(
    "V-003 names every listed service that did not answer, each with its reason",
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

  it.effect("V-003 gives the listed checks their 10 seconds at the same time", () =>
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

  it.effect("V-003 names only the service that failed", () =>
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
    it.effect(`V-002 attempts a check that fails with ${reason} once`, () =>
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

  it.effect("V-003 gives the reason of the last attempt that finished when a retry never ends", () =>
    Effect.gen(function*() {
      let attempts = 0
      const check = redisCheck(Effect.suspend(() => {
        attempts += 1
        return attempts === 1 ? failing("RequestNotAccepted") : Effect.never
      }))
      expect(yield* failureFor(check)).toStrictEqual(failureOf("RequestNotAccepted"))
      expect(attempts).toBe(2)
    }))

  it.effect("V-004 fails a check that owns its retries at once, without waiting for the time limit", () =>
    Effect.gen(function*() {
      const fiber = yield* Effect.forkChild(Effect.flip(checkHealth(collectorCheck(failing("RequestNotAccepted")))))
      yield* TestClock.adjust("1 milli")
      expect(fiber.pollUnsafe()).toStrictEqual(Exit.succeed(
        new ServicesDidNotAnswer({ services: [{ reason: "RequestNotAccepted", service: "collector" }] })
      ))
    }))
})
