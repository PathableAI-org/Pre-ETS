/**
 * Arbitrary hosts and URLs as an operator writes them, each beside what it means, by "How settings are written" in
 * docs/spec/startup/system_configuration.md. The meaning is built with the text and never read back from it, so no
 * parser of the product's decides what a test expects. The claim IDs name the spec claims whose rules an arbitrary
 * restates: when such a rule changes, so does the arbitrary, and the other way round.
 *
 * `hosts.ts` generates the same rules with fast-check for the older tests, so a change to a host rule goes in both.
 */
import { Arbitrary, Result, Schema } from "effect"
import * as NetAddress from "effect/net/NetAddress"

import type { Host } from "../../src/startup.ts"

import { literals, oneOf } from "./arbitrary.ts"

/** A host as an operator writes it, beside what it means. */
export interface WrittenHost {
  /** The host as an `http` URL gives it back. A `redis` URL keeps the case of a name. */
  readonly canonical: string
  readonly host: Host
  readonly text: string
}

const int = (minimum: number, maximum: number) =>
  Arbitrary.schema(Schema.Int.check(Schema.isBetween({ maximum, minimum })))

// Every label starts with a letter and has no hyphen, so none is read as a number or as punycode.
const wordArb = Arbitrary.schema(Schema.String.check(Schema.isPattern(/^[a-wyz][a-z0-9]{0,8}$/)))

const nameArb = (name: Arbitrary.Arbitrary<string>) =>
  Arbitrary.all([name, Arbitrary.schema(Schema.Boolean)]).pipe(
    Arbitrary.map(([canonical, upper]): WrittenHost => ({
      canonical,
      host: { _tag: "Name", name: canonical },
      text: upper ? canonical.toUpperCase() : canonical
    }))
  )

const ipv4Host = (...octets: readonly [number, number, number, number]): WrittenHost => {
  const text = octets.join(".")
  return {
    canonical: text,
    host: { _tag: "IpAddress", address: Result.getOrThrow(NetAddress.ipv4FromOctets(octets)) },
    text
  }
}

const ipv4Arb = (first: Arbitrary.Arbitrary<number>) =>
  Arbitrary.all([first, int(0, 255), int(0, 255), int(0, 255)]).pipe(Arbitrary.map((octets) => ipv4Host(...octets)))

/** One IPv6 address in each of the spellings given, the first of them the one a URL parser writes back. */
const ipv6Arb = (segments: NetAddress.Ipv6Segments, canonical: string, ...others: readonly string[]) =>
  literals(canonical, ...others).pipe(
    Arbitrary.map((text): WrittenHost => ({
      canonical,
      host: { _tag: "IpAddress", address: Result.getOrThrow(NetAddress.ipv6FromSegments(segments)) },
      text
    }))
  )

/** SPEC-CONFIG-027, SPEC-CONFIG-028: a loopback host, which is `localhost`, `127.0.0.0/8` or `::1`. */
const loopbackHostArb = oneOf({
  name: nameArb(Arbitrary.Constant("localhost")),
  ipv4: ipv4Arb(Arbitrary.Constant(127)),
  ipv6: ipv6Arb([0, 0, 0, 0, 0, 0, 0, 1], "[::1]", "[0:0:0:0:0:0:0:1]", "[0000::0001]")
})

/**
 * SPEC-CONFIG-027, SPEC-CONFIG-028: any other host, those that a careless check takes for a loopback host among them.
 */
const remoteHostArb = oneOf({
  name: nameArb(wordArb.pipe(Arbitrary.map((word) => `${word}.example.test`))),
  nearLoopbackName: nameArb(oneOf({
    prefixed: wordArb.pipe(Arbitrary.map((word) => `${word}localhost`)),
    subdomain: wordArb.pipe(Arbitrary.map((word) => `${word}.localhost`)),
    domain: wordArb.pipe(Arbitrary.map((word) => `localhost.${word}`)),
    number: wordArb.pipe(Arbitrary.map((word) => `127.${word}`)),
    finalDot: Arbitrary.Constant("localhost.")
  })),
  ipv4: ipv4Arb(oneOf({ below: int(0, 126), above: int(128, 255) })),
  ipv6: ipv6Arb([0x2001, 0xdb8, 0, 0, 0, 0, 0, 0x10], "[2001:db8::10]", "[2001:DB8:0:0:0:0:0:10]"),
  // The addresses of every interface and of private networks, which lists of local hosts often hold.
  localLooking: oneOf({
    everyIpv4: Arbitrary.Constant(ipv4Host(0, 0, 0, 0)),
    everyIpv6: ipv6Arb([0, 0, 0, 0, 0, 0, 0, 0], "[::]"),
    private10: Arbitrary.Constant(ipv4Host(10, 0, 0, 5)),
    private172: Arbitrary.Constant(ipv4Host(172, 16, 0, 1)),
    private192: Arbitrary.Constant(ipv4Host(192, 168, 0, 1))
  }),
  nearLoopbackIpv6: oneOf({
    next: ipv6Arb([0, 0, 0, 0, 0, 0, 0, 2], "[::2]"),
    mapped: ipv6Arb([0, 0, 0, 0, 0, 0xffff, 0x7f00, 1], "[::ffff:7f00:1]", "[::ffff:127.0.0.1]"),
    compatible: ipv6Arb([0, 0, 0, 0, 0, 0, 0x7f00, 1], "[::7f00:1]", "[::127.0.0.1]")
  })
})

/** SPEC-CONFIG-004: a port is from 1 to 65535, when it is written. */
const portArb = oneOf<string, number | undefined>({
  none: Arbitrary.Constant(undefined),
  usual: Arbitrary.schema(Schema.Literals([6379, 4318])),
  any: int(1, 65_535)
})

/** An address as an operator writes it, up to its port, beside what it means. */
export interface WrittenOrigin {
  readonly host: WrittenHost
  readonly port: number | undefined
  /** `scheme://host[:port]`, with nothing after it, so that a test can add a part. */
  readonly text: string
  readonly tls: boolean
}

/** The two schemes of a service's address, without `:`: the one that asks for TLS and the one that does not. */
export interface Schemes {
  readonly plain: string
  readonly tls: string
}

const originArb = (scheme: string, tls: boolean, host: Arbitrary.Arbitrary<WrittenHost>) =>
  Arbitrary.all([host, portArb]).pipe(
    Arbitrary.map(([written, port]): WrittenOrigin => ({
      host: written,
      port,
      text: `${scheme}://${written.text}${port === undefined ? "" : `:${port.toString()}`}`,
      tls
    }))
  )

/**
 * SPEC-CONFIG-027, SPEC-CONFIG-028: an address that asks for TLS or names a loopback host, so a credential may go to it
 * in every environment.
 */
export const protectedOriginArb = ({ plain, tls }: Schemes) =>
  oneOf({
    tls: originArb(tls, true, remoteHostArb),
    loopback: originArb(plain, false, loopbackHostArb),
    tlsLoopback: originArb(tls, true, loopbackHostArb)
  })

/**
 * SPEC-CONFIG-027, SPEC-CONFIG-028: an address that neither asks for TLS nor names a loopback host. SPEC-CONFIG-029,
 * SPEC-CONFIG-030: only a local development environment takes it for a session store or beside headers.
 */
export const unprotectedOriginArb = ({ plain }: Schemes) => originArb(plain, false, remoteHostArb)

/**
 * The mistakes any service's address can have, by the rules both contributions share:
 *
 * - SPEC-CONFIG-024: a user name or password.
 * - SPEC-CONFIG-026, SPEC-TELEMETRY-018: another scheme, or a query or fragment that is not empty.
 * - SPEC-CONFIG-004, SPEC-TELEMETRY-012: no URL at all, no host, or a port that is no number up to 65535.
 */
export const badAddressArb = (schemes: Schemes) => {
  const withPart = (...parts: readonly string[]) =>
    Arbitrary.all([protectedOriginArb(schemes), literals(...parts)]).pipe(
      Arbitrary.map(([origin, part]) => `${origin.text}${part}`)
    )
  const withCredential = Arbitrary.all([protectedOriginArb(schemes), literals("user:secret@", "user@", ":secret@")])
    .pipe(Arbitrary.map(([origin, credential]) => origin.text.replace("://", `://${credential}`)))
  const wrong = [
    "not a url",
    `${schemes.tls}://`,
    `${schemes.tls}://not a host`,
    `${schemes.tls}://2001:db8::10`,
    `${schemes.tls}://service.example.test:99999`,
    `${schemes.tls}://service.example.test:port`,
    "service.example.test:6379",
    "ftp://service.example.test"
  ]
  return oneOf({
    fixed: literals(...wrong),
    query: withPart("?x=1", "?x"),
    fragment: withPart("#top"),
    credential: withCredential
  })
}

/**
 * SPEC-CONFIG-026, SPEC-TELEMETRY-018: an empty query or fragment, which is none. SPEC-CONFIG-004: a space before the
 * address, which a URL parser drops. None of them makes an address invalid.
 */
export const droppedPartsArb = Arbitrary.all({ after: literals("", "?", "#", "?#"), before: literals("", " ") })
