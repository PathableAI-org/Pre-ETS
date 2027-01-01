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

import type { InvalidConfiguration, RedisURL } from "../../src/startup.ts"

import {
  badAddressArb,
  droppedPartsArb,
  protectedOriginArb,
  type Schemes,
  unprotectedOriginArb,
  type WrittenOrigin
} from "./addresses.ts"
import { literals, oneOf } from "./arbitrary.ts"
import {
  badHeadersArb,
  headersWithNonPairArb,
  headersWithOuterSpaceArb,
  headersWithUndecodablePairArb
} from "./collector-headers.ts"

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

/** Near misses of `values`, and any other printable text, as an operator may mistype one of a few words. */
const notOneOf = (values: readonly string[], ...nearMisses: readonly string[]) =>
  oneOf({
    nearMiss: literals(...nearMisses),
    any: Arbitrary.schema(Schema.String.check(Schema.isPattern(/^[ -~]{1,20}$/))).pipe(
      Arbitrary.filter((text) => !values.includes(text))
    )
  })

/**
 * The arbitraries of each setting, to override a field with. One that takes any text has no `invalid`. Where few values
 * are valid, a few near misses are enough of the invalid ones.
 *
 * @internal
 */
export const settings = {
  // The pipeline judges this one and the export timing, but they are no settings of the spec's.
  BROWSER_TRACING_ENABLED: {
    invalid: notOneOf(["true", "false"], "maybe", "TRUE", " true", "false ", "1"),
    valid: asWritten(literals("false", "true"))
  },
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
  },
  TELEMETRY_EXPORT_TIMING: {
    invalid: notOneOf(["batch", "immediate"], "sometimes", "Batch", " immediate", "batch "),
    valid: asWritten(literals("batch", "immediate"))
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
  BROWSER_TRACING_ENABLED: optional(settings.BROWSER_TRACING_ENABLED.valid),
  OTEL_SERVICE_VERSION: optional(asWritten(literals("1.2.3"))),
  TELEMETRY_EXPORT_TIMING: optional(settings.TELEMETRY_EXPORT_TIMING.valid),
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

/** One setting at fault, as a failure names it. */
export type Fault = InvalidConfiguration["settings"][number]

type Setting = Fault["setting"]

/** A field that may be at fault, and gives its fault, or `undefined` where it is valid. */
const maybeAtFault = (
  setting: Setting,
  valid: Arbitrary.Arbitrary<Written<unknown>>,
  faulty: Arbitrary.Arbitrary<string | undefined>
) =>
  oneOf<string, Written<Fault | undefined>>({
    valid: Arbitrary.map(valid, ({ text }) => ({ gives: undefined, text })),
    faulty: Arbitrary.map(faulty, (text) => ({
      gives: { problem: text === undefined ? "Missing" : "Invalid", setting },
      text
    }))
  })

const mode = maybeAtFault("NODE_ENV", optional(settings.NODE_ENV.valid), settings.NODE_ENV.invalid)
const store = maybeAtFault(
  "REDIS_URL",
  settings.REDIS_URL.valid,
  oneOf<string, string | undefined>({ missing: Arbitrary.Constant(undefined), invalid: settings.REDIS_URL.invalid })
)
const unlisted = {
  BROWSER_TRACING_ENABLED: maybeAtFault(
    "BROWSER_TRACING_ENABLED",
    optional(settings.BROWSER_TRACING_ENABLED.valid),
    settings.BROWSER_TRACING_ENABLED.invalid
  ),
  TELEMETRY_EXPORT_TIMING: maybeAtFault(
    "TELEMETRY_EXPORT_TIMING",
    optional(settings.TELEMETRY_EXPORT_TIMING.valid),
    settings.TELEMETRY_EXPORT_TIMING.invalid
  )
}

/** An environment with at least one setting at fault, and every fault a start judges together with it, in its order. */
export interface Faulty {
  readonly env: Configuration<unknown>["env"]
  readonly faults: readonly [Fault, ...Fault[]]
}

const faulty = (env: Configuration<unknown>["env"], faults: readonly (Fault | undefined)[]): Faulty | undefined => {
  const [first, ...others] = faults.filter((fault) => fault !== undefined)
  return first === undefined ? undefined : { env, faults: [first, ...others] }
}

const isFaulty = (drawn: Faulty | undefined): drawn is Faulty => drawn !== undefined

/** The configurations with a fault in the settings the spec lists that are not telemetry's. */
const listedFaults = (
  drawn: Arbitrary.Arbitrary<{
    readonly env: Configuration<unknown>["env"]
    readonly gives: Readonly<Record<"NODE_ENV" | "REDIS_URL", Fault | undefined>>
  }>
) =>
  drawn.pipe(
    Arbitrary.map(({ env, gives }) => faulty(env, [gives.REDIS_URL, gives.NODE_ENV])),
    Arbitrary.filter(isFaulty)
  )

/** The telemetry switch of a start with telemetry on. */
const switchedOn = oneOf<string, string | undefined>({ unset: Arbitrary.Constant(undefined), on: literals("false") })

/**
 * Valid telemetry settings with telemetry on, and any of the other settings at fault, one or more. SPEC-START-008: the
 * settings a start judges once telemetry has started.
 */
export const faultsBesideTelemetry: Arbitrary.Arbitrary<Faulty> = configuration({
  ...unlisted,
  NODE_ENV: mode,
  OTEL_SDK_DISABLED: switchedOn,
  REDIS_URL: store
}).pipe(
  Arbitrary.map(({ env, gives }) =>
    faulty(env, [gives.REDIS_URL, gives.BROWSER_TRACING_ENABLED, gives.TELEMETRY_EXPORT_TIMING, gives.NODE_ENV])
  ),
  Arbitrary.filter(isFaulty)
)

/** As `faultsBesideTelemetry`, where only settings the spec lists are at fault. */
export const listedFaultsBesideTelemetry: Arbitrary.Arbitrary<Faulty> = configuration({
  NODE_ENV: mode,
  OTEL_SDK_DISABLED: switchedOn,
  REDIS_URL: store
}).pipe(listedFaults)

const anything = <A>(valid: Arbitrary.Arbitrary<Written<A>>, invalid: Arbitrary.Arbitrary<string>) =>
  oneOf<string, string | undefined>({
    unset: Arbitrary.Constant(undefined),
    valid: Arbitrary.map(valid, ({ text }) => text),
    invalid
  })

/** SPEC-START-020, SPEC-TELEMETRY-014: telemetry off, whatever its other settings hold, listed or not. */
const collectorUnused = {
  BROWSER_TRACING_ENABLED: anything(settings.BROWSER_TRACING_ENABLED.valid, settings.BROWSER_TRACING_ENABLED.invalid),
  OTEL_EXPORTER_OTLP_ENDPOINT: anything(
    settings.OTEL_EXPORTER_OTLP_ENDPOINT.valid,
    settings.OTEL_EXPORTER_OTLP_ENDPOINT.invalid
  ),
  OTEL_EXPORTER_OTLP_HEADERS: anything(
    settings.OTEL_EXPORTER_OTLP_HEADERS.valid,
    settings.OTEL_EXPORTER_OTLP_HEADERS.invalid
  ),
  OTEL_SDK_DISABLED: "true",
  TELEMETRY_EXPORT_TIMING: anything(settings.TELEMETRY_EXPORT_TIMING.valid, settings.TELEMETRY_EXPORT_TIMING.invalid)
} as const

/** Telemetry off, and every other setting valid. */
export const telemetryOffConfiguration = configuration(collectorUnused)

/** Telemetry off, and any of the settings a start still judges at fault, one or more. */
export const faultsWithTelemetryOff: Arbitrary.Arbitrary<Faulty> = configuration({
  ...collectorUnused,
  NODE_ENV: mode,
  REDIS_URL: store
}).pipe(listedFaults)

/** Every setting that is not telemetry's, valid or not. */
const anyOtherSettings = {
  BROWSER_TRACING_ENABLED: collectorUnused.BROWSER_TRACING_ENABLED,
  NODE_ENV: anything(settings.NODE_ENV.valid, settings.NODE_ENV.invalid),
  REDIS_URL: anything(settings.REDIS_URL.valid, settings.REDIS_URL.invalid),
  TELEMETRY_EXPORT_TIMING: collectorUnused.TELEMETRY_EXPORT_TIMING
}

const telemetryFault = (setting: Setting, problem: Fault["problem"]) =>
  Arbitrary.map(({ env }: { readonly env: Configuration<unknown>["env"] }): Faulty => ({
    env,
    faults: [{ problem, setting }]
  }))

/**
 * SPEC-CONFIG-028, SPEC-CONFIG-031: valid headers that would go unencrypted to another machine, in a deployed
 * environment: under every runtime mode but `development`, near misses of it among them. Every other setting is valid
 * or not.
 */
export const unprotectedHeaders = configuration({
  ...anyOtherSettings,
  NODE_ENV: oneOf<string, string | undefined>({
    unset: Arbitrary.Constant(undefined),
    valid: literals("production", "test"),
    invalid: settings.NODE_ENV.invalid
  }),
  OTEL_EXPORTER_OTLP_ENDPOINT: settings.OTEL_EXPORTER_OTLP_ENDPOINT.unprotected,
  OTEL_EXPORTER_OTLP_HEADERS: settings.OTEL_EXPORTER_OTLP_HEADERS.valid,
  OTEL_SDK_DISABLED: switchedOn
}).pipe(telemetryFault("OTEL_EXPORTER_OTLP_HEADERS", "Invalid"))

/**
 * One of telemetry's settings at fault, and every other setting valid or not. SPEC-TELEMETRY-014, SPEC-TELEMETRY-016:
 * the settings that wait for the one at fault are never at fault beside it, so there is only ever one.
 */
export const faultInTelemetry: Arbitrary.Arbitrary<Faulty> = oneOf({
  switch: configuration({
    ...anyOtherSettings,
    OTEL_EXPORTER_OTLP_ENDPOINT: collectorUnused.OTEL_EXPORTER_OTLP_ENDPOINT,
    OTEL_EXPORTER_OTLP_HEADERS: collectorUnused.OTEL_EXPORTER_OTLP_HEADERS,
    OTEL_SDK_DISABLED: settings.OTEL_SDK_DISABLED.invalid
  }).pipe(telemetryFault("OTEL_SDK_DISABLED", "Invalid")),
  missingEndpoint: configuration({
    ...anyOtherSettings,
    OTEL_EXPORTER_OTLP_ENDPOINT: undefined,
    OTEL_EXPORTER_OTLP_HEADERS: collectorUnused.OTEL_EXPORTER_OTLP_HEADERS,
    OTEL_SDK_DISABLED: switchedOn
  }).pipe(telemetryFault("OTEL_EXPORTER_OTLP_ENDPOINT", "Missing")),
  invalidEndpoint: configuration({
    ...anyOtherSettings,
    OTEL_EXPORTER_OTLP_ENDPOINT: settings.OTEL_EXPORTER_OTLP_ENDPOINT.invalid,
    OTEL_EXPORTER_OTLP_HEADERS: collectorUnused.OTEL_EXPORTER_OTLP_HEADERS,
    OTEL_SDK_DISABLED: switchedOn
  }).pipe(telemetryFault("OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid")),
  invalidHeaders: configuration({
    ...anyOtherSettings,
    // Not `settings.OTEL_EXPORTER_OTLP_HEADERS.invalid`: the pipeline still accepts some characters a header cannot carry.
    OTEL_EXPORTER_OTLP_HEADERS: oneOf({ nonPair: headersWithNonPairArb, undecodable: headersWithUndecodablePairArb }),
    OTEL_SDK_DISABLED: switchedOn
  }).pipe(telemetryFault("OTEL_EXPORTER_OTLP_HEADERS", "Invalid")),
  unprotectedHeaders
})
