/** Redis as a service of its own, with its health check. The session store is one user of Redis, not this service. */
import { Context, Deferred, Effect, Layer, Redacted } from "effect"
import * as Redis from "effect/persistence/Redis"
import { isIP } from "node:net"
import {
  ClientClosedError,
  ClientOfflineError,
  ConnectionTimeoutError,
  createClient,
  DisconnectsClientError,
  ErrorReply,
  SocketClosedUnexpectedlyError,
  SocketTimeoutError
} from "redis"

import { type FailureReason, HealthCheckAttemptFailed, type HealthChecked } from "./health-check.js"

export const redisServiceName = "redis"

export interface RedisSettings {
  readonly password: Redacted.Redacted | undefined
  readonly url: URL
}

/** One node-redis client, which opens one connection once and never reconnects. */
const openClient = ({ password, url }: RedisSettings) => {
  const abort = new AbortController()
  const host = url.hostname.replace(/^\[(.*)\]$/, "$1")
  // TLS forbids an IP address as the server name. The certificate is checked against the URL's host either way.
  const tls = url.protocol === "rediss:"
    ? { rejectUnauthorized: true, servername: isIP(host) === 0 ? host : undefined, tls: true as const }
    : undefined
  const socket = { ...tls, reconnectStrategy: false as const, signal: abort.signal }
  const client = createClient({
    disableOfflineQueue: true,
    // The handshake then sends only HELLO, with any password, and the client library's name and version.
    maintNotifications: "disabled",
    // node-redis' `password` type rejects `undefined`, and an empty password counts as none.
    password: password === undefined ? "" : Redacted.value(password),
    socket,
    url: url.href
  })
  // node-redis throws an `error` event that has no listener. The failure reaches the caller through its command.
  client.on("error", () => undefined)
  const ready = client.connect()
  // Every caller waiting for the connection may have been interrupted by the time it fails.
  ready.catch(() => undefined)
  const destroy = () => {
    client.destroy()
    // `destroy` cannot reach a socket that is still connecting; the signal closes that one.
    abort.abort()
  }
  return { client, destroy, ready }
}

type Connection = ReturnType<typeof openClient>

const redisError = (cause: unknown) => new Redis.RedisError({ cause })

const whenReady = ({ client, ready }: Connection) =>
  Effect.tryPromise({ try: () => ready, catch: redisError }).pipe(Effect.as(client))

const sendWith = <A>(client: Connection["client"], command: string, args: readonly string[]) =>
  Effect.tryPromise({ try: () => client.sendCommand<A>([command, ...args]), catch: redisError })

/** The connections of one built layer. Building them opens none, and releasing the scope closes them all. */
const makeRedis = Effect.fnUntraced(function*(settings: RedisSettings) {
  const connections = new Set<Connection>()
  const open = () => {
    const connection = openClient(settings)
    connections.add(connection)
    return connection
  }
  const close = (connection: Connection): void => {
    connections.delete(connection)
    connection.destroy()
  }

  /** A connection of its caller's own, closed if the caller stops waiting for it or it fails. */
  const dedicated = Effect.suspend(() => {
    const connection = open()
    return whenReady(connection).pipe(
      Effect.as(connection),
      Effect.onError(() =>
        Effect.sync(() => {
          close(connection)
        })
      )
    )
  })

  let shared: (Connection & { waiters: number }) | undefined
  // Callers share one attempt to connect. The last one to stop waiting closes a connection that is not yet ready.
  const connected = Effect.uninterruptibleMask((restore) =>
    Effect.suspend(() => {
      if (shared?.client.isOpen !== true) {
        if (shared !== undefined) close(shared)
        // The same object as in `connections`, so that `close` removes it from there.
        shared = Object.assign(open(), { waiters: 0 })
      }
      const connection = shared
      if (connection.client.isReady) return Effect.succeed(connection.client)
      connection.waiters += 1
      return restore(whenReady(connection)).pipe(Effect.ensuring(Effect.sync(() => {
        connection.waiters -= 1
        if (connection.waiters === 0 && !connection.client.isReady) close(connection)
      })))
    })
  )

  const send = <A = unknown>(command: string, ...args: readonly string[]) =>
    Effect.flatMap(connected, (client) => sendWith<A>(client, command, args))

  const redis = yield* Redis.make({
    send,
    // The pool acquires connections uninterruptibly, so `connect` opts back in to interruption.
    connect: Effect.interruptible(Effect.map(dedicated, (connection) => ({
      close: Effect.sync(() => {
        close(connection)
      }),
      send: <A = unknown>(command: string, ...args: readonly string[]) => sendWith<A>(connection.client, command, args)
    }))),
    subscribe: Effect.fnUntraced(function*(channel, onMessage) {
      const lost = yield* Deferred.make<never, Redis.RedisError>()
      const { client } = yield* Effect.acquireRelease(
        dedicated,
        (connection) =>
          Effect.sync(() => {
            close(connection)
          }),
        { interruptible: true }
      )
      client.on("error", (cause) => {
        Deferred.doneUnsafe(lost, Effect.fail(redisError(cause)))
      })
      return yield* Effect.tryPromise({
        try: () =>
          client.subscribe(channel, (message) => {
            onMessage({ channel, message })
          }),
        catch: redisError
      }).pipe(Effect.as(Deferred.await(lost)))
    })
  })

  // Added after `Redis.make`, so it runs before the pool shuts down and fails any connection the pool is still opening.
  yield* Effect.addFinalizer(() => Effect.sync(() => {
    connections.forEach(close)
  }))

  return redis
})

/** The errors that say the connection gave no reply: it was never made, or it closed or timed out. */
const noReplyErrors = [
  ClientClosedError,
  ClientOfflineError,
  ConnectionTimeoutError,
  DisconnectsClientError,
  SocketClosedUnexpectedlyError,
  SocketTimeoutError
]

/**
 * The system error codes of a connection that gave no reply, one closed or reset during the TLS handshake included.
 * Certificate, name and protocol failures of the handshake have other codes.
 */
const noReplyCodes = new Set<unknown>([
  "EADDRNOTAVAIL",
  "EAI_AGAIN",
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTDOWN",
  "EHOSTUNREACH",
  "ENETDOWN",
  "ENETUNREACH",
  "ENOTFOUND",
  "EPIPE",
  "ETIMEDOUT"
])

/** The codes of the error replies that refuse the credentials. A reply's first word is its code. */
const refusalCodes = new Set(["NOAUTH", "WRONGPASS"])

/** Anything else, such as a reply that is not RESP or an untrusted certificate, is an answer that cannot be read. */
const failureReason = (cause: unknown): FailureReason => {
  if (cause instanceof ErrorReply) {
    const [code = ""] = cause.message.split(" ", 1)
    return refusalCodes.has(code) ? "RefusedCredentials" : "RequestNotAccepted"
  }
  const noReply = noReplyErrors.some((type) => cause instanceof type) ||
    (cause instanceof Error && "code" in cause && noReplyCodes.has(cause.code))
  return noReply ? "NoAnswerInTime" : "UnreadableAnswer"
}

export class RedisService extends Context.Service<
  RedisService,
  HealthChecked<typeof redisServiceName> & { readonly redis: Redis.Redis["Service"] }
>()("RedisService") {
  /**
   * Building the layer contacts nothing. The first command or check connects, and a failed or lost connection is not
   * kept: the next one connects again. There is no offline queue and no background reconnect. The check sends one
   * `PING` and leaves retries and the time limit to the runner. A `rediss:` URL uses TLS with the server verified.
   * `NodeRedis.layer` does not fit: it connects while it is built. Subscriptions and reserved connections never
   * reconnect either: a lost connection fails the subscriber's queue, unlike the reconnecting Node subscribers that
   * Effect's `Redis` interface describes.
   */
  static readonly layer = (settings: RedisSettings): Layer.Layer<RedisService> =>
    Layer.effect(
      RedisService,
      Effect.map(makeRedis(settings), (redis) =>
        RedisService.of({
          check: redis.send("PING").pipe(
            Effect.asVoid,
            Effect.mapError((error) => new HealthCheckAttemptFailed({ reason: failureReason(error.cause) }))
          ),
          redis,
          retries: "runner",
          serviceName: redisServiceName
        }))
    )
}
