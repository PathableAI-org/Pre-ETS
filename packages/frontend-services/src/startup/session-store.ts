/** The session store settings: how each is read from a `ConfigProvider` and what a failed one is named. */
import { Config, type ConfigProvider, Effect, Option, Redacted, Result, Schema, SchemaGetter } from "effect"

import type { Problem } from "./invalid-configuration.js"

import { isLoopbackHost } from "./host.js"
import { type RedisURL, RedisURLFromString } from "./session-store/redis-url.js"

export { type RedisURL, RedisURLFromString, RedisURLFromURL } from "./session-store/redis-url.js"

/** What valid configuration gives for the session store. A `password` of `undefined` was not set. */
export interface SessionStoreSettings {
  readonly address: RedisURL
  readonly password: Redacted.Redacted | undefined
}

/** A password is refused where the address would send it unprotected to another machine. */
const password = ({ host, tls }: RedisURL) =>
  Schema.NonEmptyString.check(Schema.makeFilter(() => tls || isLoopbackHost(host))).pipe(
    Schema.decodeTo(Schema.Redacted(Schema.String), {
      decode: SchemaGetter.transform((value) => Redacted.make(value)),
      encode: SchemaGetter.transform((value) => Redacted.value(value))
    })
  )

/**
 * Reads one setting at a time, since `Config.all` stops at the first failure. A problem names the setting and drops the
 * error, which holds what was written.
 */
export const judgeSessionStore = Effect.fnUntraced(
  function*(
    provider: ConfigProvider.ConfigProvider
  ): Effect.fn.Return<Result.Result<SessionStoreSettings, [Problem]>> {
    const address = yield* Effect.result(
      Config.option(Config.schema(RedisURLFromString, "REDIS_URL")).parse(provider)
    )
    if (Result.isFailure(address)) return Result.fail([{ problem: "Invalid", setting: "REDIS_URL" }])
    if (Option.isNone(address.success)) return Result.fail([{ problem: "Missing", setting: "REDIS_URL" }])
    const { value } = address.success
    // The password's rule reads the address, so it is read only once the address is valid.
    const secret = yield* Effect.result(
      Config.option(Config.schema(password(value), "REDIS_PASSWORD")).parse(provider)
    )
    if (Result.isFailure(secret)) return Result.fail([{ problem: "Invalid", setting: "REDIS_PASSWORD" }])
    return Result.succeed({ address: value, password: Option.getOrUndefined(secret.success) })
  }
)
