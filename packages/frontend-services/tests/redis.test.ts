import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { Cause, Effect, Exit, Fiber, Logger, Redacted, Result, Scope } from "effect"
import * as NetAddress from "effect/net/NetAddress"
import { randomUUID } from "node:crypto"
import { getCACertificates, setDefaultCACertificates } from "node:tls"
import { inspect } from "node:util"

import type { HealthChecked } from "../src/health-check.ts"
import { type RedisHost, RedisService, type RedisSettings } from "../src/redis.ts"
import {
  fakeRedis,
  type FakeRedisOptions,
  recordingServer,
  selfSignedCertificate,
  tlsServer,
  unusedPort
} from "./helpers/local-servers.ts"

const attempt = (settings: RedisSettings) =>
  RedisService.use((service) => service.check).pipe(Effect.provide(RedisService.layer(settings)))

/** An IP address written without brackets, or a name. */
const hostOf = (text: string): RedisHost =>
  Result.match(NetAddress.ipFromString(text), {
    onFailure: () => ({ _tag: "Name", name: text }),
    onSuccess: (address) => ({ _tag: "IpAddress", address })
  })

const plainAt = (port: number) => ({ host: hostOf("127.0.0.1"), port, tls: false })

const attemptAgainst = Effect.fnUntraced(function*(options: FakeRedisOptions, password?: string) {
  const server = yield* fakeRedis(options)
  yield* attempt({
    address: plainAt(Number(server.url.port)),
    password: password === undefined ? undefined : Redacted.make(password)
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
  it.live("V-003 passes when Redis accepts the request, which only reads", () =>
    Effect.gen(function*() {
      const server = yield* attemptAgainst({})
      const sent = server.commands.map(commandName)
      expect(sent).toContain("PING")
      expect(sent.filter((name) => !readOnlyCommands.has(name))).toStrictEqual([])
    }))

  it.live("V-003 passes with the password Redis asks for", () => attemptAgainst({ password: "secret" }, "secret"))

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
    it.live(`V-003 fails with ${reason} when ${name}`, () =>
      Effect.gen(function*() {
        const failure = yield* Effect.flip(attemptAgainst(options, password))
        expect(failure.reason).toBe(reason)
      }))
  }

  it.live("V-003 fails with NoAnswerInTime when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const failure = yield* Effect.flip(
        attempt({ address: plainAt(port), password: undefined })
      )
      expect(failure.reason).toBe("NoAnswerInTime")
    }))
})

const localRedis = new URL(process.env.REDIS_URL ?? "redis://127.0.0.1:6379")
const localRedisAddress = {
  host: hostOf(localRedis.hostname.replace(/^\[(.*)\]$/, "$1")),
  port: localRedis.port === "" ? undefined : Number(localRedis.port),
  tls: localRedis.protocol === "rediss:"
}

const password = "pw-7f3a-distinctive"

const at = (port: number, scheme = "redis", host = "127.0.0.1", secret?: string): RedisSettings => ({
  address: { host: hostOf(host), port, tls: scheme === "rediss" },
  password: secret === undefined ? undefined : Redacted.make(secret)
})

const withService = <A, E, R>(
  settings: RedisSettings,
  use: (service: RedisService["Service"]) => Effect.Effect<A, E, R>
) => RedisService.use(use).pipe(Effect.provide(RedisService.layer(settings)))

const until = (condition: () => boolean) =>
  Effect.gen(function*() {
    while (!condition()) yield* Effect.sleep("5 millis")
  })

describe("The Redis service's connection", () => {
  it.live("V-001 builds with nothing listening", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      yield* withService(at(port), () => Effect.void)
    }))

  it.live("V-001 contacts Redis only at the first use", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis()
      yield* withService(at(server.port), (service) =>
        Effect.gen(function*() {
          yield* Effect.sleep("50 millis")
          expect(server.connections()).toBe(0)
          yield* service.check
          expect(server.connections()).toBe(1)
        }))
    }))

  it.live("V-008 (at the service) runs a SET and a GET against the local Redis", () =>
    withService({ address: localRedisAddress, password: undefined }, ({ redis }) =>
      Effect.gen(function*() {
        const key = `redis-service-test:${randomUUID()}`
        yield* redis.send("SET", key, "stored")
        const value = yield* redis.send("GET", key)
        yield* redis.send("DEL", key)
        expect(value).toBe("stored")
      })))

  it.live("V-003 passes against the local Redis", () =>
    withService({ address: localRedisAddress, password: undefined }, (service) => service.check))

  it.live("shares one connection between first uses made together", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis()
      yield* withService(
        at(server.port),
        (service) =>
          Effect.all([service.check, service.check, service.redis.send("GET", "key")], { concurrency: "unbounded" })
      )
      expect(server.connections()).toBe(1)
    }))

  // With `rediss` the socket is still connecting, in its TLS handshake; with `redis` it awaits the first reply.
  for (const scheme of ["redis", "rediss"]) {
    it.live(`V-005 closes a ${scheme} connection interrupted while opening, and opens a new one next`, () =>
      Effect.gen(function*() {
        const server = yield* recordingServer()
        yield* withService(at(server.port, scheme), (service) =>
          Effect.gen(function*() {
            for (const attempts of [1, 2]) {
              const fiber = yield* Effect.forkChild(service.check)
              yield* until(() => server.connections() === attempts && server.received().length > 0)
              yield* Fiber.interrupt(fiber)
              yield* server.closed
            }
          }))
        expect(server.connections()).toBe(2)
      }))
  }

  it.live("V-005 keeps an opening connection while another caller still waits for it", () =>
    Effect.gen(function*() {
      const server = yield* recordingServer()
      yield* withService(at(server.port), (service) =>
        Effect.gen(function*() {
          const first = yield* Effect.forkChild(service.check)
          const second = yield* Effect.forkChild(service.check)
          yield* until(() => server.received().length > 0)
          yield* Fiber.interrupt(first)
          const closed = yield* server.closed.pipe(Effect.timeoutOption("100 millis"))
          expect(closed._tag).toBe("None")
          yield* Fiber.interrupt(second)
          yield* server.closed
        }))
      expect(server.connections()).toBe(1)
    }))

  it.live("V-005 keeps an open connection when a check is interrupted", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis({ holdFirstPing: true })
      yield* withService(at(server.port), (service) =>
        Effect.gen(function*() {
          yield* service.redis.send("GET", "key")
          const fiber = yield* Effect.forkChild(service.check)
          yield* until(() => server.commands.some(([name]) => name === "PING"))
          yield* Fiber.interrupt(fiber)
          yield* service.redis.send("GET", "key")
        }))
      expect(server.connections()).toBe(1)
    }))

  it.live("V-005 closes the connection when the layer is released", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis()
      yield* withService(at(server.port), (service) => service.check)
      yield* server.closed
      expect(server.connections()).toBe(1)
    }))

  it.live("V-010 fails at once while Redis is away and works again when it is back", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      yield* withService(at(port), (service) =>
        Effect.gen(function*() {
          const whileAway = Effect.gen(function*() {
            yield* Effect.flip(service.redis.send("GET", "key")).pipe(Effect.timeout("1 second"))
            const failure = yield* Effect.flip(service.check).pipe(Effect.timeout("1 second"))
            expect(failure.reason).toBe("NoAnswerInTime")
          })
          const whileBack = Effect.scoped(Effect.gen(function*() {
            yield* fakeRedis({ port })
            yield* service.redis.send("SET", "key", "value")
            yield* service.check
          }))
          yield* whileAway
          yield* whileBack
          yield* whileAway
          yield* whileBack
        }))
    }))

  it.live("V-010 replaces a lost connection at once while a reservation on it is still held", () =>
    withService({ address: localRedisAddress, password: undefined }, ({ check, redis }) =>
      Effect.gen(function*() {
        const lost = yield* redis.send<number>("CLIENT", "ID")
        const reservation = yield* Scope.make()
        yield* Effect.gen(function*() {
          const reserved = yield* redis.reserve.pipe(Scope.provide(reservation))
          // Only this service's shared connection is killed: other tests use the same Redis.
          yield* reserved.send("CLIENT", "KILL", "ID", lost.toString())
          yield* Effect.sleep("100 millis")
          // Joining a fork bounds the wait even where the check cannot be interrupted.
          const fiber = yield* Effect.forkChild(check)
          yield* Fiber.join(fiber).pipe(Effect.timeout("500 millis"))
          expect(yield* redis.send<number>("CLIENT", "ID")).not.toBe(lost)
          expect(yield* reserved.send("PING")).toBe("PONG")
        }).pipe(Effect.ensuring(Scope.close(reservation, Exit.void)))
      })))
})

describe("A failed Redis health check", () => {
  const failures = [
    ["a refused password", Effect.map(fakeRedis({ password: "secret" }), ({ port }) => port), "RefusedCredentials"],
    ["nothing listening", unusedPort, "NoAnswerInTime"]
  ] as const

  for (const [name, serverPort, reason] of failures) {
    it.live(`V-012 holds the reason alone after ${name}`, () =>
      Effect.gen(function*() {
        const port = yield* serverPort
        const exit = yield* Effect.exit(
          withService(at(port, "redis", "127.0.0.1", password), (service) => service.check)
        )
        const failure = yield* Effect.flip(exit)
        expect(Object.fromEntries(Object.entries(failure))).toStrictEqual({ _tag: "HealthCheckAttemptFailed", reason })
        expect(failure.cause).toBeUndefined()
        const shown = [
          JSON.stringify(failure),
          String(failure),
          Exit.isFailure(exit) ? Cause.pretty(exit.cause) : ""
        ].join("\n")
        for (const hidden of [password, `127.0.0.1:${port.toString()}`, "WRONGPASS", "ECONNREFUSED"]) {
          expect(shown).not.toContain(hidden)
        }
      }))
  }
})

describe("The Redis service's log output", () => {
  it.live("holds no address after a failed check", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const lines: string[] = []
      const capture = Logger.make(({ cause, message }) => {
        lines.push(inspect([message, cause], { depth: Number.POSITIVE_INFINITY }))
      })
      yield* Effect.flip(withService(at(port), (service) => service.check)).pipe(
        Effect.provide(Logger.layer([capture]))
      )
      expect(lines.join("\n")).not.toContain(`127.0.0.1:${port.toString()}`)
    }))
})

/** Trusts one more certificate authority until the test's scope closes. */
const trust = (certificate: string) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const before = getCACertificates("default")
      setDefaultCACertificates([...before, certificate])
      return before
    }),
    (before) =>
      Effect.sync(() => {
        setDefaultCACertificates(before)
      })
  )

describe("The Redis service with a rediss address", () => {
  it.live("V-011 sends the password over TLS to a server proved to be the named host", () =>
    Effect.gen(function*() {
      const certificate = yield* selfSignedCertificate("localhost")
      yield* trust(certificate.cert)
      const redis = yield* fakeRedis({ password })
      const server = yield* tlsServer(certificate, redis.port)
      yield* withService(at(server.port, "rediss", "localhost", password), (service) => service.check)
      expect(server.serverNames).toStrictEqual(["localhost"])
      expect(server.received()).toContain(password)
    }))

  for (
    const [name, host, trusted] of [
      ["is signed by no trusted authority", "localhost", false],
      ["names another host", "other.example.test", true]
    ] as const
  ) {
    it.live(`V-011 sends nothing to a server whose certificate ${name}`, () =>
      Effect.gen(function*() {
        const certificate = yield* selfSignedCertificate(host)
        if (trusted) yield* trust(certificate.cert)
        const server = yield* tlsServer(certificate)
        const failure = yield* Effect.flip(
          withService(at(server.port, "rediss", "localhost", password), (service) => service.check)
        )
        yield* server.closed
        expect(failure.reason).toBe("UnreadableAnswer")
        expect(server.connections()).toBe(1)
        expect(server.received()).toBe("")
      }))
  }

  it.live("V-011 never falls back to a plain connection", () =>
    Effect.gen(function*() {
      const server = yield* recordingServer("+OK\r\n")
      const failure = yield* Effect.flip(
        withService(at(server.port, "rediss", "127.0.0.1", password), (service) => service.check)
      )
      expect(failure.reason).toBe("UnreadableAnswer")
      expect(server.connections()).toBe(1)
      // 0x16 opens a TLS handshake record.
      expect(server.received()[0]).toBe(0x16)
      expect(server.received().includes(password)).toBe(false)
    }))
})
