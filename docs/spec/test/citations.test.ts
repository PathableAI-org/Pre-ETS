import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { citationFindings } from "../scripts/citations.ts"

const known = new Set(["PREETS-AUTH-001"])

const property = (comment: string): string =>
  `module m {\n  var c: int\n\n  ${comment}\n  invariant nonNegative = c >= 0\n}\n`

void describe("citationFindings", () => {
  void it("accepts a citation of a known requirement", () => {
    assert.deepEqual(citationFindings(property("// PREETS-AUTH-001 AC2: never negative."), known), [])
  })

  void it("accepts a technical tag", () => {
    assert.deepEqual(citationFindings(property("// technical: never negative."), known), [])
  })

  void it("rejects a property with neither", () => {
    assert.deepEqual(citationFindings(property("// A technical detail."), known), [
      "property nonNegative has no citation or technical tag"
    ])
  })

  void it("rejects a citation of an unknown requirement", () => {
    assert.deepEqual(citationFindings(property("// PREETS-AUTH-999 AC1"), known), [
      "property nonNegative cites unknown requirement PREETS-AUTH-999"
    ])
  })

  void it("reads only the comment directly above the property", () => {
    const model = "// technical: the header.\nmodule m {\n  var c: int\n\n  observation reached = c > 0\n}\n"
    assert.deepEqual(citationFindings(model, known), ["property reached has no citation or technical tag"])
  })
})
