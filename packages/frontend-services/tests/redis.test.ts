import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Effect, Redacted } from "effect"

import type { HealthChecked } from "../src/health-check.ts"
import { RedisService, type RedisSettings } from "../src/redis.ts"
import { fakeRedis, type FakeRedisOptions, unusedPort } from "./helpers/local-servers.ts"
import { planned } from "./helpers/planned.ts"

const attempt = (settings: RedisSettings) =>
  RedisService.use((service) => service.check).pipe(Effect.provide(RedisService.layer(settings)))

const attemptAgainst = Effect.fnUntraced(function*(options: FakeRedisOptions, password?: string) {
  const server = yield* fakeRedis(options)
  yield* attempt({
    password: password === undefined ? undefined : Redacted.make(password),
    url: server.url
  })
  return server
})

/** What the client sends to open a connection, and the check's one request. None changes anything. */
const readOnlyCommands = new Set(["AUTH", "CLIENT SETINFO", "CLIENT SETNAME", "HELLO", "PING"])

/** A command's name, with the subcommand of `CLIENT`, which also has ones that change the server. */
const commandName = ([name = "", subcommand = ""]: readonly string[]): string =>
  (name.toUpperCase() === "CLIENT" ? `${name} ${subcommand}` : name).toUpperCase()

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The Redis service's types", () => {
  it("carries the fields of a health checked service", () => {
    expectTypeOf<RedisService["Service"]>().toExtend<HealthChecked<"redis">>()
  })
})

describe("The Redis health check", () => {
  planned.live("V-003 passes when Redis accepts the request, which only reads", () =>
    Effect.gen(function*() {
      const server = yield* attemptAgainst({})
      const sent = server.commands.map(commandName)
      expect(sent).toContain("PING")
      expect(sent.filter((name) => !readOnlyCommands.has(name))).toStrictEqual([])
    }))

  planned.live("V-003 passes with the password Redis asks for", () => attemptAgainst({ password: "secret" }, "secret"))

  for (
    const [name, options, password, reason] of [
      ["Redis refuses the password", { password: "secret" }, "wrong", "RefusedCredentials"],
      ["Redis asks for a password and none is set", { password: "secret" }, undefined, "RefusedCredentials"],
      ["Redis asks for none and refuses the one it is given", {}, "secret", "RefusedCredentials"],
      ["the reply makes no sense", { behavior: "garbage" }, undefined, "UnreadableAnswer"],
      ["Redis says it is unavailable", { behavior: "unavailable" }, undefined, "RequestNotAccepted"],
      ["Redis rejects what the request holds", { behavior: "rejects" }, undefined, "RequestNotAccepted"]
    ] as const
  ) {
    planned.live(`V-003 fails with ${reason} when ${name}`, () =>
      Effect.gen(function*() {
        const failure = yield* Effect.flip(attemptAgainst(options, password))
        expect(failure.reason).toBe(reason)
      }))
  }

  planned.live("V-003 fails with NoAnswerInTime when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const failure = yield* Effect.flip(
        attempt({ password: undefined, url: new URL(`redis://127.0.0.1:${port.toString()}`) })
      )
      expect(failure.reason).toBe("NoAnswerInTime")
    }))
})
