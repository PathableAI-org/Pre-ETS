import { describe, expect, it } from "@effect/vitest"
import { Effect, Redacted } from "effect"

import { type EnvironmentRecord, InvalidConfiguration, validateConfiguration } from "../../src/startup.ts"
import { configuration } from "../helpers/configuration.ts"

type Fault = InvalidConfiguration["settings"][number]

const invalid = (setting: Fault["setting"]): Fault => ({ problem: "Invalid", setting })
const missing = (setting: Fault["setting"]): Fault => ({ problem: "Missing", setting })

/** The whole failure, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(validateConfiguration(env))
  expect(failure).toStrictEqual(new InvalidConfiguration({ settings: [first, ...others] }))
})

const givenStore = (env: EnvironmentRecord) =>
  Effect.map(validateConfiguration(env), ({ redis: { address, password } }) => ({
    address,
    password: password === undefined ? undefined : Redacted.value(password)
  }))

const givenTelemetry = (env: EnvironmentRecord) =>
  Effect.map(
    validateConfiguration(env),
    ({ telemetry }) => telemetry.disabled ? "off" : { endpoint: telemetry.endpoint.href, headers: telemetry.headers }
  )

describe("The session store settings", () => {
  it.effect.prop(
    "SPEC-CONFIG-004: gives a valid address, and the password exactly as written",
    [configuration({ REDIS_PASSWORD: ["unset", "valid"], REDIS_URL: "valid" })],
    Effect.fnUntraced(function*([{ env, gives }]) {
      expect(yield* givenStore(env)).toStrictEqual({ address: gives.REDIS_URL, password: gives.REDIS_PASSWORD })
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid address alone, whatever the password",
    [configuration({ REDIS_PASSWORD: ["unset", "valid"], REDIS_URL: "invalid" })],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL"))
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names a missing address alone, whatever the password",
    [configuration({ REDIS_PASSWORD: ["unset", "valid"], REDIS_URL: "unset" })],
    ([{ env }]) => expectFaults(env, missing("REDIS_URL"))
  )

  // Waits for a pipeline that judges the address by the environment. Remove only the mark once it does.
  it.effect.prop(
    "SPEC-CONFIG-027: names an unprotected address, with a password or without one",
    [configuration({ REDIS_PASSWORD: ["unset", "valid"], REDIS_URL: "unprotected" })],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL")),
    { fails: true }
  )
})

describe("The telemetry settings", () => {
  it.effect.prop(
    "SPEC-TELEMETRY-006: gives a valid endpoint and the headers set",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: "valid",
        OTEL_EXPORTER_OTLP_HEADERS: ["unset", "valid"],
        OTEL_SDK_DISABLED: ["unset", "on"]
      })
    ],
    Effect.fnUntraced(function*([{ env, gives }]) {
      expect(yield* givenTelemetry(env)).toStrictEqual({
        endpoint: gives.OTEL_EXPORTER_OTLP_ENDPOINT,
        headers: gives.OTEL_EXPORTER_OTLP_HEADERS ?? {}
      })
    })
  )

  it.effect.prop(
    "SPEC-TELEMETRY-006: gives an unprotected endpoint when no headers are set",
    [configuration({ OTEL_EXPORTER_OTLP_ENDPOINT: "unprotected" })],
    Effect.fnUntraced(function*([{ env, gives }]) {
      expect(yield* givenTelemetry(env)).toStrictEqual({ endpoint: gives.OTEL_EXPORTER_OTLP_ENDPOINT, headers: {} })
    })
  )

  it.effect.prop(
    "SPEC-CONFIG-028: names valid headers beside an unprotected endpoint",
    [configuration({ OTEL_EXPORTER_OTLP_ENDPOINT: "unprotected", OTEL_EXPORTER_OTLP_HEADERS: "valid" })],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS"))
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid endpoint alone, whatever the headers",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: "invalid",
        OTEL_EXPORTER_OTLP_HEADERS: ["unset", "valid", "invalid"]
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_ENDPOINT"))
  )

  it.effect.prop(
    "SPEC-TELEMETRY-014: ignores the collector's settings with telemetry off",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: ["unset", "invalid", "unprotected"],
        OTEL_EXPORTER_OTLP_HEADERS: ["unset", "valid", "invalid"],
        OTEL_SDK_DISABLED: "off"
      })
    ],
    Effect.fnUntraced(function*([{ env }]) {
      expect(yield* givenTelemetry(env)).toBe("off")
    })
  )

  it.effect.prop(
    "SPEC-TELEMETRY-008: names an invalid switch alone, whatever the collector's settings",
    [
      configuration({
        OTEL_EXPORTER_OTLP_ENDPOINT: ["unset", "invalid"],
        OTEL_EXPORTER_OTLP_HEADERS: ["unset", "invalid"],
        OTEL_SDK_DISABLED: "invalid"
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("OTEL_SDK_DISABLED"))
  )

  // Waits for a pipeline that refuses every name and value a header cannot carry. Remove only the mark once it does.
  it.effect.prop(
    "SPEC-TELEMETRY-016: names invalid headers",
    [configuration({ OTEL_EXPORTER_OTLP_HEADERS: "invalid" })],
    ([{ env }]) => expectFaults(env, invalid("OTEL_EXPORTER_OTLP_HEADERS")),
    { fails: true }
  )
})

describe("Several settings", () => {
  it.effect.prop(
    "SPEC-CONFIG-004: names every setting at fault, whoever owns it",
    [
      configuration({
        NODE_ENV: "invalid",
        OTEL_EXPORTER_OTLP_HEADERS: ["notPairs", "undecodable"],
        REDIS_URL: "invalid"
      })
    ],
    ([{ env }]) => expectFaults(env, invalid("REDIS_URL"), invalid("OTEL_EXPORTER_OTLP_HEADERS"), invalid("NODE_ENV"))
  )

  // Waits for a pipeline that judges the runtime mode in every configuration. Remove only the mark once it does.
  it.effect.prop(
    "SPEC-CONFIG-004: names an invalid runtime mode with telemetry off",
    [configuration({ NODE_ENV: "invalid", OTEL_SDK_DISABLED: "off" })],
    ([{ env }]) => expectFaults(env, invalid("NODE_ENV")),
    { fails: true }
  )
})
