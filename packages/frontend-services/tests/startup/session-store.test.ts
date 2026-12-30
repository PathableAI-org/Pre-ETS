import { fc, it } from "@fast-check/vitest"
import { Cause, Effect, Exit, Redacted, Result } from "effect"
import { describe, expect, expectTypeOf } from "vitest"

import type { RedisSettings } from "../../src/redis.ts"

import {
  type EnvironmentRecord,
  InvalidConfiguration,
  type SessionStoreSettings,
  validateConfiguration
} from "../../src/startup.ts"
import { boundaryHost, isLoopbackByRule, nameHost, writtenAddress } from "../helpers/hosts.ts"

const base = {
  OTEL_EXPORTER_OTLP_ENDPOINT: "https://collector.example.test",
  OTEL_SERVICE_NAME: "pre-ets-frontend"
}

const validate = (env: EnvironmentRecord) => Effect.runSync(Effect.result(validateConfiguration({ ...base, ...env })))

/** The whole failure, so that a field holding a value would not compare equal. */
const named = (setting: "REDIS_PASSWORD" | "REDIS_URL", problem: "Invalid" | "Missing") =>
  Result.fail(new InvalidConfiguration({ settings: [{ problem, setting }] }))

const givenPassword = (env: EnvironmentRecord) =>
  Result.map(validate(env), ({ redis }) => redis.password === undefined ? undefined : Redacted.value(redis.password))

describe("The session store settings", () => {
  it("are what the Redis service takes", () => {
    expectTypeOf<SessionStoreSettings>().toExtend<RedisSettings>()
  })

  it("gives the address and no password when none is set", () => {
    const result = validate({ REDIS_URL: "redis://localhost:6379" })
    expect(Result.map(result, ({ redis }) => redis)).toStrictEqual(Result.succeed({
      address: { host: nameHost("localhost"), port: 6379, tls: false },
      password: undefined
    }))
  })

  it.each([undefined, "secret", ""])(
    "SPEC-CONFIG-004: names an unset address as missing, with password %j",
    (password) => {
      expect(validate({ REDIS_PASSWORD: password })).toStrictEqual(named("REDIS_URL", "Missing"))
    }
  )

  it("SPEC-CONFIG-004: names an address of one space as invalid, not missing", () => {
    expect(validate({ REDIS_URL: " " })).toStrictEqual(named("REDIS_URL", "Invalid"))
  })

  it.each(["secret", ""])("SPEC-CONFIG-004: names an invalid address alone, with password %j", (password) => {
    expect(validate({ REDIS_PASSWORD: password, REDIS_URL: "rediss://not a host" }))
      .toStrictEqual(named("REDIS_URL", "Invalid"))
  })

  // The first two rows are named examples in docs/spec/startup/session_store.md.
  it.each([
    ["rediss://store.example.test:6379", "secret"],
    ["rediss://store.example.test", " secret"],
    ["rediss://store.example.test", "a%20b "]
  ])("gives %s the password %j exactly as written", (url, password) => {
    expect(givenPassword({ REDIS_PASSWORD: password, REDIS_URL: url })).toStrictEqual(Result.succeed(password))
  })

  // These two set no runtime mode, so the environment is a deployed one. They wait for a pipeline that judges the address
  // by the environment (#1011). Remove only the marks then.
  it.fails.each([undefined, "secret"])(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: names redis://127.1, which is a name and no loopback host, with password %j",
    (password) => {
      expect(validate({ REDIS_PASSWORD: password, REDIS_URL: "redis://127.1" }))
        .toStrictEqual(named("REDIS_URL", "Invalid"))
    }
  )

  const plain = boundaryHost.chain((host) =>
    writtenAddress({ host, port: undefined, tls: false }).map((url) => ({ host, url }))
  )

  it.fails.prop([plain, fc.constantFrom(undefined, "secret")])(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: takes an address over redis:// exactly for a loopback host, whatever the password",
    ({ host, url }, password) => {
      expect(Result.map(validate({ REDIS_PASSWORD: password, REDIS_URL: url }), ({ redis }) => redis.address))
        .toStrictEqual(
          isLoopbackByRule(host)
            ? Result.succeed({ host, port: undefined, tls: false })
            : named("REDIS_URL", "Invalid")
        )
    }
  )

  // No setting name or tag holds the marker.
  const marker = "zqxj7"
  const refusedSettings = fc.oneof(
    fc.tuple(fc.string(), fc.string()).map(([before, after]) => ({
      REDIS_PASSWORD: marker,
      REDIS_URL: `${before} ${marker}${after}`
    })),
    fc.constantFrom(
      { REDIS_URL: `redis://user:${marker}@store.example.test` },
      { REDIS_URL: `redis://${marker}.example.test:0` },
      { REDIS_URL: `redis://[${marker}]` },
      { REDIS_PASSWORD: marker, REDIS_URL: `redis://${marker}.example.test` }
    )
  )

  it.prop([refusedSettings])("fails without holding what was written", (env) => {
    const exit = Effect.runSyncExit(validateConfiguration({ ...base, ...env }))
    expect(Exit.isFailure(exit)).toBe(true)
    if (Exit.isFailure(exit)) {
      const shown = [JSON.stringify(exit), String(Cause.squash(exit.cause)), Cause.pretty(exit.cause)].join("\n")
      expect(shown.toLowerCase()).not.toContain(marker)
    }
  })
})
