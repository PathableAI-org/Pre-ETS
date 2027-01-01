import { describe, expect, it } from "@effect/vitest"
import { Arbitrary, Effect, Record, Redacted, Result, Schema, Struct } from "effect"

import { type EnvironmentRecord, InvalidConfiguration } from "../../src/startup.ts"
import { literals, oneOf } from "../helpers/arbitrary.ts"
import {
  configuration,
  type Fault,
  faultsBesideTelemetry,
  faultsWithTelemetryOff,
  settings
} from "../helpers/configuration.ts"
import { validated } from "../helpers/startup.ts"

const invalid = (setting: Fault["setting"]): Fault => ({ problem: "Invalid", setting })
const missing = (setting: Fault["setting"]): Fault => ({ problem: "Missing", setting })

/** The whole failure, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(validated(env))
  expect(failure).toStrictEqual(new InvalidConfiguration({ settings: [first, ...others] }))
})

/**
 * That a setting is among those at fault. The spec lets a start tell the error of any one of them. This relies on the
 * pipeline's own rule that one validation names every setting it finds at fault at once, which the tests of
 * settings at fault beside valid telemetry settings hold.
 */
const expectFaultAmong = Effect.fnUntraced(function*(env: EnvironmentRecord, fault: Fault) {
  const result = yield* Effect.result(validated(env))
  expect(Result.isFailure(result) ? result.failure.settings : []).toContainEqual(fault)
})

/** Every runtime mode but `development`, which alone says the environment is a local development one. */
const deployed = oneOf<string, string | undefined>({
  unset: Arbitrary.Constant(undefined),
  empty: Arbitrary.Constant(""),
  set: literals("production", "test")
})

/**
 * Every variable the pipeline reads, and whether docs/spec/system/start.md lists it under "The environment variables".
 * One that it does not list is no setting in the spec's sense, so no claim speaks of it.
 */
const listed = {
  REDIS_URL: true,
  REDIS_PASSWORD: true,
  OTEL_SDK_DISABLED: true,
  OTEL_EXPORTER_OTLP_ENDPOINT: true,
  OTEL_EXPORTER_OTLP_HEADERS: true,
  BROWSER_TRACING_ENABLED: false,
  OTEL_SERVICE_VERSION: false,
  TELEMETRY_EXPORT_TIMING: false,
  NODE_ENV: true
} satisfies Record<Fault["setting"], boolean>

const variables = Struct.keys(listed)

/** The whole result, with the password unwrapped, since two `Redacted` values compare equal whatever they hold. */
const judged = (env: EnvironmentRecord) =>
  Effect.result(validated(env)).pipe(
    Effect.map(Result.map(({ browserTracing, redis, telemetry }) => ({
      browserTracing,
      redis: { ...redis, password: redis.password && Redacted.value(redis.password) },
      telemetry
    })))
  )

/**
 * Addresses with TLS or a loopback host, and unprotected ones. Where an unprotected one would make the configuration
 * invalid, `configuration` draws local development.
 */
const anyAddress = {
  OTEL_EXPORTER_OTLP_ENDPOINT: oneOf({
    valid: settings.OTEL_EXPORTER_OTLP_ENDPOINT.valid,
    unprotected: settings.OTEL_EXPORTER_OTLP_ENDPOINT.unprotected
  }),
  REDIS_URL: oneOf({ valid: settings.REDIS_URL.valid, unprotected: settings.REDIS_URL.unprotected })
}

/** A configuration, and up to two more variables to leave empty, since an operator may leave several blank. */
const withOtherEmpty = Arbitrary.all([
  configuration(anyAddress),
  Arbitrary.array(literals(...variables), { maxLength: 2 })
])

const expectEmptyAsUnset = Effect.fnUntraced(function*(env: EnvironmentRecord, empty: readonly string[]) {
  const unset = Record.filter(env, (_, name) => !empty.includes(name))
  expect(yield* judged({ ...unset, ...Object.fromEntries(empty.map((name) => [name, ""])) }))
    .toStrictEqual(yield* judged(unset))
})

describe("A configuration", () => {
  it.effect.prop(
    "SPEC-CONFIG-029, SPEC-CONFIG-030, SPEC-START-019, SPEC-START-020, SPEC-START-025, SPEC-TELEMETRY-006: gives what every valid setting holds",
    [configuration(anyAddress)],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { redis, telemetry } = yield* validated(env)
      expect({ ...redis, password: redis.password && Redacted.value(redis.password) }).toStrictEqual({
        address: gives.REDIS_URL,
        password: gives.REDIS_PASSWORD
      })
      expect(telemetry.disabled ? "off" : { endpoint: telemetry.endpoint.href, headers: telemetry.headers })
        .toStrictEqual(
          gives.OTEL_SDK_DISABLED === "true"
            ? "off"
            : { endpoint: gives.OTEL_EXPORTER_OTLP_ENDPOINT, headers: gives.OTEL_EXPORTER_OTLP_HEADERS ?? {} }
        )
    })
  )

  it.effect.prop(
    "SPEC-START-025: is judged the same beside a variable the pipeline does not read",
    [configuration()],
    Effect.fnUntraced(function*([{ env }]) {
      expect(yield* judged({ ...env, PATH: "/usr/bin" })).toStrictEqual(yield* judged(env))
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid runtime mode with telemetry off",
    [configuration({ NODE_ENV: settings.NODE_ENV.invalid, OTEL_SDK_DISABLED: "true" })],
    ([{ env }]) => expectFaults(env, invalid("NODE_ENV"))
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid runtime mode with telemetry on",
    [configuration({ NODE_ENV: settings.NODE_ENV.invalid, OTEL_SDK_DISABLED: "false" })],
    ([{ env }]) => expectFaults(env, invalid("NODE_ENV"))
  )

  it.effect.prop(
    "SPEC-START-025, SPEC-TELEMETRY-019: is judged the same whatever OTEL_SERVICE_NAME holds",
    [
      configuration({
        OTEL_SERVICE_NAME: oneOf<string, string | undefined>({
          unset: Arbitrary.Constant(undefined),
          empty: Arbitrary.Constant(""),
          any: Arbitrary.schema(Schema.String)
        })
      })
    ],
    Effect.fnUntraced(function*([{ env }]) {
      const result = yield* judged(env)
      expect(result).toStrictEqual(yield* judged({ ...env, OTEL_SERVICE_NAME: "pre-ets-frontend" }))
      expect(Result.isSuccess(result)).toBe(true)
    })
  )

  it.effect.prop(
    "SPEC-START-025: is judged the same whatever OTEL_RESOURCE_ATTRIBUTES holds",
    [
      // Telemetry and browser tracing are on, since only their settings could hold anything from the attributes.
      configuration({
        BROWSER_TRACING_ENABLED: "true",
        OTEL_RESOURCE_ATTRIBUTES: undefined,
        OTEL_SDK_DISABLED: "false"
      }),
      oneOf({
        usual: literals("service.instance.id=one", "team=a,service.instance.id=b", "service.version=1.2.3"),
        any: Arbitrary.schema(Schema.String)
      })
    ],
    Effect.fnUntraced(function*([{ env }, attributes]) {
      const result = yield* judged({ ...env, OTEL_RESOURCE_ATTRIBUTES: attributes })
      expect(result).toStrictEqual(yield* judged(env))
      expect(Result.isSuccess(result)).toBe(true)
    })
  )
})

// An operator corrects what the error names, so it names every one at once, always in the order of `settingNames`.
describe("Settings at fault beside valid telemetry settings", () => {
  it.effect.prop(
    "are all named at once, in a fixed order, with telemetry on",
    [faultsBesideTelemetry],
    ([{ env, faults }]) => expectFaults(env, ...faults)
  )

  it.effect.prop(
    "are all named at once, in a fixed order, with telemetry off, which ignores the settings it does not use",
    [faultsWithTelemetryOff],
    ([{ env, faults }]) => expectFaults(env, ...faults)
  )
})

describe("An empty variable", () => {
  for (const variable of variables.filter((name) => listed[name])) {
    it.effect.prop(
      `SPEC-CONFIG-023: gives the same result as an unset one for ${variable}`,
      [withOtherEmpty],
      ([[{ env }, others]]) => expectEmptyAsUnset(env, [variable, ...others])
    )
  }

  for (const variable of variables.filter((name) => !listed[name])) {
    it.effect.prop(
      `gives the same result as an unset one for ${variable}`,
      [withOtherEmpty],
      ([[{ env }, others]]) => expectEmptyAsUnset(env, [variable, ...others])
    )
  }

  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-CONFIG-023: is named as missing where it is the session store address, whatever the password",
    [configuration({ REDIS_URL: "" })],
    ([{ env }]) => expectFaults(env, missing("REDIS_URL"))
  )

  it.effect.prop(
    "SPEC-CONFIG-023: gives no password where it is the session store password",
    [configuration({ REDIS_PASSWORD: "" })],
    Effect.fnUntraced(function*([{ env }]) {
      const { redis } = yield* validated(env)
      expect(redis.password).toBeUndefined()
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-023, SPEC-TELEMETRY-008: leaves telemetry on where it is the telemetry switch",
    [configuration({ OTEL_SDK_DISABLED: "" })],
    Effect.fnUntraced(function*([{ env }]) {
      const { telemetry } = yield* validated(env)
      expect(telemetry.disabled).toBe(false)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-023, SPEC-TELEMETRY-005: is named as missing where it is the collector endpoint, with telemetry on",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: "",
        OTEL_SDK_DISABLED: oneOf<string, string | undefined>({
          unset: Arbitrary.Constant(undefined),
          set: literals("false")
        })
      })
    ],
    ([{ env }]) => expectFaults(env, missing("OTEL_EXPORTER_OTLP_ENDPOINT"))
  )

  it.effect.prop(
    "SPEC-CONFIG-023, SPEC-TELEMETRY-006: gives no headers where it is the collector headers",
    [configuration({ OTEL_EXPORTER_OTLP_HEADERS: "", OTEL_SDK_DISABLED: "false" })],
    Effect.fnUntraced(function*([{ env }]) {
      const { telemetry } = yield* validated(env)
      expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual({})
    })
  )

  it.effect.prop(
    "leaves browser tracing off where it is the browser tracing switch",
    [configuration({ BROWSER_TRACING_ENABLED: "", OTEL_SDK_DISABLED: "false" })],
    Effect.fnUntraced(function*([{ env }]) {
      const { browserTracing, telemetry } = yield* validated(env)
      expect(telemetry.disabled).toBe(false)
      expect(browserTracing).toBeUndefined()
    })
  )
})

describe("The session store settings", () => {
  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-CONFIG-026: names an invalid address alone, whatever the password",
    [configuration({ REDIS_URL: settings.REDIS_URL.invalid })],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL"))
  )

  it.effect.prop(
    "SPEC-CONFIG-029: takes an unprotected address in local development without a password",
    [configuration({ REDIS_PASSWORD: undefined, REDIS_URL: settings.REDIS_URL.unprotected })],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { redis } = yield* validated(env)
      expect(redis.address).toStrictEqual(gives.REDIS_URL)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-CONFIG-026, SPEC-CONFIG-029: names an invalid unprotected address in local development too",
    [
      configuration({
        NODE_ENV: "development",
        REDIS_URL: settings.REDIS_URL.invalidUnprotected
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL"))
  )

  it.effect.prop(
    "SPEC-CONFIG-029: takes an unprotected address in local development with a password",
    [configuration({ REDIS_PASSWORD: settings.REDIS_PASSWORD.valid, REDIS_URL: settings.REDIS_URL.unprotected })],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { redis } = yield* validated(env)
      expect(redis.address).toStrictEqual(gives.REDIS_URL)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: names an unprotected address in a deployed environment, with a password or without one",
    [configuration({ NODE_ENV: deployed, REDIS_URL: settings.REDIS_URL.unprotected })],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL")),
    { arbitrary: { runs: 500 } }
  )

  it.effect.prop(
    "SPEC-CONFIG-027, SPEC-CONFIG-031: names an unprotected address beside an invalid runtime mode",
    [configuration({ NODE_ENV: settings.NODE_ENV.invalid, REDIS_URL: settings.REDIS_URL.unprotected })],
    ([{ env }]) => expectFaultAmong(env, invalid("REDIS_URL"))
  )
})

describe("The telemetry settings", () => {
  const { OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_EXPORTER_OTLP_HEADERS: headers } = settings

  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-CONFIG-024, SPEC-TELEMETRY-012, SPEC-TELEMETRY-018: names an invalid endpoint alone, whatever the headers",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.invalid,
        OTEL_EXPORTER_OTLP_HEADERS: oneOf<string, string | undefined>({
          unset: Arbitrary.Constant(undefined),
          bad: headers.invalid
        }),
        OTEL_SDK_DISABLED: "false"
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_ENDPOINT"))
  )

  it.effect.prop(
    "SPEC-TELEMETRY-005: names a missing endpoint alone",
    [configuration({ OTEL_EXPORTER_OTLP_ENDPOINT: undefined, OTEL_SDK_DISABLED: "false" })],
    ([{ env }]) => expectFaults(env, missing("OTEL_EXPORTER_OTLP_ENDPOINT"))
  )

  it.effect.prop(
    "SPEC-TELEMETRY-006: gives an unprotected endpoint in a deployed environment, where no headers may go to it",
    [
      configuration({
        NODE_ENV: deployed,
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.unprotected,
        OTEL_SDK_DISABLED: "false"
      })
    ],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { telemetry } = yield* validated(env)
      expect(!telemetry.disabled && telemetry.endpoint.href).toBe(gives.OTEL_EXPORTER_OTLP_ENDPOINT)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-028, SPEC-CONFIG-031: names valid headers beside an unprotected endpoint in a deployed environment",
    [
      configuration({
        NODE_ENV: deployed,
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.unprotected,
        OTEL_EXPORTER_OTLP_HEADERS: headers.valid,
        OTEL_SDK_DISABLED: "false"
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS"))
  )

  it.effect.prop(
    "SPEC-CONFIG-031: names valid headers beside an unprotected endpoint and an invalid runtime mode",
    [
      configuration({
        NODE_ENV: settings.NODE_ENV.invalid,
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.unprotected,
        OTEL_EXPORTER_OTLP_HEADERS: headers.valid,
        OTEL_SDK_DISABLED: "false"
      })
    ],
    ([{ env }]) => expectFaultAmong(env, invalid("OTEL_EXPORTER_OTLP_HEADERS"))
  )

  it.effect.prop(
    "SPEC-CONFIG-030, SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: names invalid headers beside an unprotected endpoint in local development too",
    [
      configuration({
        NODE_ENV: "development",
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.unprotected,
        OTEL_EXPORTER_OTLP_HEADERS: literals("=k", "not pairs", "x-api-key=a%2", "x-api-key=k "),
        OTEL_SDK_DISABLED: "false"
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS"))
  )

  it.effect.prop(
    "SPEC-CONFIG-030: takes headers beside an unprotected endpoint in local development",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.unprotected,
        OTEL_EXPORTER_OTLP_HEADERS: headers.valid,
        OTEL_SDK_DISABLED: "false"
      })
    ],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { telemetry } = yield* validated(env)
      expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual(gives.OTEL_EXPORTER_OTLP_HEADERS)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-TELEMETRY-016: names headers with whitespace at either end",
    [configuration({ OTEL_EXPORTER_OTLP_HEADERS: headers.outerSpace, OTEL_SDK_DISABLED: "false" })],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS"))
  )

  // Waits for a pipeline that refuses every name and value a header cannot carry. Remove only the mark once it does.
  it.effect.prop(
    "SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: names invalid headers",
    [configuration({ OTEL_EXPORTER_OTLP_HEADERS: headers.invalid, OTEL_SDK_DISABLED: "false" })],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS")),
    // The headers can be wrong in dozens of ways, and one of them alone comes up in few runs.
    { arbitrary: { runs: 5000 }, fails: true, timeout: 20_000 }
  )

  it.effect.prop(
    "SPEC-START-020, SPEC-TELEMETRY-014: ignores the collector's settings with telemetry off",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.invalid,
        OTEL_EXPORTER_OTLP_HEADERS: headers.invalid,
        OTEL_SDK_DISABLED: "true"
      })
    ],
    Effect.fnUntraced(function*([{ env }]) {
      const { telemetry } = yield* validated(env)
      expect(telemetry).toStrictEqual({ disabled: true })
    })
  )

  it.effect.prop(
    "SPEC-START-020, SPEC-TELEMETRY-014: takes a missing endpoint with telemetry off",
    [configuration({ OTEL_EXPORTER_OTLP_ENDPOINT: undefined })],
    Effect.fnUntraced(function*([{ env }]) {
      const { telemetry } = yield* validated(env)
      expect(telemetry).toStrictEqual({ disabled: true })
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-004, SPEC-TELEMETRY-008: names an invalid switch alone, whatever the collector's settings",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint.invalid,
        OTEL_EXPORTER_OTLP_HEADERS: headers.invalid,
        OTEL_SDK_DISABLED: settings.OTEL_SDK_DISABLED.invalid
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_SDK_DISABLED"))
  )
})
