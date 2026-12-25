import { fc, it } from "@fast-check/vitest"
import { Result, Schema } from "effect"
import { describe, expect, expectTypeOf } from "vitest"

import { type RedisURL, RedisURLFromString, RedisURLFromURL } from "../../../src/startup.ts"
import { nameHost, redisAddress, writtenAddress } from "../../helpers/hosts.ts"

const decode = Schema.decodeUnknownResult(RedisURLFromString)
const decodeUrl = Schema.decodeUnknownResult(RedisURLFromURL)
const refused = (written: string) => Result.isFailure(decodeUrl(new URL(written)))

/** A valid structure and one spelling of it. */
const valid = redisAddress.chain((address) => writtenAddress(address).map((written) => ({ address, written })))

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

  it.prop([valid])("reads every spelling as the structure it was written from", ({ address, written }) => {
    expect(decodeUrl(new URL(written))).toStrictEqual(Result.succeed(address))
  })

  it.prop([valid, fc.constantFrom("/", "/0")])("refuses a path", ({ written }, path) => {
    expect(refused(`${written}${path}`)).toBe(true)
  })

  it.prop([valid, fc.constantFrom("?db=1", "?a", "#a", "?db=1#a")])(
    "refuses a query or fragment",
    ({ written }, part) => {
      expect(refused(`${written}${part}`)).toBe(true)
    }
  )

  it.prop([valid, fc.constantFrom("user@", ":secret@", "user:secret@")])(
    "refuses a user name or password",
    ({ written }, userinfo) => {
      expect(refused(written.replace("://", `://${userinfo}`))).toBe(true)
    }
  )

  it.prop([redisAddress.chain((address) => writtenAddress({ ...address, port: undefined }))])(
    "refuses port 0",
    (written) => {
      expect(refused(`${written}:0`)).toBe(true)
    }
  )

  // Schemes a URL does not treat specially, so that each takes every generated host.
  const otherScheme = fc.constantFrom("redi://", "redisss://", "redis+tls://", "tcp://")

  it.prop([valid, otherScheme])("refuses another scheme", ({ written }, scheme) => {
    expect(refused(written.replace(/^rediss?:\/\//i, scheme))).toBe(true)
  })

  it.each(["redis:", "redis://", "rediss://"])("refuses %s, which has no host", (written) => {
    expect(refused(written)).toBe(true)
  })
})
