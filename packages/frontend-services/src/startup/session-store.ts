/** The session store settings: the rule of each, and how they are judged together. */
import { type ConfigProvider, Effect, Redacted, Result, Schema, SchemaGetter } from "effect"

import { isLoopbackHost } from "./host.js"
import { type Judged, optional, required } from "./invalid-configuration.js"
import { type RedisURL, RedisURLFromString } from "./session-store/redis-url.js"

export { type RedisURL, RedisURLFromString, RedisURLFromURL } from "./session-store/redis-url.js"

/** What valid configuration gives for the session store. A `password` of `undefined` was not set. */
export interface SessionStoreSettings {
  readonly address: RedisURL
  readonly password: Redacted.Redacted | undefined
}

/** A password is refused where the address would send it unprotected to another machine. */
const password = ({ host, tls }: RedisURL) =>
  Schema.String.check(Schema.makeFilter(() => tls || isLoopbackHost(host))).pipe(
    Schema.decodeTo(Schema.Redacted(Schema.String), {
      decode: SchemaGetter.transform((value) => Redacted.make(value)),
      encode: SchemaGetter.transform((value) => Redacted.value(value))
    })
  )

/** Names the address alone when it is missing or invalid, and otherwise the password when it is invalid. */
export const judgeSessionStore = Effect.fnUntraced(
  function*(provider: ConfigProvider.ConfigProvider): Effect.fn.Return<Judged<SessionStoreSettings>> {
    const address = yield* required(provider, "REDIS_URL", RedisURLFromString)
    if (Result.isFailure(address)) return Result.fail(address.failure)
    // The password's rule reads the address, so it is read only once the address is valid.
    const secret = yield* optional(provider, "REDIS_PASSWORD", password(address.success), undefined)
    return Result.map(secret, (password) => ({ address: address.success, password }))
  }
)
