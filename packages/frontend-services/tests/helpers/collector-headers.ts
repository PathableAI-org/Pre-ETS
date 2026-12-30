/**
 * Arbitrary collector headers, valid and bad, by the value rules of docs/spec/startup/telemetry.md. Each one is text as
 * an operator writes it, and is built from the smaller ones above it: characters, names and values, pairs, headers. A
 * bad one breaks at least one of the rules that its valid counterpart keeps. The claim IDs name the spec claims whose
 * rules an arbitrary restates: when such a rule changes, so does the arbitrary, and the other way round.
 */
import { Arbitrary, Schema } from "effect"

import { joined, literals, oneOf } from "./arbitrary.ts"

const repeated = (part: Arbitrary.Arbitrary<string>, options: Arbitrary.ArrayOptions) =>
  Arbitrary.array(part, options).pipe(Arbitrary.map((texts) => texts.join("")))

const codePoints = (minimum: number, maximum: number) => Schema.Int.check(Schema.isBetween({ maximum, minimum }))

// The gap leaves out surrogates, which are no characters of their own.
const beyondAscii = Schema.Union([codePoints(0x80, 0xd7ff), codePoints(0xe000, 0x10ffff)])

/** A character, plain or percent-encoded, and always encoded where `encodeOnly` matches it. */
const character = (points: Schema.Codec<number>, encodeOnly: RegExp) =>
  Arbitrary.all([Arbitrary.schema(points), Arbitrary.schema(Schema.Boolean)]).pipe(
    Arbitrary.map(([point, encode]) => {
      const text = String.fromCodePoint(point)
      return encode || encodeOnly.test(text) ? encodeURIComponent(text) : text
    })
  )

const oneOfCharacters = (characters: string) => Schema.Literals(characters.split("").map((text) => text.charCodeAt(0)))

// Characters

/** SPEC-TELEMETRY-016: the characters a header name may hold. */
const nameCharacterArb = character(
  oneOfCharacters("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&'*+-.^_`|~"),
  /%/
)

/** SPEC-TELEMETRY-016: every other character. Plain, a comma or `=` would end the name instead. */
const badNameCharacterArb = oneOf({
  accentedLetter: character(codePoints(0xc0, 0x24f), /[,=]/),
  beyondAscii: character(beyondAscii, /[,=]/),
  control: character(Schema.Union([codePoints(0x00, 0x1f), Schema.Literal(0x7f)]), /[,=]/),
  // The separators a hand-written check most easily lets through, so they come up often.
  nearSymbols: character(oneOfCharacters(",/:"), /[,=]/),
  separator: character(oneOfCharacters(" \"(),/:;<=>?@[\\]{}"), /[,=]/)
})

/** SPEC-TELEMETRY-016: what a value neither begins nor ends with. */
const spaceArb = literals(" ", "\t", "%20", "%09")

/**
 * SPEC-TELEMETRY-016: what a header value may hold, other than a space or a tab. Characters a value can be split or cut
 * at come up often.
 */
const visibleValueCharacterArb = character(
  Schema.Union([oneOfCharacters("=,;%\"+"), codePoints(0x21, 0x7e)]),
  /[,%]/
)

const valueCharacterArb = oneOf({ space: spaceArb, visible: visibleValueCharacterArb })

/** SPEC-TELEMETRY-016: what a header value cannot hold: the ASCII control characters but the tab, and all beyond ASCII. */
const badValueCharacterArb = oneOf({
  beyondAscii: character(beyondAscii, /[,=]/),
  control: character(Schema.Union([codePoints(0x00, 0x08), codePoints(0x0a, 0x1f)]), /[,=]/),
  // These two are often left out of a check for control characters.
  delete: literals("\u007f", "%7F"),
  lineBreak: literals("\n", "\r", "%0A", "%0D"),
  // Node sends these, so a check of what can be sent lets them through.
  sendable: character(codePoints(0x80, 0xff), /[,=]/)
})

// Percent-encoding

/**
 * SPEC-TELEMETRY-016: malformed before anything the generators put after it, as it is not hexadecimal or its bytes are
 * no UTF-8. `%E0` begins a longer character, whose other bytes never follow here.
 */
const badEncodingArb = literals("%zz", "%2g", "%FF", "%E0")

/** SPEC-TELEMETRY-016: malformed only where the name or value ends, as it is too short. */
const cutEncodingArb = literals("%", "%2")

// Names and values

/** SPEC-TELEMETRY-016: a name is not empty. */
const nameArb = repeated(nameCharacterArb, { maxLength: 12, minLength: 1 })

const someNameCharactersArb = repeated(nameCharacterArb, { maxLength: 6 })

/** SPEC-TELEMETRY-016: the mistakes a name can hold beside `text`. */
const nameMistakes = (text: Arbitrary.Arbitrary<string>) => ({
  character: joined(text, badNameCharacterArb, someNameCharactersArb),
  cutEncoding: joined(text, cutEncodingArb),
  encoding: joined(text, badEncodingArb, someNameCharactersArb)
})

const badNameArb = oneOf({ ...nameMistakes(someNameCharactersArb), empty: Arbitrary.Constant("") })

/** SPEC-TELEMETRY-016: a value may be empty, and neither begins nor ends with a space or a tab. */
const valueArb = oneOf({
  empty: Arbitrary.Constant(""),
  one: visibleValueCharacterArb,
  several: joined(visibleValueCharacterArb, repeated(valueCharacterArb, { maxLength: 10 }), visibleValueCharacterArb)
})

/** SPEC-TELEMETRY-016: the mistakes a value can hold beside `value`. */
const valueMistakes = (value: Arbitrary.Arbitrary<string>) => ({
  character: joined(value, badValueCharacterArb, valueArb),
  cutEncoding: joined(value, cutEncodingArb),
  encoding: joined(value, badEncodingArb, valueArb),
  spaceAfter: joined(value, spaceArb),
  spaceBefore: joined(spaceArb, value)
})

const badValueArb = oneOf(valueMistakes(valueArb))

// Secrets

/**
 * SPEC-SYS-003: a header's value, which no output shows. It is fixed, since a generated secret could turn up in an error by chance, and
 * reads the same plain and percent-encoded.
 *
 * @internal
 */
export const secret = "synthetic-collector-token"

const secretArb = Arbitrary.Constant(secret)

const secretValueArb = joined(valueArb, secretArb, valueArb)

const badSecretValueArb = oneOf(valueMistakes(secretValueArb))

/** A secret written where a name goes, as when its own name is left out or a comma splits it. */
const misplacedSecretArb = joined(someNameCharactersArb, secretArb, someNameCharactersArb)

const badMisplacedSecretArb = oneOf(nameMistakes(misplacedSecretArb))

// Pairs

const equalsArb = Arbitrary.Constant("=")

const commaArb = Arbitrary.Constant(",")

/** SPEC-TELEMETRY-015: `name=value`. */
const pairArb = joined(nameArb, equalsArb, valueArb)

/** SPEC-TELEMETRY-015: what is no `name=value` pair. */
const notPairMistakes = {
  empty: Arbitrary.Constant(""),
  // Percent-encoded, the `=` is part of the name and ends nothing.
  encodedEquals: joined(nameArb, literals("%3D"), valueArb),
  noEquals: nameArb
}

/** SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: a pair with no `=`, no text at all, or a mistake in its name or value. */
const badPairArb = oneOf({
  ...notPairMistakes,
  name: joined(badNameArb, equalsArb, valueArb),
  nameAndValue: joined(badNameArb, equalsArb, badValueArb),
  value: joined(nameArb, equalsArb, badValueArb)
})

// Headers

/**
 * SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: valid collector headers, one or more pairs.
 *
 * @internal
 */
export const headersArb = Arbitrary.array(pairArb, { maxLength: 4, minLength: 1 }).pipe(
  Arbitrary.map((pairs) => pairs.join(","))
)

const otherPairsArb = Arbitrary.array(oneOf({ bad: badPairArb, valid: pairArb }), { maxLength: 1 })

const among = (pair: Arbitrary.Arbitrary<string>, others = otherPairsArb) =>
  Arbitrary.all([others, pair, others]).pipe(
    Arbitrary.map(([before, one, after]) => [...before, one, ...after].join(","))
  )

// An empty pair alone would be an empty setting, which is valid, so it becomes two.
const orTwoEmptyPairs = Arbitrary.map((headers: string) => headers || ",")

const headersWithBadPairArb = among(badPairArb).pipe(orTwoEmptyPairs)

const validPairsArb = Arbitrary.array(pairArb, { maxLength: 1 })

/**
 * SPEC-TELEMETRY-015: headers in which one pair is no `name=value` pair and every other is valid. An empty one that
 * stands alone becomes `,`, which is two.
 *
 * @internal
 */
export const headersWithNonPairArb = among(
  // A value's own `=` would end the name after the encoded one, which makes a pair.
  oneOf(notPairMistakes).pipe(Arbitrary.filter((text) => !text.includes("="))),
  validPairsArb
).pipe(orTwoEmptyPairs)

/**
 * SPEC-TELEMETRY-016: headers in which one pair has an empty name, or malformed percent-encoding in its name or value,
 * and every other is valid. It holds no character that a header cannot carry.
 *
 * @internal
 */
export const headersWithUndecodablePairArb = among(
  oneOf({
    emptyName: joined(equalsArb, valueArb),
    nameCutEncoding: joined(nameMistakes(someNameCharactersArb).cutEncoding, equalsArb, valueArb),
    nameEncoding: joined(nameMistakes(someNameCharactersArb).encoding, equalsArb, valueArb),
    valueCutEncoding: joined(nameArb, equalsArb, valueMistakes(valueArb).cutEncoding),
    valueEncoding: joined(nameArb, equalsArb, valueMistakes(valueArb).encoding)
  }),
  validPairsArb
)

const anyHeadersArb = oneOf({ valid: headersArb, withBadPair: headersWithBadPairArb })

/** SPEC-TELEMETRY-016: whitespace that makes the setting invalid at either end. */
const outerSpaceArb = literals(" ", "\t", "\n", "\u00a0")

/**
 * SPEC-TELEMETRY-016: headers whose only mistake is whitespace around the whole setting, or that are whitespace alone.
 *
 * @internal
 */
export const headersWithOuterSpaceArb = oneOf({
  after: joined(headersArb, outerSpaceArb),
  before: joined(outerSpaceArb, headersArb),
  blank: outerSpaceArb
})

/**
 * SPEC-TELEMETRY-016: a space beside a name, which is part of the name. Decoders often trim it, so it has its own place among the mistakes
 * and is not left to `badNameCharacterArb`.
 */
const headersWithSpacedName = (value: Arbitrary.Arbitrary<string>) =>
  oneOf({
    afterComma: joined(pairArb, commaArb, spaceArb, nameArb, equalsArb, value),
    beforeEquals: joined(nameArb, spaceArb, equalsArb, value)
  })

/**
 * SPEC-TELEMETRY-016: a pair with a bad value, and then a good pair of the same name, whose value would replace it. A
 * reader that checks only the values it keeps misses the mistake.
 */
const badValueThenRepeatArb = Arbitrary.all([nameArb, badValueArb, valueArb]).pipe(
  Arbitrary.map(([name, bad, good]) => `${name}=${bad},${name}=${good}`)
)

/**
 * SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: headers with one mistake or more, whitespace around the whole setting among
 * them.
 *
 * @internal
 */
export const badHeadersArb = oneOf({
  badPair: headersWithBadPairArb,
  blank: outerSpaceArb,
  hiddenByRepeat: badValueThenRepeatArb,
  spaceAfter: joined(anyHeadersArb, outerSpaceArb),
  spaceBefore: joined(outerSpaceArb, anyHeadersArb),
  spacedName: headersWithSpacedName(valueArb)
})

const secretPairArb = joined(nameArb, equalsArb, secretValueArb)

/**
 * SPEC-SYS-003: bad headers that hold `secret`: as the value of a good or a bad pair, or where a name goes.
 *
 * @internal
 */
export const badSecretHeadersArb = oneOf({
  afterBadPair: among(joined(badPairArb, commaArb, secretPairArb)),
  badName: among(joined(badNameArb, equalsArb, secretValueArb)),
  badValue: among(joined(nameArb, equalsArb, badSecretValueArb)),
  beforeBadPair: among(joined(secretPairArb, commaArb, badPairArb)),
  inBadName: among(joined(badMisplacedSecretArb, equalsArb, valueArb)),
  inName: among(joined(misplacedSecretArb, equalsArb, badValueArb)),
  noEquals: among(misplacedSecretArb),
  spaceAfter: joined(among(secretPairArb), outerSpaceArb),
  spaceBefore: joined(outerSpaceArb, among(secretPairArb)),
  spacedName: headersWithSpacedName(secretValueArb)
})
