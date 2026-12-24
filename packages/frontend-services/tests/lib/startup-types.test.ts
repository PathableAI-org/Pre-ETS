/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
import { describe, expectTypeOf, it } from "@effect/vitest"
import { Context, type Effect } from "effect"

import type { HealthChecked } from "../../src/health-check.ts"

import { RedisService } from "../../src/redis.ts"
import type { BrowserTracingSettings, Telemetry } from "../../src/telemetry.ts"

import {
  type buildRuntime,
  checkServices,
  type runHealthChecks,
  type StartingRuntime,
  type ValidConfiguration
} from "../../src/startup.ts"

class Checked extends Context.Service<Checked, HealthChecked<"redis">>()("Checked") {}
class Unchecked extends Context.Service<Unchecked, { readonly name: string }>()("Unchecked") {}
class Unnamed extends Context.Service<Unnamed, HealthChecked<"search">>()("Unnamed") {}

type Env = Readonly<Record<string, string | undefined>>
type Listable = Parameters<typeof checkServices>[0][number]

describe("The pipeline's types", () => {
  it("takes each step's input only from the step before it", () => {
    expectTypeOf<Env>().not.toExtend<Parameters<typeof buildRuntime>[0]>()
    expectTypeOf<Env>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
    expectTypeOf<ValidConfiguration>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
  })

  it("builds a starting runtime, which a valid configuration is not", () => {
    expectTypeOf<Effect.Success<ReturnType<typeof buildRuntime>>>().toEqualTypeOf<StartingRuntime>()
    expectTypeOf<ValidConfiguration>().not.toExtend<StartingRuntime>()
  })

  it("V-007 gives the browser tracing settings no field that can carry the collector headers", () => {
    expectTypeOf<Telemetry["Service"]["browserTracing"]>().toEqualTypeOf<BrowserTracingSettings | undefined>()
    expectTypeOf<keyof BrowserTracingSettings>().toEqualTypeOf<"endpoint">()
  })

  it("lists only a service that has a health check under a known name", () => {
    expectTypeOf<typeof Checked>().toExtend<Listable>()
    expectTypeOf<typeof RedisService>().toExtend<Listable>()
    expectTypeOf<typeof Unchecked>().not.toExtend<Listable>()
    expectTypeOf<typeof Telemetry>().not.toExtend<Listable>()
    expectTypeOf<typeof Unnamed>().not.toExtend<Listable>()
  })

  it("requires every listed service to run the checks", () => {
    const listed = () => checkServices([Checked, RedisService])
    type Checks = ReturnType<typeof listed>
    expectTypeOf<Effect.Services<Checks>>().toEqualTypeOf<Checked | RedisService>()
    expectTypeOf<Checks>().not.toExtend<Effect.Effect<unknown, unknown>>()
  })
})
