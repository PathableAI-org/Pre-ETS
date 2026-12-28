/** The written form of the collector headers setting, by the value rules of docs/spec/startup/telemetry.md. */
import { Effect, Schema, SchemaGetter, SchemaIssue } from "effect"

/** SPEC-TELEMETRY-016: a decoded name is one or more of the characters an HTTP header name may hold. */
const HeaderName = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/))

/**
 * SPEC-TELEMETRY-016: a decoded value may be empty, neither begins nor ends with a space or a tab, and holds only the
 * tab and the printable ASCII characters, from the space to `~`.
 */
const HeaderValue = Schema.String.check(Schema.isPattern(/^(?![\t ])[\t -~]*(?<![\t ])$/))

/** Its text reaches nobody: both readers of the setting drop it, since an error may not show the headers. */
const malformed = new SchemaIssue.InvalidValue({ message: "Expected percent-encoded name=value pairs" })

/** One `name=value` pair, percent-decoded. The first `=` ends the name, so a value may hold more of them. */
const headerPair = (pair: string) => {
  const [name, ...value] = pair.split("=")
  return name === undefined || value.length === 0
    ? Effect.fail(malformed)
    : Effect.try({
      catch: () => malformed,
      try: () => [decodeURIComponent(name), decodeURIComponent(value.join("="))] as const
    })
}

/**
 * SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: a list of one or more pairs separated by commas, percent-decoded, with no
 * whitespace around the whole setting. It takes any name and value, so each reader adds its rules for those.
 */
export const HeaderPairs = Schema.String.check(Schema.isPattern(/^\S(?:.*\S)?$/s)).pipe(
  Schema.decodeTo(Schema.Array(Schema.Tuple([Schema.String, Schema.String])), {
    decode: SchemaGetter.transformEffect((written) => Effect.forEach(written.split(","), headerPair)),
    encode: SchemaGetter.forbidden(() => "Collector headers are only decoded")
  })
)

/** The collector headers of today's application, with the names and values an HTTP header may hold. */
export const CollectorHeaders = HeaderPairs.pipe(
  Schema.decodeTo(Schema.Array(Schema.Tuple([HeaderName, HeaderValue])))
)
