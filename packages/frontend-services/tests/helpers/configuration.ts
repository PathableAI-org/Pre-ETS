/**
 * Arbitrary configurations for the startup pipeline. Every field of `configuration()` is arbitrary and valid. A test
 * overrides the fields it is about, each with a literal or with an arbitrary, so what it overrides is what decides the
 * outcome:
 *
 * ```ts
 * configuration({ OTEL_SDK_DISABLED: "false", OTEL_EXPORTER_OTLP_ENDPOINT: settings.OTEL_EXPORTER_OTLP_ENDPOINT.invalid })
 * ```
 *
 * The arbitraries restate the value rules of docs/spec/startup, not what the pipeline does.
 */
import { Arbitrary, Schema } from "effect"

import type { RedisURL } from "../../src/startup.ts"

import {
  badAddressArb,
  droppedPartsArb,
  protectedOriginArb,
  unprotectedOriginArb,
  type WrittenOrigin
} from "./addresses.ts"
import { literals, oneOf } from "./arbitrary.ts"
import { badHeadersArb, headersWithNonPairArb, headersWithUndecodablePairArb } from "./collector-headers.ts"

/** Valid text as an operator writes it, beside what it gives. */
export interface Written<A> {
  readonly gives: A
  readonly text: string | undefined
}

/** Text used exactly as given. */
const asWritten = Arbitrary.map((text: string): Written<string> => ({ gives: text, text }))

// Session store: docs/spec/startup/session_store.md

const redis = { plain: "redis", tls: "rediss" }

const storeAddress = (origin: Arbitrary.Arbitrary<WrittenOrigin>) =>
  Arbitrary.all([origin, droppedPartsArb]).pipe(
    Arbitrary.map(([{ host, port, text, tls }, dropped]): Written<RedisURL> => ({
      gives: { host: host.host, port, tls },
      text: `${dropped.before}${text}${dropped.after}`
    }))
  )

const badStoreAddressArb = oneOf({
  shared: badAddressArb(redis),
  // SPEC-CONFIG-026: only a session store's address refuses a path.
  path: Arbitrary.all([protectedOriginArb(redis), literals("/", "/0")]).pipe(
    Arbitrary.map(([origin, path]) => `${origin.text}${path}`)
  ),
  portZero: literals("rediss://store.example.test:0"),
  scheme: literals("http://store.example.test", "https://store.example.test")
})

/** Any text, whitespace included. */
const passwordArb = oneOf({
  usual: literals("secret", " secret", "secret ", " "),
  any: Arbitrary.schema(Schema.NonEmptyString)
})

// Telemetry: docs/spec/startup/telemetry.md

const http = { plain: "http", tls: "https" }

const defaultPort = (tls: boolean) => tls ? 443 : 80

const collectorEndpoint = (origin: Arbitrary.Arbitrary<WrittenOrigin>) =>
  Arbitrary.all([origin, literals("", "/otlp"), droppedPartsArb]).pipe(
    Arbitrary.map(([{ host, port, text, tls }, path, dropped]): Written<string> => ({
      gives: `${tls ? "https" : "http"}://${host.canonical}${
        port === undefined || port === defaultPort(tls) ? "" : `:${port.toString()}`
      }${path || "/"}`,
      text: `${dropped.before}${text}${path}${dropped.after}`
    }))
  )

const badEndpointArb = oneOf({
  shared: badAddressArb(http),
  path: literals("/telemetry"),
  scheme: literals("redis://collector.example.test", "collector.example.test:4318")
})

const visibleTextArb = Arbitrary.schema(Schema.String.check(Schema.isPattern(/^[!-~]{1,12}$/)))

/** One pair or more. A repeated name takes its last value. */
const headersArb = Arbitrary.array(
  Arbitrary.all([
    literals("x-api-key", "x-team", "authorization"),
    oneOf({ usual: literals("k", "", "a b", "a,b", "Basic a+b/c=="), any: visibleTextArb })
  ]),
  { maxLength: 3, minLength: 1 }
).pipe(
  Arbitrary.map((pairs): Written<Readonly<Record<string, string>>> => ({
    gives: Object.fromEntries(pairs),
    text: pairs.map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join(",")
  }))
)

/**
 * The arbitraries of each setting, to override a field with. One that takes any text has no `invalid`. Where few values
 * are valid, a few near misses are enough of the invalid ones.
 *
 * @internal
 */
export const settings = {
  NODE_ENV: {
    invalid: literals("staging", "Production", " test"),
    valid: asWritten(literals("production", "development", "test"))
  },
  OTEL_EXPORTER_OTLP_ENDPOINT: {
    invalid: badEndpointArb,
    /** SPEC-CONFIG-028: valid, but in a deployed environment no headers may go to it. */
    unprotected: collectorEndpoint(unprotectedOriginArb(http)),
    /** Valid with headers or without them. */
    valid: collectorEndpoint(protectedOriginArb(http))
  },
  OTEL_EXPORTER_OTLP_HEADERS: {
    /** SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: any mistake. */
    invalid: badHeadersArb,
    /** SPEC-TELEMETRY-015 */
    notPairs: headersWithNonPairArb,
    /** SPEC-TELEMETRY-016: an empty name, or malformed percent-encoding. */
    undecodable: headersWithUndecodablePairArb,
    valid: headersArb
  },
  OTEL_SDK_DISABLED: {
    invalid: literals("maybe", "TRUE", "1", " true", "true "),
    valid: asWritten(literals("false", "true"))
  },
  REDIS_PASSWORD: { valid: asWritten(passwordArb) },
  REDIS_URL: {
    invalid: badStoreAddressArb,
    /** SPEC-CONFIG-027: invalid in a deployed environment. */
    unprotected: storeAddress(unprotectedOriginArb(redis)),
    valid: storeAddress(protectedOriginArb(redis))
  }
}

const unset = Arbitrary.Constant<Written<undefined>>({ gives: undefined, text: undefined })

const optional = <A>(valid: Arbitrary.Arbitrary<Written<A>>) =>
  oneOf<string, Written<A> | Written<undefined>>({ unset, valid })

/**
 * Every field where a test does not override it: set and valid, or unset where it may be. An address is one that a
 * credential may go to, so the fields are valid together however they are drawn.
 */
const fields = {
  NODE_ENV: optional(settings.NODE_ENV.valid),
  OTEL_EXPORTER_OTLP_ENDPOINT: settings.OTEL_EXPORTER_OTLP_ENDPOINT.valid,
  OTEL_EXPORTER_OTLP_HEADERS: optional(settings.OTEL_EXPORTER_OTLP_HEADERS.valid),
  OTEL_SDK_DISABLED: optional(settings.OTEL_SDK_DISABLED.valid),
  REDIS_PASSWORD: optional(settings.REDIS_PASSWORD.valid),
  REDIS_URL: settings.REDIS_URL.valid,
  // The pipeline reads these too, but they are no settings of the spec's, so it has no rules for them.
  BROWSER_TRACING_ENABLED: optional(asWritten(literals("false", "true"))),
  OTEL_RESOURCE_ATTRIBUTES: optional(asWritten(literals("service.instance.id=one", "team=a,service.instance.id=b"))),
  OTEL_SERVICE_NAME: asWritten(literals("pre-ets-frontend", "another service")),
  OTEL_SERVICE_VERSION: optional(asWritten(literals("1.2.3"))),
  TELEMETRY_EXPORT_TIMING: optional(asWritten(literals("batch", "immediate")))
}

export type Fields = typeof fields

/** A literal, `undefined` to leave the field unset, or an arbitrary of either or of a setting's written values. */
export type Override =
  | string
  | undefined
  | Arbitrary.Arbitrary<string | undefined>
  | Arbitrary.Arbitrary<Written<unknown>>

export type Overrides = { readonly [K in keyof Fields]?: Override }

export type GivenBy<Field> = Field extends Arbitrary.Arbitrary<Written<infer A>> ? A : never

/** Every field that says what it gives. One overridden with plain text does not: the test knows what it wrote. */
export type Given<O> = {
  readonly [
    K in keyof Fields as K extends keyof O ? O[K] extends Arbitrary.Arbitrary<Written<unknown>> ? K : never : K
  ]: K extends keyof O ? GivenBy<O[K]> : GivenBy<Fields[K]>
}

export interface Configuration<O> {
  readonly env: Readonly<Record<string, string>>
  readonly gives: Given<O>
}

type Field = Written<unknown> | { readonly text: string | undefined }

const plain = (text: string | undefined): Field => ({ text })

const field = (override: Override): Arbitrary.Arbitrary<Field> =>
  Arbitrary.isArbitrary(override)
    ? Arbitrary.map(
      override as Arbitrary.Arbitrary<Written<unknown> | string | undefined>,
      (value) => typeof value === "object" ? value : plain(value)
    )
    : Arbitrary.Constant(plain(override))

/**
 * A configuration whose every field is arbitrary and valid, but for the ones overridden. The others do not follow an
 * override: headers may be set beside an endpoint overridden with an unprotected one, so such a test overrides both.
 *
 * @internal
 */
export const configuration = <const O = unknown>(
  overrides?: O & Overrides & Readonly<Record<Exclude<keyof O, keyof Fields>, never>>
): Arbitrary.Arbitrary<Configuration<O>> => {
  const overridden = Object.entries(overrides ?? {}).map(([name, override]) => [name, field(override)] as const)
  const all: Readonly<Record<string, Arbitrary.Arbitrary<Field>>> = { ...fields, ...Object.fromEntries(overridden) }
  return Arbitrary.all(all).pipe(
    Arbitrary.map((drawn) => {
      const entries = Object.entries(drawn)
      return {
        env: Object.fromEntries(entries.flatMap(([name, { text }]) => text === undefined ? [] : [[name, text]])),
        gives: Object.fromEntries(entries.flatMap(([name, one]) => "gives" in one ? [[name, one.gives]] : []))
      } as Configuration<O>
    })
  )
}
