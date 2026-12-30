import { fc, it } from "@fast-check/vitest"
import { Result, Schema } from "effect"
import { describe, expect, expectTypeOf } from "vitest"

import { type RedisURL, RedisURLFromString, RedisURLFromURL } from "../../../src/startup.ts"
import { nameHost, plainlyWrittenAddress, redisAddress, writtenAddress } from "../../helpers/hosts.ts"

const decode = Schema.decodeUnknownResult(RedisURLFromString)
const decodeUrl = Schema.decodeUnknownResult(RedisURLFromURL)
const refused = (written: string) => Result.isFailure(decodeUrl(new URL(written)))

/** A valid structure and one spelling of it. */
const valid = redisAddress.chain((address) => writtenAddress(address).map((written) => ({ address, written })))

/** A valid address that a mutation adds one part to. */
const plain = redisAddress.chain(plainlyWrittenAddress)

describe("The session store address", () => {
  // No check of the string's own stands before the URL parser, which drops surrounding spaces.
  it("is judged by the URL the string parses to", () => {
    expect(decode(" redis://store.example.test")).toStrictEqual(
      Result.succeed({ host: nameHost("store.example.test"), port: undefined, tls: false })
    )
  })

  it("decodes a string to the struct", () => {
    expectTypeOf(RedisURLFromString).toEqualTypeOf<Schema.Codec<RedisURL, string>>()
  })

  it("takes a host beyond the characters of a hostname", () => {
    expect(decodeUrl(new URL("redis://cache!primary"))).toStrictEqual(
      Result.succeed({ host: nameHost("cache!primary"), port: undefined, tls: false })
    )
  })

  it.prop([valid])(
    "SPEC-START-019: reads every spelling as the structure it was written from",
    ({ address, written }) => {
      expect(decode(written)).toStrictEqual(Result.succeed(address))
      expect(decodeUrl(new URL(written))).toStrictEqual(Result.succeed(address))
    }
  )

  it.prop([plain, fc.constantFrom("/", "/0")])("SPEC-CONFIG-026: refuses a path", (written, path) => {
    expect(refused(`${written}${path}`)).toBe(true)
  })

  it.prop([plain, fc.constantFrom("?db=1", "?a", "#a", "?db=1#a")])(
    "SPEC-CONFIG-026: refuses a query or fragment",
    (written, part) => {
      expect(refused(`${written}${part}`)).toBe(true)
    }
  )

  it.prop([plain, fc.constantFrom("user@", ":secret@", "user:secret@")])(
    "SPEC-CONFIG-024: refuses a user name or password",
    (written, userinfo) => {
      expect(refused(written.replace("://", `://${userinfo}`))).toBe(true)
    }
  )

  it.prop([redisAddress.chain((address) => plainlyWrittenAddress({ ...address, port: undefined }))])(
    "SPEC-CONFIG-004: refuses port 0",
    (written) => {
      expect(refused(`${written}:0`)).toBe(true)
    }
  )

  // Schemes a URL does not treat specially, so that each takes every generated host.
  const otherScheme = fc.constantFrom("redi://", "redisss://", "redis+tls://", "tcp://")

  it.prop([plain, otherScheme])("SPEC-CONFIG-026: refuses another scheme", (written, scheme) => {
    expect(refused(written.replace(/^rediss?:\/\//i, scheme))).toBe(true)
  })

  it.each(["redis:", "redis://", "rediss://"])("SPEC-CONFIG-004: refuses %s, which has no host", (written) => {
    expect(refused(written)).toBe(true)
  })

  // No URL can be built from any of these, so the URL parser refuses them as strings.
  it.each([
    "redis://store.example.test:99999",
    "redis://store.example.test:port",
    "redis://2001:db8::10",
    "redis://[192.0.2.10]",
    "redis://[2001:db8]"
  ])("SPEC-CONFIG-004: refuses %s", (written) => {
    expect(Result.isFailure(decode(written))).toBe(true)
  })
})
