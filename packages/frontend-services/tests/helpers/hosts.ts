/** Generators of hosts and session store addresses as structures, and writers of their spellings. */
import { fc } from "@fast-check/vitest"
import { Result } from "effect"
import * as NetAddress from "effect/net/NetAddress"

import type { Host, RedisURL } from "../../src/startup.ts"

const ipv4Host = (octets: readonly [number, number, number, number]): Host => ({
  _tag: "IpAddress",
  address: Result.getOrThrow(NetAddress.ipv4FromOctets(octets))
})

const ipv6Host = (segments: NetAddress.Ipv6Segments): Host => ({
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
    [0, 0, 0, 0, 0, 0xffff, 0x7f00, 1],
    [0, 0, 0, 0, 0, 0, 0x7f00, 1]
  ),
  fc.tuple(segment, segment, segment, segment, segment, segment, segment, segment)
)

// No label starts with `x`, so none is read as a punycode or hexadecimal label.
const word = fc.stringMatching(/^[a-wyz][a-z0-9]{0,8}$/)

/** Names on both sides of the loopback rule, each one that an `http` URL takes too. */
const boundaryName = fc.oneof(
  fc.constantFrom("localhost", "localhost."),
  word,
  word.map((prefix) => `${prefix}localhost`),
  word.map((prefix) => `${prefix}.localhost`),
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

/**
 * Names a session store address takes that are not IP addresses: the boundary names; up to 21 of `a-z0-9._-` with at
 * least one letter, `_` or `-`, starting with any of them; one to three or five to six dot-separated groups of one to
 * four digits; and a few fixed number-like and punctuation names.
 */
const anyName = fc.oneof(
  boundaryName,
  // A letter, `_` or `-` keeps the name from being read as an IPv4 address.
  fc.stringMatching(/^[a-z0-9._-]{0,10}[a-z_-][a-z0-9._-]{0,10}$/),
  // So does any number of dot-separated groups other than four.
  fc.oneof(
    fc.array(fc.stringMatching(/^[0-9]{1,4}$/), { maxLength: 3, minLength: 1 }),
    fc.array(fc.stringMatching(/^[0-9]{1,4}$/), { maxLength: 6, minLength: 5 })
  ).map((groups) => groups.join(".")),
  fc.constantFrom("999.1.1.1", "256.0.0.1", "010.0.0.1", ".", "..", "1.2.3.4.")
)

const port = fc.option(fc.oneof(fc.constantFrom(1, 6379, 65_535), fc.integer({ max: 65_535, min: 1 })), {
  nil: undefined
})

/** @internal */
export const redisAddress: fc.Arbitrary<RedisURL> = fc.record(
  { host: fc.oneof(anyName.map(nameHost), octets.map(ipv4Host), segments.map(ipv6Host)), port, tls: fc.boolean() },
  { noNullPrototype: true }
)

const mixedCase = (text: string) => fc.mixedCase(fc.constant(text))

/**
 * An IPv6 address in hexadecimal, each segment padded to four digits or not on its own, with the last 32 bits as two
 * segments or as dotted IPv4 (`a.b.c.d`), with or without one run of zero segments written `::`, and with the letters
 * in either case.
 */
const writtenIpv6 = (address: NetAddress.Ipv6Address): fc.Arbitrary<string> => {
  const values = NetAddress.ipv6ToSegments(address)
  const tail = values.slice(6).flatMap((value) => [value >> 8, value & 0xff]).join(".")
  return fc.record({
    dotted: fc.boolean(),
    padded: fc.array(fc.boolean(), { maxLength: 8, minLength: 8 })
  }).chain(({ dotted, padded }) => {
    const hex = values.map((value, index) => value.toString(16).padStart(padded[index] === true ? 4 : 1, "0"))
    const parts = dotted ? [...hex.slice(0, 6), tail] : hex
    // Only hexadecimal segments can be left out, never the dotted tail.
    const hexValues = dotted ? values.slice(0, 6) : values
    const zeroRuns = hexValues.flatMap((_, start) =>
      hexValues.flatMap((__, last) =>
        last >= start && hexValues.slice(start, last + 1).every((value) => value === 0)
          ? [[start, last + 1] as const]
          : []
      )
    )
    const run = zeroRuns.length === 0 ? fc.constant(undefined) : fc.option(fc.constantFrom(...zeroRuns), {
      nil: undefined
    })
    return run.chain((left) =>
      mixedCase(
        left === undefined
          ? parts.join(":")
          : `${parts.slice(0, left[0]).join(":")}::${parts.slice(left[1]).join(":")}`
      )
    )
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

const writtenPort = (value: number | undefined): string => value === undefined ? "" : `:${value.toString()}`

/**
 * A spelling of a session store address with no part that reads as absent and no leading zero in its port, so a test
 * can add one part to it.
 *
 * @internal
 */
export const plainlyWrittenAddress = (address: RedisURL): fc.Arbitrary<string> =>
  fc.tuple(mixedCase(address.tls ? "rediss" : "redis"), writtenHost(address.host)).map(
    ([scheme, host]) => `${scheme}://${host}${writtenPort(address.port)}`
  )

// An unwritten port can still have its colon, and a written one leading zeros.
const anyWrittenPort = (value: number | undefined): fc.Arbitrary<string> =>
  value === undefined
    ? fc.constantFrom("", ":")
    : fc.nat({ max: 3 }).map((zeros) => `:${"0".repeat(zeros)}${value.toString()}`)

/**
 * Any spelling of a session store address: a plain one, or one that also has an empty user name or password, an empty
 * port, leading zeros in the port, or an empty query or fragment.
 *
 * @internal
 */
export const writtenAddress = (address: RedisURL): fc.Arbitrary<string> =>
  fc.tuple(
    plainlyWrittenAddress({ ...address, port: undefined }),
    fc.constantFrom("", "@", ":@"),
    anyWrittenPort(address.port),
    fc.constantFrom("", "?", "#", "?#")
  ).map(([bare, userinfo, writtenWithColon, end]) =>
    `${bare.replace("://", `://${userinfo}`)}${writtenWithColon}${end}`
  )
