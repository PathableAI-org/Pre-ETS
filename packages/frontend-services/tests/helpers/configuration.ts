/**
 * Arbitrary whole environments for the startup pipeline, each beside what validating it must give.
 *
 * Every setting owner of docs/spec/startup has its own contribution here, valid or faulty by construction: the branch
 * that builds the text also says the outcome, so no second judge of written settings is needed. The spec lets no
 * setting's validity depend on another owner's, so an environment is one contribution of each owner, and its faults
 * are theirs together. A setting that depends on another is written in the same branch as the one it depends on.
 *
 * Each arbitrary covers what the spec and the pipeline agree on. Where the pipeline does not follow the spec yet, the
 * environments are in `pending`, with the spec's outcome.
 */
import { Arbitrary, Schema } from "effect"

import type { InvalidConfiguration, RedisURL } from "../../src/startup.ts"

import {
  badAddressArb,
  droppedPartsArb,
  protectedOriginArb,
  unprotectedOriginArb,
  type WrittenOrigin
} from "./addresses.ts"
import { joined, literals, oneOf } from "./arbitrary.ts"
import { badHeadersArb, headersArb, headersWithNonPairArb, headersWithUndecodablePairArb } from "./collector-headers.ts"

export type Fault = InvalidConfiguration["settings"][number]

/** The variables of the environment variable table that the pipeline reads. The others it reads are no settings. */
const settings = [
  "NODE_ENV",
  "OTEL_SDK_DISABLED",
  "OTEL_EXPORTER_OTLP_ENDPOINT",
  "OTEL_EXPORTER_OTLP_HEADERS",
  "REDIS_URL",
  "REDIS_PASSWORD"
] as const satisfies readonly Fault["setting"][]

/** The written settings. An unset one has no key. */
type Written = Readonly<Partial<Record<typeof settings[number], string>>>

interface Valid<A> {
  readonly env: Written
  readonly gives: A
}

interface Faulty {
  readonly env: Written
  readonly faults: readonly Fault[]
}

const invalid = (setting: Fault["setting"]): Fault => ({ problem: "Invalid", setting })
const missing = (setting: Fault["setting"]): Fault => ({ problem: "Missing", setting })

/** Writes the settings that have a text, and leaves out the unset ones. */
const write = (texts: { readonly [K in keyof Written]: string | undefined }): Written =>
  Object.fromEntries(Object.entries(texts).filter(([, text]) => text !== undefined))

const unset = Arbitrary.Constant(undefined)

const orUnset = (text: Arbitrary.Arbitrary<string>) => oneOf<string, string | undefined>({ unset, set: text })

/** One contribution's faulty environments, all naming the same faults. */
const faulty = (
  faults: readonly Fault[],
  texts: { readonly [K in keyof Written]: Arbitrary.Arbitrary<string | undefined> }
): Arbitrary.Arbitrary<Faulty> =>
  Arbitrary.all(texts).pipe(Arbitrary.map((written) => ({ env: write(written), faults })))

// Session store: docs/spec/startup/session_store.md

export interface GivenStore {
  readonly address: RedisURL
  readonly password: string | undefined
}

const redis = { plain: "redis", tls: "rediss" }

/** Any text, used exactly as given, whitespace included. */
const passwordArb = oneOf({
  usual: literals("secret", " secret", "secret ", " "),
  any: Arbitrary.schema(Schema.NonEmptyString)
})

const storeGiven = (origin: WrittenOrigin, password: string | undefined): GivenStore => ({
  address: { host: origin.host.host, port: origin.port, tls: origin.tls },
  password
})

const validStoreArb = Arbitrary.all([protectedOriginArb(redis), droppedPartsArb, orUnset(passwordArb)]).pipe(
  Arbitrary.map(([origin, dropped, password]): Valid<GivenStore> => ({
    env: write({ REDIS_PASSWORD: password, REDIS_URL: `${dropped.before}${origin.text}${dropped.after}` }),
    gives: storeGiven(origin, password)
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

/** SPEC-CONFIG-004: the password waits for a valid address, so the address is the only fault, whatever it holds. */
const faultyStoreArb = oneOf({
  missing: faulty([missing("REDIS_URL")], { REDIS_PASSWORD: orUnset(passwordArb) }),
  invalid: faulty([invalid("REDIS_URL")], { REDIS_PASSWORD: orUnset(passwordArb), REDIS_URL: badStoreAddressArb })
})

// Telemetry: docs/spec/startup/telemetry.md

export type GivenTelemetry = { readonly endpoint: string; readonly headers: Readonly<Record<string, string>> } | "off"

const http = { plain: "http", tls: "https" }

const switchOnArb = oneOf<string, string | undefined>({ unset, on: Arbitrary.Constant("false") })

const badSwitchArb = literals("maybe", "TRUE", "1", " true", "true ")

const badEndpointArb = oneOf({
  shared: badAddressArb(http),
  path: literals("/telemetry"),
  scheme: literals("redis://collector.example.test", "collector.example.test:4318")
})

const visibleTextArb = Arbitrary.schema(Schema.String.check(Schema.isPattern(/^[!-~]{1,12}$/)))

/** Headers with what they give. A repeated name takes its last value. */
const givenHeadersArb = Arbitrary.array(
  Arbitrary.all([
    literals("x-api-key", "x-team", "authorization"),
    oneOf({ usual: literals("k", "", "a b", "a,b", "Basic a+b/c=="), any: visibleTextArb })
  ]),
  { maxLength: 3, minLength: 1 }
).pipe(
  Arbitrary.map((pairs) => ({
    gives: Object.fromEntries(pairs),
    text: pairs.map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join(",")
  }))
)

/** Bad for a reason the pipeline refuses today. The rest of `badHeadersArb` is in `pending`. */
const refusedHeadersArb = oneOf({
  noPair: headersWithNonPairArb,
  undecodable: headersWithUndecodablePairArb,
  spaceAround: oneOf({
    after: joined(headersArb, literals(" ", "\t", "\u00a0")),
    before: joined(literals(" ", "\t", "\u00a0"), headersArb)
  })
})

/** Whatever the collector's settings hold where nothing reads them. */
const ignoredEndpointArb = oneOf<string, string | undefined>({
  unset,
  bad: badEndpointArb,
  good: protectedOriginArb(http).pipe(Arbitrary.map(({ text }) => text))
})
const ignoredHeadersArb = oneOf<string, string | undefined>({ unset, bad: badHeadersArb, good: headersArb })

const defaultPort = (tls: boolean) => tls ? 443 : 80

const endpointArb = (origin: Arbitrary.Arbitrary<WrittenOrigin>) =>
  Arbitrary.all([origin, literals("", "/otlp"), droppedPartsArb]).pipe(
    Arbitrary.map(([{ host, port, text, tls }, path, dropped]) => ({
      gives: `${tls ? "https" : "http"}://${host.canonical}${
        port === undefined || port === defaultPort(tls) ? "" : `:${port.toString()}`
      }${path || "/"}`,
      text: `${dropped.before}${text}${path}${dropped.after}`
    }))
  )

const noHeaders = Arbitrary.Constant({ gives: {}, text: undefined })

const telemetryOn = (
  origin: Arbitrary.Arbitrary<WrittenOrigin>,
  headers: Arbitrary.Arbitrary<{ readonly gives: Readonly<Record<string, string>>; readonly text: string | undefined }>
) =>
  Arbitrary.all([switchOnArb, endpointArb(origin), headers]).pipe(
    Arbitrary.map(([off, endpoint, written]): Valid<GivenTelemetry> => ({
      env: write({
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.text,
        OTEL_EXPORTER_OTLP_HEADERS: written.text,
        OTEL_SDK_DISABLED: off
      }),
      gives: { endpoint: endpoint.gives, headers: written.gives }
    }))
  )

const validTelemetryOnArb = oneOf({
  noHeaders: telemetryOn(protectedOriginArb(http), noHeaders),
  headers: telemetryOn(protectedOriginArb(http), givenHeadersArb),
  // SPEC-CONFIG-028 refuses an unprotected collector only the headers.
  unprotected: telemetryOn(unprotectedOriginArb(http), noHeaders)
})

/** SPEC-TELEMETRY-014, SPEC-CONFIG-003: with telemetry off the collector's settings are ignored. */
const telemetryOffArb = Arbitrary.all([ignoredEndpointArb, ignoredHeadersArb]).pipe(
  Arbitrary.map(([endpoint, headers]): Valid<GivenTelemetry> => ({
    env: write({
      OTEL_EXPORTER_OTLP_ENDPOINT: endpoint,
      OTEL_EXPORTER_OTLP_HEADERS: headers,
      OTEL_SDK_DISABLED: "true"
    }),
    gives: "off"
  }))
)

const validTelemetryArb = oneOf({ on: validTelemetryOnArb, off: telemetryOffArb })

const faultyTelemetryOnArb = oneOf({
  // SPEC-TELEMETRY-005; the headers wait for the endpoint here and below.
  endpointMissing: faulty([missing("OTEL_EXPORTER_OTLP_ENDPOINT")], {
    OTEL_EXPORTER_OTLP_HEADERS: ignoredHeadersArb,
    OTEL_SDK_DISABLED: switchOnArb
  }),
  endpointInvalid: faulty([invalid("OTEL_EXPORTER_OTLP_ENDPOINT")], {
    OTEL_EXPORTER_OTLP_ENDPOINT: badEndpointArb,
    OTEL_EXPORTER_OTLP_HEADERS: ignoredHeadersArb,
    OTEL_SDK_DISABLED: switchOnArb
  }),
  // SPEC-TELEMETRY-015, SPEC-TELEMETRY-016
  headersInvalid: faulty([invalid("OTEL_EXPORTER_OTLP_HEADERS")], {
    OTEL_EXPORTER_OTLP_ENDPOINT: protectedOriginArb(http).pipe(Arbitrary.map(({ text }) => text)),
    OTEL_EXPORTER_OTLP_HEADERS: refusedHeadersArb,
    OTEL_SDK_DISABLED: switchOnArb
  }),
  // SPEC-CONFIG-028, by the deployed environment's rule, which the pipeline applies to every start
  headersUnprotected: faulty([invalid("OTEL_EXPORTER_OTLP_HEADERS")], {
    OTEL_EXPORTER_OTLP_ENDPOINT: unprotectedOriginArb(http).pipe(Arbitrary.map(({ text }) => text)),
    OTEL_EXPORTER_OTLP_HEADERS: headersArb,
    OTEL_SDK_DISABLED: switchOnArb
  })
})

const faultyTelemetryArb = oneOf({
  on: faultyTelemetryOnArb,
  // SPEC-TELEMETRY-008: the collector's settings wait for the switch.
  switchInvalid: faulty([invalid("OTEL_SDK_DISABLED")], {
    OTEL_EXPORTER_OTLP_ENDPOINT: ignoredEndpointArb,
    OTEL_EXPORTER_OTLP_HEADERS: ignoredHeadersArb,
    OTEL_SDK_DISABLED: badSwitchArb
  })
})

// Logging: docs/spec/startup/logging.md

const validModeArb = orUnset(literals("production", "development", "test")).pipe(
  Arbitrary.map((mode): Valid<undefined> => ({ env: write({ NODE_ENV: mode }), gives: undefined }))
)

const badModeArb = faulty([invalid("NODE_ENV")], { NODE_ENV: literals("staging", "Production", " test") })

// Whole environments

/** Not a setting, but the pipeline still requires it with telemetry on. */
const provisional = { OTEL_SERVICE_NAME: "pre-ets-frontend" }

export interface ValidEnvironment {
  readonly env: Readonly<Record<string, string>>
  readonly store: GivenStore
  readonly telemetry: GivenTelemetry
}

export interface FaultyEnvironment {
  readonly env: Readonly<Record<string, string>>
  /** In no particular order: the spec gives none. */
  readonly faults: readonly Fault[]
}

/**
 * A whole environment that is valid, and what it gives.
 *
 * @internal
 */
export const validEnvironmentArb = Arbitrary.all([validStoreArb, validTelemetryArb, validModeArb]).pipe(
  Arbitrary.map(([store, telemetry, mode]): ValidEnvironment => ({
    env: { ...provisional, ...store.env, ...telemetry.env, ...mode.env },
    store: store.gives,
    telemetry: telemetry.gives
  }))
)

type AnyContribution = Arbitrary.Arbitrary<Faulty | Valid<unknown>>

const environment = (...contributions: readonly AnyContribution[]) =>
  Arbitrary.all(contributions).pipe(
    Arbitrary.map((parts): FaultyEnvironment => ({
      env: { ...provisional, ...Object.fromEntries(parts.flatMap(({ env }) => Object.entries(env))) },
      faults: parts.flatMap((part) => "faults" in part ? part.faults : [])
    }))
  )

const either = <A, B>(valid: Arbitrary.Arbitrary<A>, bad: Arbitrary.Arbitrary<B>) =>
  oneOf<string, A | B>({ valid, faulty: bad })

/**
 * SPEC-CONFIG-004: a whole environment with one fault or more, and every one of them. One owner's contribution is
 * always faulty and the others may be, so nothing is generated and thrown away.
 *
 * @internal
 */
export const faultyEnvironmentArb = oneOf({
  store: environment(faultyStoreArb, either(validTelemetryArb, faultyTelemetryArb), validModeArb),
  telemetry: environment(either(validStoreArb, faultyStoreArb), faultyTelemetryArb, validModeArb),
  // The pipeline judges the runtime mode only with telemetry on; see `pending`.
  mode: environment(
    either(validStoreArb, faultyStoreArb),
    either(validTelemetryOnArb, faultyTelemetryOnArb),
    badModeArb
  )
})

/** Writes an empty value for some of the settings an environment leaves unset, always one at least. */
const withEmptySettings = <A extends { readonly env: Readonly<Record<string, string>> }>(
  self: Arbitrary.Arbitrary<A>
) =>
  Arbitrary.all([self, Arbitrary.array(Arbitrary.schema(Schema.Literals(settings)), { maxLength: 4, minLength: 1 })])
    .pipe(
      Arbitrary.map(([environment, names]) => ({
        ...environment,
        env: { ...Object.fromEntries(names.map((name) => [name, ""])), ...environment.env }
      })),
      Arbitrary.filter(({ env }) => Object.values(env).includes(""))
    )

/**
 * Environments whose outcome the spec decides and the pipeline does not reach yet, by the claim it waits for. When the
 * pipeline follows a claim, its entry moves into the contributions above.
 *
 * @internal
 */
export const pending = {
  /** SPEC-CONFIG-004: the runtime mode is judged in every environment. */
  modeWithTelemetryOff: environment(validStoreArb, telemetryOffArb, badModeArb),
  /** SPEC-CONFIG-023: an empty setting is an unset one, so writing one changes no outcome. */
  emptyInFaulty: withEmptySettings(faultyEnvironmentArb),
  emptyInValid: withEmptySettings(validEnvironmentArb),
  /** SPEC-TELEMETRY-016: a header's name or value holds a character it cannot. */
  headerCharacters: environment(
    validStoreArb,
    faulty([invalid("OTEL_EXPORTER_OTLP_HEADERS")], {
      OTEL_EXPORTER_OTLP_ENDPOINT: Arbitrary.Constant("https://collector.example.test"),
      OTEL_EXPORTER_OTLP_HEADERS: badHeadersArb
    }),
    validModeArb
  ),
  /** SPEC-CONFIG-027: in a deployed environment the address itself is at fault, with a password or without one. */
  unprotectedStore: environment(
    faulty([invalid("REDIS_URL")], {
      REDIS_PASSWORD: orUnset(passwordArb),
      REDIS_URL: unprotectedOriginArb(redis).pipe(Arbitrary.map(({ text }) => text))
    }),
    validTelemetryArb,
    validModeArb
  )
}
