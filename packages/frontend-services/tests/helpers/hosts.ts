/** Generators of hosts and session store addresses as structures, and writers of their spellings. */
import { fc } from "@fast-check/vitest"
import { Result } from "effect"
import * as NetAddress from "effect/net/NetAddress"

import type { Host } from "../../src/loopback.ts"
import type { RedisAddress } from "../../src/redis.ts"

/** @internal */
export const ipv4Host = (octets: readonly [number, number, number, number]): Host => ({
  _tag: "IpAddress",
  address: Result.getOrThrow(NetAddress.ipv4FromOctets(octets))
})

/** @internal */
export const ipv6Host = (segments: NetAddress.Ipv6Segments): Host => ({
  _tag: "IpAddress",
  address: Result.getOrThrow(NetAddress.ipv6FromSegments(segments))
})

/** @internal */
export const nameHost = (name: string): Host => ({ _tag: "Name", name })

const octet = fc.integer({ max: 255, min: 0 })
const octets = fc.tuple(
  // 127 is where the loopback range starts and ends, so it and its neighbours are generated often.
  fc.oneof(fc.constantFrom(126, 127, 128), octet),
  octet,
  octet,
  octet
)

// Zero is weighted, so that there are runs of zeros to compress.
const segment = fc.oneof(fc.constant(0), fc.constant(1), fc.integer({ max: 0xffff, min: 0 }))
const segments: fc.Arbitrary<NetAddress.Ipv6Segments> = fc.oneof(
  fc.constantFrom<NetAddress.Ipv6Segments>(
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1],
    [0, 0, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 0, 1],
    [0, 0, 0, 0, 0, 0xffff, 0x7f00, 1]
  ),
  fc.tuple(segment, segment, segment, segment, segment, segment, segment, segment)
)

// No label starts with `x`, so none is read as a punycode or hexadecimal label.
const word = fc.stringMatching(/^[a-wyz][a-z0-9]{0,8}$/)

/** Names on both sides of the loopback rule, each one that an `http` URL takes too. */
const boundaryName = fc.oneof(
  fc.constant("localhost"),
  word,
  word.map((prefix) => `${prefix}localhost`),
  word.map((suffix) => `localhost.${suffix}`),
  word.map((suffix) => `127.${suffix}`)
)

/**
 * Hosts near the loopback boundary, every one of which can be written in an `http` URL.
 *
 * @internal
 */
export const boundaryHost: fc.Arbitrary<Host> = fc.oneof(
  boundaryName.map(nameHost),
  octets.map(ipv4Host),
  segments.map(ipv6Host)
)

/** The loopback rule of docs/spec/startup/system_configuration.md, stated over a generated host. @internal */
export const isLoopbackByRule = (host: Host): boolean => {
  if (host._tag === "Name") return host.name === "localhost"
  if (NetAddress.isIpv4Address(host.address)) return NetAddress.ipv4ToOctets(host.address)[0] === 127
  return NetAddress.ipv6ToSegments(host.address).join(",") === "0,0,0,0,0,0,0,1"
}

/** Any name a session store address takes that is not an IPv4 address. */
const anyName = fc.oneof(
  boundaryName,
  fc.stringMatching(/^[a-z_-][a-z0-9._-]{0,20}$/),
  fc.constantFrom("999.1.1.1", "256.0.0.1", "127.1", "010.0.0.1", "0", "-", ".", "1.2.3.4.5")
)

const port = fc.option(fc.oneof(fc.constantFrom(1, 6379, 65_535), fc.integer({ max: 65_535, min: 1 })), {
  nil: undefined
})

/** @internal */
export const redisAddress: fc.Arbitrary<RedisAddress> = fc.record(
  { host: fc.oneof(anyName.map(nameHost), octets.map(ipv4Host), segments.map(ipv6Host)), port, tls: fc.boolean() },
  { noNullPrototype: true }
)

const mixedCase = (text: string) => fc.mixedCase(fc.constant(text))

/** Every way to write eight segments: each one padded or not, with or without one run of zeros left out. */
const writtenIpv6 = (address: NetAddress.Ipv6Address): fc.Arbitrary<string> => {
  const values = NetAddress.ipv6ToSegments(address)
  const zeroRuns = values.flatMap((_, start) =>
    values.flatMap((__, last) =>
      last >= start && values.slice(start, last + 1).every((value) => value === 0) ? [[start, last + 1] as const] : []
    )
  )
  return fc.record({
    padded: fc.boolean(),
    run: fc.option(zeroRuns.length === 0 ? fc.constant(undefined) : fc.constantFrom(...zeroRuns), { nil: undefined })
  }).chain(({ padded, run }) => {
    const parts = values.map((value) => value.toString(16).padStart(padded ? 4 : 1, "0"))
    const text = run === undefined
      ? parts.join(":")
      : `${parts.slice(0, run[0]).join(":")}::${parts.slice(run[1]).join(":")}`
    return mixedCase(text)
  })
}

/**
 * A spelling of a host as an address writes it, IPv6 in brackets.
 *
 * @internal
 */
export const writtenHost = (host: Host): fc.Arbitrary<string> => {
  if (host._tag === "Name") return mixedCase(host.name)
  return NetAddress.isIpv4Address(host.address)
    ? fc.constant(NetAddress.ipv4ToOctets(host.address).join("."))
    : writtenIpv6(host.address).map((text) => `[${text}]`)
}

/** @internal */
export const writtenPort = (value: number | undefined): string => value === undefined ? "" : `:${value.toString()}`

/** A spelling of a session store address. @internal */
export const writtenAddress = (address: RedisAddress): fc.Arbitrary<string> =>
  fc.tuple(mixedCase(address.tls ? "rediss" : "redis"), writtenHost(address.host)).map(
    ([scheme, host]) => `${scheme}://${host}${writtenPort(address.port)}`
  )
