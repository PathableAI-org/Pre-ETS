/** The session store address, as the parts a client connects with. */
import { Effect, Schema, SchemaGetter, SchemaIssue } from "effect"

import { Host, hostFromText } from "../loopback.js"

/** Where a Redis server is, and whether to reach it over TLS. A `port` of `undefined` was not written. */
const RedisURL = Schema.Struct({
  host: Host,
  port: Schema.UndefinedOr(Schema.Int.check(Schema.isBetween({ maximum: 65_535, minimum: 1 }))),
  tls: Schema.Boolean
})

export type RedisURL = typeof RedisURL.Type

/** The parts of a `redis:` or `rediss:` URL, or `undefined` when it has more than a host and a port, or no host. */
const parts = (url: URL): RedisURL | undefined => {
  const extra = [url.username, url.password, url.pathname, url.search, url.hash].some((part) => part !== "")
  if ((url.protocol !== "redis:" && url.protocol !== "rediss:") || extra || url.hostname === "") return undefined
  return {
    // A URL writes an IPv6 host in brackets.
    host: hostFromText(url.hostname.replace(/^\[(.*)\]$/, "$1")),
    port: url.port === "" ? undefined : Number(url.port),
    tls: url.protocol === "rediss:"
  }
}

/**
 * A `redis:` or `rediss:` URL with a host, an optional port from 1 to 65535, and no user name, password, path, query
 * or fragment. An empty `?` or `#` counts as none. The host is any that the URL accepts, a name in lower case.
 * Decoding only: encoding fails.
 */
export const RedisURLFromURL: Schema.Codec<RedisURL, URL> = Schema.URL.pipe(
  Schema.decodeTo(RedisURL, {
    decode: SchemaGetter.transformEffect((url) => {
      const address = parts(url)
      return address === undefined
        ? Effect.fail(new SchemaIssue.InvalidValue({ message: "Not a session store address" }))
        : Effect.succeed(address)
    }),
    encode: SchemaGetter.forbidden(() => "A session store address is only decoded")
  })
)

/** {@link RedisURLFromURL} of the URL a string parses to. */
export const RedisURLFromString: Schema.Codec<RedisURL, string> = Schema.URLFromString.pipe(
  Schema.decodeTo(RedisURLFromURL)
)
