import { it } from "@fast-check/vitest"
import { describe, expect } from "vitest"

import { hostFromText, isLoopbackHost } from "../src/loopback.ts"
import { boundaryHost, isLoopbackByRule } from "./helpers/hosts.ts"

describe("A loopback host", () => {
  it.prop([boundaryHost])("is localhost, 127.0.0.0/8 or ::1 and nothing else", (host) => {
    expect(isLoopbackHost(host)).toBe(isLoopbackByRule(host))
  })

  it.each(["localhost", "LocalHost", "127.0.0.0", "127.255.255.255", "::1", "0:0:0:0:0:0:0:1"])(
    "includes %s",
    (text) => {
      expect(isLoopbackHost(hostFromText(text))).toBe(true)
    }
  )

  it.each(["app.localhost", "localhost.example", "127.example", "126.255.255.255", "128.0.0.0", "::2", "0.0.0.0"])(
    "excludes %s",
    (text) => {
      expect(isLoopbackHost(hostFromText(text))).toBe(false)
    }
  )
})
