/** The session store address, as the parts a client connects with. */
import { Effect, Result, Schema, SchemaGetter, SchemaIssue } from "effect"
import * as NetAddress from "effect/net/NetAddress"

import { Host, hostFromText } from "../loopback.js"

/** Where a Redis server is, and whether to reach it over TLS. A `port` of `undefined` was not written. */
export const RedisAddress = Schema.Struct({
  host: Host,
  port: Schema.UndefinedOr(Schema.Int.check(Schema.isBetween({ maximum: 65_535, minimum: 1 }))),
  tls: Schema.Boolean
})

export type RedisAddress = typeof RedisAddress.Type

const written = /^redis(s?):\/\/(?:\[([0-9a-f:.]+)\]|([a-z0-9._-]+))(?::([1-9][0-9]*))?$/i

/** The parts of a written address, or `undefined` when it is not one. */
const parse = (text: string): RedisAddress | undefined => {
  const match = written.exec(text)
  if (match === null) return undefined
  const [, secure, bracketed, plain = "", digits] = match
  const port = digits === undefined ? undefined : Number(digits)
  const badHost = bracketed !== undefined && Result.isFailure(NetAddress.ipv6FromString(bracketed))
  if (badHost || (port !== undefined && port > 65_535)) return undefined
  return { host: hostFromText(bracketed ?? plain), port, tls: secure !== "" }
}

/**
 * `redis://host[:port]` or `rediss://host[:port]`, in any letter case, with an IPv6 address in brackets. A host is an
 * IP address or a name of letters, digits, `.`, `_` and `-`. Decoding only: encoding fails.
 */
export const RedisAddressFromString: Schema.Codec<RedisAddress, string> = Schema.String.pipe(
  Schema.decodeTo(RedisAddress, {
    decode: SchemaGetter.transformEffect((text) => {
      const address = parse(text)
      return address === undefined
        ? Effect.fail(new SchemaIssue.InvalidValue({ message: "Not a session store address" }))
        : Effect.succeed(address)
    }),
    encode: SchemaGetter.forbidden(() => "A session store address is only decoded")
  })
)
