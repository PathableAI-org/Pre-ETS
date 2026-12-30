import { it } from "@fast-check/vitest"
import { describe, expect } from "vitest"

import { hostFromText, hostFromUrl, isLoopbackHost } from "../../src/startup.ts"
import { boundaryHost, isLoopbackByRule, writtenHost } from "../helpers/hosts.ts"

/** A host and one spelling of it, IPv6 in brackets. */
const spelled = boundaryHost.chain((host) => writtenHost(host).map((written) => ({ host, written })))

describe("A written host", () => {
  // A `redis:` URL keeps the case of a name, so the reading is what lowercases it.
  it.prop([spelled])("is read as the same host however it is spelled", ({ host, written }) => {
    expect(hostFromUrl(new URL(`redis://${written}`))).toStrictEqual(host)
    expect(hostFromText(written.replace(/^\[(.*)\]$/, "$1"))).toStrictEqual(host)
  })
})

describe("A loopback host", () => {
  it.prop([boundaryHost])(
    "SPEC-CONFIG-027, SPEC-CONFIG-028: is localhost, 127.0.0.0/8 or ::1 and nothing else",
    (host) => {
      expect(isLoopbackHost(host)).toBe(isLoopbackByRule(host))
    }
  )
})
