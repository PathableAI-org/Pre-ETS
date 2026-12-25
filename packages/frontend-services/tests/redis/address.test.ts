import { fc, it } from "@fast-check/vitest"
import { Result, Schema } from "effect"
import { describe, expect, expectTypeOf } from "vitest"

import { type RedisURL, RedisURLFromString, RedisURLFromURL } from "../../src/redis.ts"
import { ipv4Host, ipv6Host, nameHost, redisAddress, writtenAddress } from "../helpers/hosts.ts"

const decode = Schema.decodeUnknownResult(RedisURLFromString)
const decodeUrl = Schema.decodeUnknownResult(RedisURLFromURL)
const refused = (written: string) => Result.isFailure(decodeUrl(new URL(written)))

/** A valid structure and one spelling of it. */
const valid = redisAddress.chain((address) => writtenAddress(address).map((written) => ({ address, written })))

const documentation = ipv6Host([0x2001, 0xdb8, 0, 0, 0, 0, 0, 0x10])
const store = nameHost("store.example.test")

describe("The session store address", () => {
  // The address rows of docs/spec/startup/session_store.md, under "Named examples".
  it.each([
    ["redis://store.example.test", false, store, undefined],
    ["redis://store.example.test:6379", false, store, 6379],
    ["rediss://store.example.test:6379", true, store, 6379],
    ["redis://Store.Example.Test", false, store, undefined],
    ["redis://192.0.2.10:6379", false, ipv4Host([192, 0, 2, 10]), 6379],
    ["redis://[2001:db8::10]:6379", false, documentation, 6379],
    ["redis://[2001:db8::10]", false, documentation, undefined],
    ["redis://localhost", false, nameHost("localhost"), undefined],
    [" redis://store.example.test", false, store, undefined],
    ["redis://store.example.test:06379", false, store, 6379],
    ["redis://store.example.test:", false, store, undefined],
    ["redis://@store.example.test", false, store, undefined],
    ["redis://store.example.test?", false, store, undefined],
    ["rediss://store.example.test", true, store, undefined]
  ])("reads %j", (written, tls, host, port) => {
    expect(decode(written)).toStrictEqual(Result.succeed({ host, port, tls }))
  })

  it.each([
    "",
    "redis://2001:db8::10",
    "redis://not a host",
    "store.example.test:6379",
    "http://store.example.test",
    "redis://store.example.test/0",
    "redis://store.example.test/",
    "redis://store.example.test:99999",
    "redis://store.example.test:port",
    "redis://store.example.test:0",
    "redis://:6379",
    "redis://user:secret@store.example.test",
    "redis://[192.0.2.10]",
    "redis://[2001:db8]"
  ])("refuses %j", (written) => {
    expect(Result.isFailure(decode(written))).toBe(true)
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
