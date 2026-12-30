import { describe, expect, it } from "@effect/vitest"
import { Arbitrary, Effect, Redacted } from "effect"

import { type EnvironmentRecord, InvalidConfiguration, validateConfiguration } from "../../src/startup.ts"
import { literals, oneOf } from "../helpers/arbitrary.ts"
import { configuration, settings } from "../helpers/configuration.ts"

type Fault = InvalidConfiguration["settings"][number]

const invalid = (setting: Fault["setting"]): Fault => ({ problem: "Invalid", setting })
const missing = (setting: Fault["setting"]): Fault => ({ problem: "Missing", setting })

/** The whole failure, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(validateConfiguration(env))
  expect(failure).toStrictEqual(new InvalidConfiguration({ settings: [first, ...others] }))
})

/** Every runtime mode but `development`, which alone says the environment is a local development one. */
const deployed = oneOf<string, string | undefined>({
  unset: Arbitrary.Constant(undefined),
  set: literals("production", "test")
})

describe("A configuration", () => {
  it.effect.prop(
    "SPEC-START-019, SPEC-START-020, SPEC-START-025, SPEC-TELEMETRY-006: gives what every valid setting holds",
    [configuration()],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { redis, telemetry } = yield* validateConfiguration(env)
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

  // Waits for a pipeline that judges the runtime mode in every configuration. Remove only the mark once it does.
  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid runtime mode with telemetry off",
    [configuration({ NODE_ENV: settings.NODE_ENV.invalid, OTEL_SDK_DISABLED: "true" })],
    ([{ env }]) => expectFaults(env, invalid("NODE_ENV")),
    { fails: true }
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
      const { redis } = yield* validateConfiguration(env)
      expect(redis.address).toStrictEqual(gives.REDIS_URL)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-024, SPEC-CONFIG-026, SPEC-CONFIG-029: names an invalid address in local development, unprotected or not",
    [
      configuration({
        NODE_ENV: "development",
        REDIS_URL: oneOf({ protected: settings.REDIS_URL.invalid, unprotected: settings.REDIS_URL.invalidUnprotected })
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL"))
  )

  // These two wait for a pipeline that judges the address by the environment (#1011). Remove only the mark then.
  it.effect.prop(
    "SPEC-CONFIG-029: takes an unprotected address in local development with a password",
    [configuration({ REDIS_PASSWORD: settings.REDIS_PASSWORD.valid, REDIS_URL: settings.REDIS_URL.unprotected })],
    Effect.fnUntraced(function*([{ env, gives }]) {
      const { redis } = yield* validateConfiguration(env)
      expect(redis.address).toStrictEqual(gives.REDIS_URL)
    }),
    { fails: true }
  )

  it.effect.prop(
    "SPEC-CONFIG-027: names an unprotected address in a deployed environment, with a password or without one",
    [configuration({ NODE_ENV: deployed, REDIS_URL: settings.REDIS_URL.unprotected })],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL")),
    { arbitrary: { runs: 500 }, fails: true }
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
      const { telemetry } = yield* validateConfiguration(env)
      expect(!telemetry.disabled && telemetry.endpoint.href).toBe(gives.OTEL_EXPORTER_OTLP_ENDPOINT)
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-028: names valid headers beside an unprotected endpoint in a deployed environment",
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

  // Waits for a pipeline that judges the headers by the environment (#1011). Remove only the mark then.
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
      const { telemetry } = yield* validateConfiguration(env)
      expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual(gives.OTEL_EXPORTER_OTLP_HEADERS)
    }),
    { fails: true }
  )

  it.effect.prop(
    "SPEC-TELEMETRY-016: names headers with whitespace at either end",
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
      const { telemetry } = yield* validateConfiguration(env)
      expect(telemetry).toStrictEqual({ disabled: true })
    })
  )

  it.effect.prop(
    "SPEC-START-020, SPEC-TELEMETRY-014: takes a missing endpoint with telemetry off",
    [configuration({ OTEL_EXPORTER_OTLP_ENDPOINT: undefined })],
    Effect.fnUntraced(function*([{ env }]) {
      const { telemetry } = yield* validateConfiguration(env)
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
