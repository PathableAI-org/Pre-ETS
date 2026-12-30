/** The session store settings: the rule of each, and how they are judged together. */
import { type ConfigProvider, Effect, type Redacted, Schema } from "effect"

import { isLoopbackHost } from "./host.js"
import { collect, type Judged, optional, required } from "./invalid-configuration.js"
import { type RedisURL, RedisURLFromString } from "./session-store/redis-url.js"

export { type RedisURL, RedisURLFromString, RedisURLFromURL } from "./session-store/redis-url.js"

/** What valid configuration gives for the session store. A `password` of `undefined` was not set. */
export interface SessionStoreSettings {
  readonly address: RedisURL
  readonly password: Redacted.Redacted | undefined
}

/** SPEC-CONFIG-027: in a deployed environment, an address without TLS is refused unless its host is a loopback host. */
const deployedAddress = RedisURLFromString.check(Schema.makeFilter(({ host, tls }) => tls || isLoopbackHost(host)))

/** A password has no rule of its own: it may go to every valid address. */
export const judgeSessionStore = Effect.fnUntraced(
  function*(
    provider: ConfigProvider.ConfigProvider,
    localDevelopment: boolean
  ): Effect.fn.Return<Judged<SessionStoreSettings>> {
    return collect({
      address: yield* required(provider, "REDIS_URL", localDevelopment ? RedisURLFromString : deployedAddress),
      password: yield* optional(provider, "REDIS_PASSWORD", Schema.RedactedFromValue(Schema.String), undefined)
    })
  }
)
