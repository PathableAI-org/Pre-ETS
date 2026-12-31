/**
 * Arbitrary configurations for the startup pipeline. Every field of `configuration()` is arbitrary and valid. A test
 * overrides the fields it is about, each with a literal or with an arbitrary, and the others stay valid beside them, so
 * what it overrides is what decides the outcome:
 *
 * ```ts
 * configuration({ OTEL_SDK_DISABLED: "false", OTEL_EXPORTER_OTLP_ENDPOINT: settings.OTEL_EXPORTER_OTLP_ENDPOINT.invalid })
 * ```
 *
 * The arbitraries restate the value rules of docs/spec/startup, not what the pipeline does. The claim IDs name the spec
 * claims whose rules an arbitrary restates: when such a rule changes, so does the arbitrary, and the other way round.
 * SPEC-CONFIG-004 stands for a value rule that has no claim of its own.
 */
import { Arbitrary, Schema } from "effect"

import type { RedisURL } from "../../src/startup.ts"

import {
  badAddressArb,
  droppedPartsArb,
  protectedOriginArb,
  type Schemes,
  unprotectedOriginArb,
  type WrittenOrigin
} from "./addresses.ts"
import { literals, oneOf } from "./arbitrary.ts"
import { badHeadersArb, headersWithOuterSpaceArb } from "./collector-headers.ts"

/** Valid text as an operator writes it, beside what it gives. */
export interface Written<A> {
  readonly gives: A
  readonly text: string | undefined
}

/** Text used exactly as given. */
const asWritten = Arbitrary.map((text: string): Written<string> => ({ gives: text, text }))

// Session store: docs/spec/startup/session_store.md

const redis = { plain: "redis", tls: "rediss" }

/** SPEC-CONFIG-004, SPEC-CONFIG-026: a scheme, a host and perhaps a port, and nothing else that is not empty. */
const storeAddress = (origin: Arbitrary.Arbitrary<WrittenOrigin>) =>
  Arbitrary.all([origin, droppedPartsArb]).pipe(
    Arbitrary.map(([{ host, port, text, tls }, dropped]): Written<RedisURL> => ({
      gives: { host: host.host, port, tls },
      text: `${dropped.before}${text}${dropped.after}`
    }))
  )

/** SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-CONFIG-026: an address with a mistake, whatever the environment. */
const badStoreAddressArb = oneOf({
  shared: badAddressArb(redis),
  // SPEC-CONFIG-026: only a session store's address refuses a path.
  path: Arbitrary.all([protectedOriginArb(redis), literals("/", "/0")]).pipe(
    Arbitrary.map(([origin, path]) => `${origin.text}${path}`)
  ),
  // SPEC-CONFIG-004: a port is from 1 to 65535.
  portZero: literals("rediss://store.example.test:0"),
  // SPEC-CONFIG-026
  scheme: literals("tcp://store.example.test", "http://store.example.test", "https://store.example.test")
})

/**
 * SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-CONFIG-026: an address that is unencrypted to another machine and has a part or
 * a port no address may have, so it is invalid in every environment.
 */
const badUnprotectedStoreAddressArb = Arbitrary.all([
  unprotectedOriginArb(redis),
  oneOf({
    ending: literals("/0", "/", "?db=1", "#a", ":0").pipe(Arbitrary.map((ending) => ({ credential: "", ending }))),
    credential: literals("user:secret@", "user@", ":secret@").pipe(
      Arbitrary.map((credential) => ({ credential, ending: "" }))
    )
  })
]).pipe(
  Arbitrary.map(([{ text }, { credential, ending }]) => `${text.replace("://", `://${credential}`)}${ending}`)
)

/** SPEC-CONFIG-004: any text is a valid password, whitespace included. An empty one is unset, by SPEC-CONFIG-023. */
const passwordArb = oneOf({
  usual: literals("secret", " secret", "secret ", " "),
  any: Arbitrary.schema(Schema.NonEmptyString)
})

// Telemetry: docs/spec/startup/telemetry.md

const http = { plain: "http", tls: "https" }

const defaultPort = (tls: boolean) => tls ? 443 : 80

/** SPEC-TELEMETRY-012, SPEC-TELEMETRY-018: an `http` or `https` URL with a host, and perhaps a port and a path. */
const collectorEndpoint = (origin: Arbitrary.Arbitrary<WrittenOrigin>) =>
  Arbitrary.all([origin, literals("", "/otlp"), droppedPartsArb]).pipe(
    Arbitrary.map(([{ host, port, text, tls }, path, dropped]): Written<string> => ({
      gives: `${tls ? "https" : "http"}://${host.canonical}${
        port === undefined || port === defaultPort(tls) ? "" : `:${port.toString()}`
      }${path || "/"}`,
      text: `${dropped.before}${text}${path}${dropped.after}`
    }))
  )

/** SPEC-CONFIG-024, SPEC-TELEMETRY-012, SPEC-TELEMETRY-018: an endpoint with a mistake. */
const badEndpointArb = oneOf({
  shared: badAddressArb(http),
  // SPEC-TELEMETRY-012
  path: literals("/telemetry"),
  // SPEC-TELEMETRY-018
  scheme: literals("redis://collector.example.test", "collector.example.test:4318")
})

const visibleTextArb = Arbitrary.schema(Schema.String.check(Schema.isPattern(/^[!-~]{1,12}$/)))

/**
 * SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: one `name=value` pair or more, percent-encoded. SPEC-TELEMETRY-006: what they
 * give, where a repeated name takes its last value. `collector-headers.ts` has a wider range of valid headers, without
 * what they give.
 */
const givenHeadersArb = Arbitrary.array(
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
    /** SPEC-CONFIG-004, SPEC-CONFIG-031: near misses of `development` among them, which never give its rules. */
    invalid: literals(
      "staging",
      "prod",
      "Production",
      " test",
      "production ",
      "Development",
      " development",
      "development ",
      " ",
      "Test",
      "PRODUCTION",
      "null"
    ),
    /** SPEC-CONFIG-004 */
    valid: asWritten(literals("production", "development", "test"))
  },
  OTEL_EXPORTER_OTLP_ENDPOINT: {
    /** SPEC-CONFIG-024, SPEC-TELEMETRY-012, SPEC-TELEMETRY-018 */
    invalid: badEndpointArb,
    /** SPEC-CONFIG-028, SPEC-CONFIG-030: headers may go to it in a local development environment only. */
    unprotected: collectorEndpoint(unprotectedOriginArb(http)),
    /** SPEC-CONFIG-028, SPEC-TELEMETRY-012, SPEC-TELEMETRY-018: valid with headers or without them. */
    valid: collectorEndpoint(protectedOriginArb(http))
  },
  OTEL_EXPORTER_OTLP_HEADERS: {
    /** SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: any mistake. */
    invalid: badHeadersArb,
    /** SPEC-TELEMETRY-016: whitespace at either end, and no other mistake. */
    outerSpace: headersWithOuterSpaceArb,
    /** SPEC-TELEMETRY-006, SPEC-TELEMETRY-015, SPEC-TELEMETRY-016 */
    valid: givenHeadersArb
  },
  OTEL_SDK_DISABLED: {
    /** SPEC-CONFIG-004, SPEC-TELEMETRY-008: neither on nor off. */
    invalid: literals("maybe", "TRUE", "1", " true", "true "),
    /** SPEC-TELEMETRY-008: `true` turns telemetry off. */
    valid: asWritten(literals("false", "true"))
  },
  REDIS_PASSWORD: {
    /** SPEC-CONFIG-004 */
    valid: asWritten(passwordArb)
  },
  REDIS_URL: {
    /** SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-CONFIG-026 */
    invalid: badStoreAddressArb,
    /** SPEC-CONFIG-024, SPEC-CONFIG-026: invalid in a local development environment too. */
    invalidUnprotected: badUnprotectedStoreAddressArb,
    /** SPEC-CONFIG-027, SPEC-CONFIG-029: valid in a local development environment only. */
    unprotected: storeAddress(unprotectedOriginArb(redis)),
    /** SPEC-CONFIG-026, SPEC-CONFIG-027: valid in every environment. */
    valid: storeAddress(protectedOriginArb(redis))
  }
}

/** A field left out, which is valid for an optional one. */
const unset = Arbitrary.Constant<Written<undefined>>({ gives: undefined, text: undefined })

const optional = <A>(valid: Arbitrary.Arbitrary<Written<A>>) =>
  oneOf<string, Written<A> | Written<undefined>>({ unset, valid })

/**
 * SPEC-CONFIG-004: every field where a test does not override it, set and valid, or unset where it may be. An address
 * is one that a credential may go to, so the fields are valid together however they are drawn.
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
  OTEL_SERVICE_VERSION: optional(asWritten(literals("1.2.3"))),
  TELEMETRY_EXPORT_TIMING: optional(asWritten(literals("batch", "immediate"))),
  // The pipeline ignores these two. They are drawn so that a test can override them.
  OTEL_RESOURCE_ATTRIBUTES: optional(asWritten(literals("service.instance.id=one", "team=a,service.instance.id=b"))),
  OTEL_SERVICE_NAME: optional(asWritten(literals("pre-ets-frontend", "another service")))
}

/** Every field of a configuration, by the name of its variable. */
export type Fields = typeof fields

/** A literal, `undefined` to leave the field unset, or an arbitrary of either or of a setting's written values. */
export type Override =
  | string
  | undefined
  | Arbitrary.Arbitrary<string | undefined>
  | Arbitrary.Arbitrary<Written<unknown>>

/** The fields a test is about. A field that is left out is drawn; one that is `undefined` is unset. */
export type Overrides = { readonly [K in keyof Fields]?: Override }

/** What a field's arbitrary gives beside its text. */
export type GivenBy<Field> = Field extends Arbitrary.Arbitrary<Written<infer A>> ? A : never

/** Every field that says what it gives. One overridden with plain text does not: the test knows what it wrote. */
export type Given<O> = {
  readonly [
    K in keyof Fields as K extends keyof O ? O[K] extends Arbitrary.Arbitrary<Written<unknown>> ? K : never : K
  ]: K extends keyof O ? GivenBy<O[K]> : GivenBy<Fields[K]>
}

/** An environment as an operator writes it, beside what its fields give. */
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

const namesLoopback =
  /^[^:]+:\/\/(?:localhost|127(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}|\[::1\])(?::\d*)?(?:[/?#]|$)/

/**
 * Whether an address has the scheme that asks for no TLS and does not plainly name a loopback host. It only decides
 * what is drawn beside an override, never what a test expects. A loopback host in a spelling it does not know counts as
 * another machine, which is safe: what is valid beside that is valid beside a loopback host too.
 */
const isUnprotected = (address: string | undefined, { plain: scheme }: Schemes) => {
  const text = (address ?? "").trim().toLowerCase()
  return text.startsWith(`${scheme}://`) && !namesLoopback.test(text)
}

type Drawn = Readonly<Record<string, Field>>

const development = { NODE_ENV: { gives: "development", text: "development" } }
const noHeaders = { OTEL_EXPORTER_OTLP_HEADERS: { gives: undefined, text: undefined } }
const telemetryOff = { OTEL_SDK_DISABLED: { gives: "true", text: "true" } }

/**
 * What an override can make invalid, and the changes to another field that make it valid again, the first choice first.
 * SPEC-CONFIG-031: only `NODE_ENV` set to `development` says that the environment is a local development one.
 */
const rules: readonly {
  readonly isBroken: (text: (name: keyof Fields) => string | undefined) => boolean
  readonly repairs: readonly Drawn[]
}[] = [
  {
    // SPEC-TELEMETRY-005, and SPEC-CONFIG-023 for an empty endpoint
    isBroken: (text) => !text("OTEL_EXPORTER_OTLP_ENDPOINT") && text("OTEL_SDK_DISABLED") !== "true",
    repairs: [telemetryOff]
  },
  {
    // SPEC-CONFIG-027, SPEC-CONFIG-029
    isBroken: (text) => isUnprotected(text("REDIS_URL"), redis) && text("NODE_ENV") !== "development",
    repairs: [development]
  },
  {
    // SPEC-CONFIG-028, SPEC-CONFIG-030, and SPEC-TELEMETRY-014 for telemetry off
    isBroken: (text) =>
      isUnprotected(text("OTEL_EXPORTER_OTLP_ENDPOINT"), http) && Boolean(text("OTEL_EXPORTER_OTLP_HEADERS")) &&
      text("OTEL_SDK_DISABLED") !== "true" && text("NODE_ENV") !== "development",
    repairs: [development, noHeaders, telemetryOff]
  }
]

/**
 * Changes the fields that are not overridden to ones that are valid beside those that are. Where every field a rule
 * could change is overridden, the test asked for an invalid configuration and gets it. It runs after every field is
 * drawn, so that a failure still shrinks each field on its own.
 */
const beside = (overrides: Overrides, drawn: Drawn): Drawn =>
  rules.reduce((fields, { isBroken, repairs }) => {
    const repair = repairs.find((change) => Object.keys(change).every((name) => !Object.hasOwn(overrides, name)))
    return isBroken((name) => fields[name]?.text) ? { ...fields, ...repair } : fields
  }, drawn)

/**
 * A configuration whose every field is arbitrary and valid, but for the ones overridden. The others follow the
 * overrides:
 *
 * - SPEC-CONFIG-027, SPEC-CONFIG-029: beside an unencrypted session store address on another machine, `NODE_ENV` is
 *   `development`.
 * - SPEC-CONFIG-028, SPEC-CONFIG-030: beside an unencrypted collector endpoint on another machine, `NODE_ENV` is
 *   `development`, or no headers are set, or telemetry is off, whichever of these is not overridden first.
 * - SPEC-TELEMETRY-005: without a collector endpoint, telemetry is off.
 *
 * A test of an invalid combination overrides every field that could change to make it valid.
 *
 * No address drawn here is itself unencrypted to another machine, so that it stays valid where a test sets `NODE_ENV`.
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
      const entries = Object.entries(beside(overrides ?? {}, drawn))
      return {
        env: Object.fromEntries(entries.flatMap(([name, { text }]) => text === undefined ? [] : [[name, text]])),
        gives: Object.fromEntries(entries.flatMap(([name, one]) => "gives" in one ? [[name, one.gives]] : []))
      } as Configuration<O>
    })
  )
}
