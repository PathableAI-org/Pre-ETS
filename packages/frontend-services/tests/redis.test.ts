import { describe, expect, it } from "@effect/vitest"
import { Cause, Effect, Exit, Fiber, Logger, Redacted, Result, Schema, Scope } from "effect"
import * as NetAddress from "effect/net/NetAddress"
import { randomUUID } from "node:crypto"
import { getCACertificates, setDefaultCACertificates } from "node:tls"
import { inspect } from "node:util"

import { type RedisHost, RedisService, type RedisSettings } from "../src/redis.ts"
import { RedisURLFromString } from "../src/startup.ts"
import {
  fakeRedis,
  type FakeRedisOptions,
  recordingServer,
  selfSignedCertificate,
  tlsServer,
  unusedPort
} from "./helpers/local-servers.ts"
import { everythingIn } from "./helpers/startup.ts"

const attempt = (settings: RedisSettings) =>
  RedisService.use((service) => service.check).pipe(Effect.provide(RedisService.layer(settings)))

const hosts = {
  "127.0.0.1": { _tag: "IpAddress", address: Result.getOrThrow(NetAddress.ipv4FromOctets([127, 0, 0, 1])) },
  localhost: { _tag: "Name", name: "localhost" }
} satisfies Record<string, RedisHost>

const plainAt = (port: number) => ({ host: hosts["127.0.0.1"], port, tls: false })

const attemptAgainst = Effect.fnUntraced(function*(options: FakeRedisOptions, password?: string) {
  const server = yield* fakeRedis(options)
  yield* attempt({
    address: plainAt(Number(server.url.port)),
    password: password === undefined ? undefined : Redacted.make(password)
  })
  return server
})

/**
 * What the client sends to open a connection, and commands that only read. The spec leaves open which request the check
 * makes, so another command that only reads may be added.
 */
const readOnlyCommands = new Set(
  "AUTH,CLIENT SETINFO,CLIENT SETNAME,HELLO,DBSIZE,ECHO,EXISTS,GET,INFO,PING,STRLEN,TIME,TTL,TYPE".split(",")
)

/** A command's name, with the subcommand of `CLIENT`, which also has ones that change the server. */
const commandName = ([name = "", subcommand = ""]: readonly string[]): string =>
  (name.toUpperCase() === "CLIENT" ? `${name} ${subcommand}` : name).toUpperCase()

describe("The Redis health check", () => {
  it.live("SPEC-START-019: passes when Redis accepts the request, which only reads", () =>
    Effect.gen(function*() {
      const server = yield* attemptAgainst({})
      const sent = server.commands.map(commandName)
      expect(sent.length).toBeGreaterThan(0)
      expect(sent.filter((name) => !readOnlyCommands.has(name))).toStrictEqual([])
    }))

  for (
    const [name, options, password] of [
      ["Redis refuses the password", { password: "secret" }, "wrong"],
      ["Redis asks for a password and none is set", { password: "secret" }, undefined],
      ["Redis asks for none and refuses the one it is given", {}, "secret"],
      ["the reply makes no sense", { behavior: "garbage" }, undefined],
      ["Redis rejects what the request holds", { behavior: "rejects" }, undefined]
    ] as const
  ) {
    it.live(`SPEC-START-019: fails when ${name}`, () =>
      Effect.gen(function*() {
        const result = yield* Effect.result(attemptAgainst(options, password))
        expect(Result.isFailure(result)).toBe(true)
      }))
  }

  // The health check runner asks again on these two reasons, which a store that is briefly away relies on.
  it.live("SPEC-START-019: fails with RequestNotAccepted when Redis says it is unavailable", () =>
    Effect.gen(function*() {
      const failure = yield* Effect.flip(attemptAgainst({ behavior: "unavailable" }))
      expect(failure.reason).toBe("RequestNotAccepted")
    }))

  it.live("SPEC-START-019: fails with NoAnswerInTime when nothing listens", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      const failure = yield* Effect.flip(
        attempt({ address: plainAt(port), password: undefined })
      )
      expect(failure.reason).toBe("NoAnswerInTime")
    }))
})

const localRedisAddress = Schema.decodeUnknownSync(RedisURLFromString)(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379"
)

const password = "pw-7f3a-distinctive"

const at = (
  port: number,
  scheme = "redis",
  host: keyof typeof hosts = "127.0.0.1",
  secret?: string
): RedisSettings => ({
  address: { host: hosts[host], port, tls: scheme === "rediss" },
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
  it.live("contacts Redis only at the first use", () =>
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

  it.live("runs a SET and a GET against the local Redis", () =>
    withService({ address: localRedisAddress, password: undefined }, ({ redis }) =>
      Effect.gen(function*() {
        const key = `redis-service-test:${randomUUID()}`
        yield* redis.send("SET", key, "stored")
        const value = yield* redis.send("GET", key)
        yield* redis.send("DEL", key)
        expect(value).toBe("stored")
      })))

  it.live("passes against the local Redis", () =>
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
    it.live(`closes a ${scheme} connection interrupted while opening, and opens a new one next`, () =>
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

  it.live("keeps an opening connection while another caller still waits for it", () =>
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

  // The time limit interrupts a check, and whatever else uses the connection relies on it staying open.
  it.live("keeps an open connection when a check is interrupted", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis()
      yield* withService(at(server.port), (service) =>
        Effect.gen(function*() {
          yield* service.redis.send("GET", "key")
          const sent = server.commands.length
          server.holdNextReply()
          const fiber = yield* Effect.forkChild(service.check)
          yield* until(() => server.commands.length > sent)
          yield* Fiber.interrupt(fiber)
          yield* service.redis.send("GET", "key")
        }))
      expect(server.connections()).toBe(1)
    }))

  it.live("closes the connection when the layer is released", () =>
    Effect.gen(function*() {
      const server = yield* fakeRedis()
      yield* withService(at(server.port), (service) => service.check)
      yield* server.closed
      expect(server.connections()).toBe(1)
    }))

  // Whoever uses the session store relies on an answer soon, and on needing no restart once Redis is back.
  it.live("fails at once while Redis is away and works again when it is back", () =>
    Effect.gen(function*() {
      const port = yield* unusedPort
      yield* withService(at(port), (service) =>
        Effect.gen(function*() {
          const whileAway = Effect.gen(function*() {
            yield* Effect.flip(service.redis.send("GET", "key")).pipe(Effect.timeout("1 second"))
            const result = yield* Effect.result(service.check).pipe(Effect.timeout("1 second"))
            expect(Result.isFailure(result)).toBe(true)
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

  it.live("replaces a lost connection at once while a reservation on it is still held", () =>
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
    ["a refused password", "redis", Effect.map(fakeRedis({ password: "secret" }), ({ port }) => port)],
    ["nothing listening", "redis", unusedPort],
    // Node's own error for this one names the IP address.
    [
      "a certificate that names another host",
      "rediss",
      Effect.gen(function*() {
        const certificate = yield* selfSignedCertificate("other.example.test")
        yield* trust(certificate.cert)
        return (yield* tlsServer(certificate)).port
      })
    ]
  ] as const

  // The health check runner builds a start's failure from this error, and filters nothing that it copies.
  for (const [name, scheme, serverPort] of failures) {
    it.live(`holds no password, IP address or port after ${name}`, () =>
      Effect.gen(function*() {
        const port = yield* serverPort
        const exit = yield* Effect.exit(
          withService(at(port, scheme, "127.0.0.1", password), (service) => service.check)
        )
        expect(Exit.isFailure(exit)).toBe(true)
        const failure = yield* Effect.flip(exit)
        const shown = [
          everythingIn(failure),
          // `everythingIn` shows an IP address object as a number, which only its own inspection writes out.
          inspect(failure, { depth: Number.POSITIVE_INFINITY, showHidden: true }),
          Exit.isFailure(exit) ? Cause.pretty(exit.cause) : ""
        ].join("\n")
        for (const hidden of [password, "127.0.0.1", port.toString()]) {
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
  it.live("sends the password over TLS to a server proved to be the named host", () =>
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
    it.live(`SPEC-START-019: sends nothing to a server whose certificate ${name}`, () =>
      Effect.gen(function*() {
        const certificate = yield* selfSignedCertificate(host)
        if (trusted) yield* trust(certificate.cert)
        const server = yield* tlsServer(certificate)
        const result = yield* Effect.result(
          withService(at(server.port, "rediss", "localhost", password), (service) => service.check)
        )
        yield* server.closed
        expect(Result.isFailure(result)).toBe(true)
        expect(server.connections()).toBe(1)
        expect(server.received()).toBe("")
      }))
  }

  for (const [name, reply] of [["answers without TLS", "+OK\r\n"], ["closes the connection", ""]] as const) {
    it.live(`never falls back to a plain connection when the server ${name}`, () =>
      Effect.gen(function*() {
        const server = yield* recordingServer(reply)
        const result = yield* Effect.result(
          withService(at(server.port, "rediss", "127.0.0.1", password), (service) => service.check)
        )
        expect(Result.isFailure(result)).toBe(true)
        expect(server.connections()).toBe(1)
        // 0x16 opens a TLS handshake record.
        expect(server.received()[0]).toBe(0x16)
        expect(server.received().includes(password)).toBe(false)
      }))
  }
})
