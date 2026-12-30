/**
 * Arbitrary configurations for the startup pipeline, asked for by the state of the settings a test is about:
 *
 * ```ts
 * configuration({ REDIS_URL: "invalid", REDIS_PASSWORD: ["unset", "valid"] })
 * ```
 *
 * Only the settings named are generated. Every other one keeps its value in `usual`, so a run spends nothing on it and
 * a failure does not show a random value that means nothing. The test itself says what the configuration must give.
 *
 * The states restate the value rules of docs/spec/startup, not what the pipeline does. A state that depends on another
 * setting is named for its own part of the rule: an `unprotected` address is one that a credential may not go to.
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

/** A setting as an operator writes it, beside what it gives. `text` is `undefined` when it is unset. */
interface Written<A> {
  readonly gives: A
  readonly text: string | undefined
}

/** Text that gives nothing, since it is refused. */
const refused = Arbitrary.map((text: string): Written<undefined> => ({ gives: undefined, text }))

/** Text used exactly as given. */
const asWritten = Arbitrary.map((text: string): Written<string> => ({ gives: text, text }))

/** The states every setting has. SPEC-CONFIG-023: an empty one gives what an unset one does. */
const absent = {
  empty: Arbitrary.Constant<Written<undefined>>({ gives: undefined, text: "" }),
  unset: Arbitrary.Constant<Written<undefined>>({ gives: undefined, text: undefined })
}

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
 * Each setting's states. A setting that takes any text has no `invalid`, so asking for it does not compile. Where few
 * values are valid, a few near misses are enough of the invalid ones.
 */
const settings = {
  NODE_ENV: {
    ...absent,
    invalid: refused(literals("staging", "Production", " test")),
    valid: asWritten(literals("production", "development", "test"))
  },
  OTEL_EXPORTER_OTLP_ENDPOINT: {
    ...absent,
    invalid: refused(badEndpointArb),
    /** SPEC-CONFIG-028: valid, and in a deployed environment no headers may go to it. */
    unprotected: collectorEndpoint(unprotectedOriginArb(http)),
    /** Valid with headers or without them. */
    valid: collectorEndpoint(protectedOriginArb(http))
  },
  OTEL_EXPORTER_OTLP_HEADERS: {
    ...absent,
    /** SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: any mistake. */
    invalid: refused(badHeadersArb),
    /** SPEC-TELEMETRY-015 */
    notPairs: refused(headersWithNonPairArb),
    /** SPEC-TELEMETRY-016: an empty name, or malformed percent-encoding. */
    undecodable: refused(headersWithUndecodablePairArb),
    valid: headersArb
  },
  OTEL_SDK_DISABLED: {
    ...absent,
    invalid: refused(literals("maybe", "TRUE", "1", " true", "true ")),
    off: asWritten(literals("true")),
    on: asWritten(literals("false"))
  },
  REDIS_PASSWORD: { ...absent, valid: asWritten(passwordArb) },
  REDIS_URL: {
    ...absent,
    invalid: refused(badStoreAddressArb),
    /** SPEC-CONFIG-027: invalid in a deployed environment. */
    unprotected: storeAddress(unprotectedOriginArb(redis)),
    valid: storeAddress(protectedOriginArb(redis))
  }
}

type Settings = typeof settings

/** The settings a test does not name. What is not here is unset. The service name is no setting of the spec's. */
const usual = {
  OTEL_EXPORTER_OTLP_ENDPOINT: "https://collector.example.test",
  OTEL_SERVICE_NAME: "pre-ets-frontend",
  REDIS_URL: "rediss://store.example.test"
}

/** One state for each setting named, or several, each as likely as the others and the simplest first. */
type States = { readonly [K in keyof Settings]?: keyof Settings[K] | readonly (keyof Settings[K])[] }

type StateOf<Choice> = Choice extends readonly (infer State)[] ? State : Choice

type GivenBy<S, State> = State extends keyof S ? S[State] extends Arbitrary.Arbitrary<Written<infer A>> ? A : never
  : never

export interface Configuration<S extends States> {
  readonly env: Readonly<Record<string, string>>
  /** What each setting named gives, `undefined` for one that is unset or invalid. */
  readonly gives: { readonly [K in keyof S]: K extends keyof Settings ? GivenBy<Settings[K], StateOf<S[K]>> : never }
}

const inState = (setting: string, choice: string | readonly string[]): Arbitrary.Arbitrary<Written<unknown>> => {
  const states: Readonly<Record<string, Readonly<Record<string, Arbitrary.Arbitrary<Written<unknown>>>>>> = settings
  const names = typeof choice === "string" ? [choice] : choice
  return oneOf(Object.fromEntries(names.flatMap((name) => {
    const state = states[setting]?.[name]
    return state === undefined ? [] : [[name, state]]
  })))
}

/**
 * A configuration with the settings named in the states given, and every other setting at its usual value.
 *
 * @internal
 */
export const configuration = <const S extends States>(states: S): Arbitrary.Arbitrary<Configuration<S>> =>
  Arbitrary.all(
    Object.fromEntries(Object.entries(states).map(([setting, choice]) => [setting, inState(setting, choice)]))
  ).pipe(
    Arbitrary.map((written) => {
      const texts: Readonly<Record<string, string | undefined>> = {
        ...usual,
        ...Object.fromEntries(Object.entries(written).map(([setting, { text }]) => [setting, text]))
      }
      const env = Object.entries(texts).filter(([, text]) => text !== undefined)
      return {
        env: Object.fromEntries(env),
        gives: Object.fromEntries(Object.entries(written).map(([setting, { gives }]) => [setting, gives]))
      } as Configuration<S>
    })
  )
