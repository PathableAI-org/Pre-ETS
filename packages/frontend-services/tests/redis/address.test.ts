import { fc, it } from "@fast-check/vitest"
import { Result, Schema } from "effect"
import { describe, expect } from "vitest"

import { RedisAddress, RedisAddressFromString } from "../../src/redis.ts"
import {
  ipv4Host,
  ipv6Host,
  nameHost,
  redisAddress,
  writtenAddress,
  writtenHost,
  writtenPort
} from "../helpers/hosts.ts"

const decode = Schema.decodeUnknownResult(RedisAddressFromString)
const refused = (written: string) => Result.isFailure(decode(written))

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
    ["rediss://store.example.test", true, store, undefined]
  ])("reads %s", (written, tls, host, port) => {
    expect(decode(written)).toStrictEqual(Result.succeed({ host, port, tls }))
  })

  it.each([
    "",
    "redis://2001:db8::10",
    "redis://not a host",
    "store.example.test:6379",
    "http://store.example.test",
    "redis://store.example.test/0",
    " redis://store.example.test",
    "redis://store.example.test:99999",
    "redis://store.example.test:port",
    "redis://store.example.test:0",
    "redis://store.example.test:06379",
    "redis://:6379",
    "redis://user:secret@store.example.test",
    "redis://[192.0.2.10]",
    "redis://[2001:db8]"
  ])("refuses %j", (written) => {
    expect(refused(written)).toBe(true)
  })

  it.prop([redisAddress])("is what the generator says an address is", (address) => {
    expect(Schema.is(RedisAddress)(address)).toBe(true)
  })

  it.prop([valid])("reads every spelling as the structure it was written from", ({ address, written }) => {
    expect(decode(written)).toStrictEqual(Result.succeed(address))
  })

  it.prop([valid, fc.constantFrom(" ", "\t", "\n", "\r", "\u00a0"), fc.nat()])(
    "refuses whitespace anywhere",
    ({ written }, space, at) => {
      const index = at % (written.length + 1)
      expect(refused(`${written.slice(0, index)}${space}${written.slice(index)}`)).toBe(true)
    }
  )

  it.prop([valid, fc.constantFrom("/", "/0", "?", "?db=1", "#", "#a", ",other", ";a")])(
    "refuses another part",
    ({ written }, part) => {
      expect(refused(`${written}${part}`)).toBe(true)
    }
  )

  it.prop([valid, fc.constantFrom("@", "user@", ":secret@", "user:secret@")])(
    "refuses a user name or password",
    ({ written }, userinfo) => {
      expect(refused(written.replace("://", `://${userinfo}`))).toBe(true)
    }
  )

  const badPort = fc.oneof(
    fc.constantFrom("", "0", "port", "-1", "+1", "1.5", "0x10", "1e3", "65536"),
    fc.integer({ min: 65_536 }).map(String),
    fc.integer({ max: 65_535, min: 0 }).map((port) => `0${port.toString()}`)
  )

  it.prop([redisAddress.chain((address) => writtenAddress({ ...address, port: undefined })), badPort])(
    "refuses a bad port",
    (written, port) => {
      expect(refused(`${written}:${port}`)).toBe(true)
    }
  )

  const unbracketed = redisAddress
    .filter(({ host }) => host._tag === "IpAddress" && host.address._tag === "Ipv6Address")
    .chain((address) =>
      writtenHost(address.host).map((host) => `redis://${host.slice(1, -1)}${writtenPort(address.port)}`)
    )

  it.prop([unbracketed])("refuses an IPv6 address with no brackets", (written) => {
    expect(refused(written)).toBe(true)
  })

  const otherScheme = fc.constantFrom("", "redis:", "redis:/", "http://", "https://", "redi://", "redisss://", "tcp://")

  it.prop([valid, otherScheme])("refuses another scheme", ({ written }, scheme) => {
    expect(refused(written.replace(/^rediss?:\/\//i, scheme))).toBe(true)
  })

  it.prop([valid])("refuses an address with no host", ({ address, written }) => {
    const scheme = written.slice(0, written.indexOf("://"))
    expect(refused(`${scheme}://${writtenPort(address.port)}`)).toBe(true)
  })
})
