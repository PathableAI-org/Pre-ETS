/** Redis as a service of its own, with its health check. The session store is one user of Redis, not this service. */
import { NodeRedis } from "@effect/platform-node"
import { Context, Duration, Effect, Layer, Queue, RcRef, Redacted, References, Scope } from "effect"
import * as NetAddress from "effect/net/NetAddress"
import * as Redis from "effect/persistence/Redis"
import {
  ClientClosedError,
  ClientOfflineError,
  ConnectionTimeoutError,
  DisconnectsClientError,
  ErrorReply,
  SocketClosedUnexpectedlyError,
  SocketTimeoutError
} from "redis"

import { type FailureReason, HealthCheckAttemptFailed, type HealthChecked } from "./health-check.js"

export const redisServiceName = "redis"

/** A server's host: an IP address, or a name. */
export type RedisHost =
  | { readonly _tag: "IpAddress"; readonly address: NetAddress.IpAddress }
  | { readonly _tag: "Name"; readonly name: string }

export interface RedisSettings {
  /** Where the server is, and whether to reach it over TLS. A `port` of `undefined` leaves the client's default. */
  readonly address: {
    readonly host: RedisHost
    readonly port: number | undefined
    readonly tls: boolean
  }
  readonly password: Redacted.Redacted | undefined
}

/** The node-redis options of a client that connects once and never reconnects. */
const clientOptions = ({ address: { host, port, tls }, password }: RedisSettings) => {
  // TLS forbids an IP address as the server name. The certificate is checked against the address's host either way.
  const secured = tls
    ? { rejectUnauthorized: true, servername: host._tag === "Name" ? host.name : undefined, tls: true as const }
    : undefined
  const socket = {
    ...secured,
    host: host._tag === "Name" ? host.name : NetAddress.formatIp(host.address),
    reconnectStrategy: false as const
  }
  return {
    disableOfflineQueue: true,
    // The handshake then sends only HELLO, with any password, and the client library's name and version.
    maintNotifications: "disabled" as const,
    // node-redis' `password` type rejects `undefined`, and an empty password counts as none.
    password: password === undefined ? "" : Redacted.value(password),
    // node-redis' `port` type rejects `undefined`; without the key it uses its own default.
    socket: port === undefined ? socket : { ...socket, port }
  }
}

/** The `Redis` service of one built layer, over a `NodeRedis.layer` that is built at the first use. */
const makeRedis = Effect.fnUntraced(function*(settings: RedisSettings) {
  const layerScope = yield* Effect.scope
  // Callers share one build, which is interrupted when the last of them stops waiting. A failed build is not kept.
  const connection = yield* RcRef.make({
    acquire: Effect.gen(function*() {
      // A child of the layer's scope, so that releasing the layer also closes a replaced build that is still held.
      const scope = yield* Scope.fork(layerScope)
      yield* Effect.addFinalizer((exit) => Scope.close(scope, exit))
      return yield* Layer.buildWithScope(NodeRedis.layer(clientOptions(settings)), scope)
    }).pipe(
      // `NodeRedis` logs client errors, whose messages can hold the address.
      Effect.provideService(References.MinimumLogLevel, "None")
    ),
    idleTimeToLive: Duration.infinity
  })
  const built = Effect.scoped(RcRef.get(connection))

  /** A build whose connection has been lost is replaced at once. It closes when nothing holds a reference to it. */
  const current = built.pipe(
    Effect.flatMap((services) =>
      Context.get(services, NodeRedis.NodeRedis).client.isReady
        ? Effect.succeed(services)
        : Effect.andThen(RcRef.invalidate(connection), built)
    ),
    Effect.map((services) => Context.get(services, Redis.Redis))
  )

  const redis: Redis.Redis["Service"] = {
    eval: (script) => (...params) => Effect.flatMap(current, (service) => service.eval(script)(...params)),
    // The caller's scope holds a reference to the build, since closing a build closes its reserved connections.
    reserve: current.pipe(
      Effect.andThen(RcRef.get(connection)),
      Effect.flatMap((services) => Context.get(services, Redis.Redis).reserve)
    ),
    send: <A = unknown>(command: string, ...args: readonly string[]) =>
      Effect.flatMap(current, (service) => service.send<A>(command, ...args)),
    // `subscribe` cannot fail, so a failed build is reported by the queue.
    subscribe: (channel) =>
      current.pipe(
        Effect.flatMap((service) => service.subscribe(channel)),
        Effect.catch((error) =>
          Effect.tap(Queue.unbounded<Redis.RedisMessage, Redis.RedisError>(), (queue) => Queue.fail(queue, error))
        )
      )
  }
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
   * `PING` and leaves retries and the time limit to the runner. An address with `tls` uses TLS with the server verified.
   * Subscriptions and reserved connections never reconnect either: a lost connection fails the subscriber's queue,
   * unlike the reconnecting Node subscribers that Effect's `Redis` interface describes.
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
