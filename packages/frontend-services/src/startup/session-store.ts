/** The session store settings: the rule of each, and how they are judged together. */
import { type ConfigProvider, Effect, type Redacted, Result, Schema } from "effect"

import { isLoopbackHost } from "./host.js"
import { type Judged, optional, required } from "./invalid-configuration.js"
import { type RedisURL, RedisURLFromString } from "./session-store/redis-url.js"

export { type RedisURL, RedisURLFromString, RedisURLFromURL } from "./session-store/redis-url.js"

/** What valid configuration gives for the session store. A `password` of `undefined` was not set. */
export interface SessionStoreSettings {
  readonly address: RedisURL
  readonly password: Redacted.Redacted | undefined
}

/** SPEC-CONFIG-027: in a deployed environment, an address without TLS is refused unless its host is a loopback host. */
const deployedAddress = RedisURLFromString.check(Schema.makeFilter(({ host, tls }) => tls || isLoopbackHost(host)))

/** Names the address alone when it is missing or invalid. A password may go to every valid address. */
export const judgeSessionStore = Effect.fnUntraced(
  function*(
    provider: ConfigProvider.ConfigProvider,
    localDevelopment: boolean
  ): Effect.fn.Return<Judged<SessionStoreSettings>> {
    const address = yield* required(provider, "REDIS_URL", localDevelopment ? RedisURLFromString : deployedAddress)
    if (Result.isFailure(address)) return Result.fail(address.failure)
    const secret = yield* optional(provider, "REDIS_PASSWORD", Schema.RedactedFromValue(Schema.String), undefined)
    return Result.map(secret, (password) => ({ address: address.success, password }))
  }
)
