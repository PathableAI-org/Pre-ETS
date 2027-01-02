import { fc, it } from "@fast-check/vitest"
import { Cause, Effect, Exit, Redacted, Result } from "effect"
import { describe, expect, expectTypeOf } from "vitest"

import type { RedisSettings } from "../../src/redis.ts"

import { type EnvironmentRecord, InvalidConfiguration, type SessionStoreSettings } from "../../src/startup.ts"
import { boundaryHost, isLoopbackByRule, writtenAddress } from "../helpers/hosts.ts"
import { everythingIn, validated } from "../helpers/startup.ts"

const base = {
  OTEL_EXPORTER_OTLP_ENDPOINT: "https://collector.example.test"
}

const validate = (env: EnvironmentRecord) => Effect.runSync(Effect.result(validated({ ...base, ...env })))

/** The whole failure, naming the address alone, so that a field holding a value would not compare equal. */
const named = (problem: "Invalid" | "Missing") =>
  Result.fail(new InvalidConfiguration({ settings: [{ problem, setting: "REDIS_URL" }] }))

const givenPassword = (env: EnvironmentRecord) =>
  Result.map(validate(env), ({ redis }) => redis.password === undefined ? undefined : Redacted.value(redis.password))

describe("The session store settings", () => {
  it("are what the Redis service takes", () => {
    expectTypeOf<SessionStoreSettings>().toExtend<RedisSettings>()
  })

  it("SPEC-CONFIG-004: names an address of one space as invalid, not missing", () => {
    expect(validate({ REDIS_URL: " " })).toStrictEqual(named("Invalid"))
  })

  // The first two rows are named examples in docs/spec/startup/session_store.md.
  it.each([
    ["rediss://store.example.test:6379", "secret"],
    ["rediss://store.example.test", " secret"],
    ["rediss://store.example.test", "a%20b "]
  ])("SPEC-START-019: gives %s the password %j exactly as written", (url, password) => {
    expect(givenPassword({ REDIS_PASSWORD: password, REDIS_URL: url })).toStrictEqual(Result.succeed(password))
  })

  // These two set no runtime mode, so the environment is a deployed one.
  it.each([undefined, "secret"])(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: names redis://127.1, which is a name and no loopback host, with password %j",
    (password) => {
      expect(validate({ REDIS_PASSWORD: password, REDIS_URL: "redis://127.1" }))
        .toStrictEqual(named("Invalid"))
    }
  )

  const plain = boundaryHost.chain((host) =>
    writtenAddress({ host, port: undefined, tls: false }).map((url) => ({ host, url }))
  )

  it.prop([plain, fc.constantFrom(undefined, "secret")])(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: takes an address over redis:// exactly for a loopback host, whatever the password",
    ({ host, url }, password) => {
      expect(Result.map(validate({ REDIS_PASSWORD: password, REDIS_URL: url }), ({ redis }) => redis.address))
        .toStrictEqual(
          isLoopbackByRule(host)
            ? Result.succeed({ host, port: undefined, tls: false })
            : named("Invalid")
        )
    }
  )

  // No setting name or tag holds the marker.
  const marker = "zqxj7"
  const refusedSettings = fc.oneof(
    // Any text, with a space and the marker after it. Most of it is no URL.
    fc.tuple(fc.string(), fc.string()).map(([before, after]) => ({
      env: { REDIS_PASSWORD: marker, REDIS_URL: `${before} ${marker}${after}` },
      hidden: [marker]
    })),
    fc.constantFrom(
      { env: { REDIS_URL: `rediss://user:${marker}@store.example.test` }, hidden: [marker] },
      { env: { REDIS_URL: "rediss://store.example.test:47017/path" }, hidden: ["47017"] },
      { env: { REDIS_URL: "rediss://192.0.2.77/path" }, hidden: ["192.0.2.77"] },
      { env: { REDIS_URL: "rediss://[2001:db8::10]/path" }, hidden: ["2001:db8::10"] },
      // No parser takes this port.
      { env: { REDIS_URL: "redis://192.0.2.77:47017x" }, hidden: ["192.0.2.77", "47017"] },
      // Refused only for being plain redis:// to another machine.
      { env: { REDIS_URL: "redis://192.0.2.77:47017" }, hidden: ["192.0.2.77", "47017"] },
      { env: { REDIS_PASSWORD: marker, REDIS_URL: "rediss://store.example.test/path" }, hidden: [marker] }
    )
  )

  // Whoever writes out why a start failed relies on this.
  it.prop([refusedSettings])(
    "fails holding no password, IP address or port that was written, and nothing of an unparsable address",
    ({ env, hidden }) => {
      const exit = Effect.runSyncExit(validated({ ...base, ...env }))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const failure = Cause.squash(exit.cause)
        const shown = [JSON.stringify(exit), String(failure), Cause.pretty(exit.cause), everythingIn(failure)].join(
          "\n"
        )
        for (const text of hidden) expect(shown.toLowerCase()).not.toContain(text)
      }
    }
  )
})
