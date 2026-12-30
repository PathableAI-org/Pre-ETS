import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { it as fastCheck } from "@fast-check/vitest"
import { Effect, Result } from "effect"

import type { OtelSettings } from "../../src/config.ts"
import {
  type EnvironmentRecord,
  InvalidConfiguration,
  type TelemetrySettings,
  validateConfiguration
} from "../../src/startup.ts"
import { headersWithNonPairArb, headersWithUndecodablePairArb } from "../helpers/collector-headers.ts"
import { boundaryHost, isLoopbackByRule, writtenHost } from "../helpers/hosts.ts"

const endpoint = "https://collector.example.test"
const storeUrl = "rediss://store.example.test"

const base = { OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_SERVICE_NAME: "pre-ets-frontend", REDIS_URL: storeUrl }

type Setting = InvalidConfiguration["settings"][number]["setting"]
type Named = readonly [Setting, "Invalid" | "Missing"]

const named = ([setting, problem]: Named) => ({ problem, setting })

/** The whole failure, so that a field holding a value would not compare equal. */
const expectNamed = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Named, ...others: readonly Named[]) {
  const failure = yield* Effect.flip(validateConfiguration(env))
  expect(failure).toStrictEqual(new InvalidConfiguration({ settings: [named(first), ...others.map(named)] }))
})

describe("The telemetry settings", () => {
  it("are what the telemetry layer takes", () => {
    expectTypeOf<TelemetrySettings>().toExtend<OtelSettings>()
  })

  describe("telemetry switch", () => {
    for (const value of [undefined, "false"]) {
      it.effect(`SPEC-TELEMETRY-006, SPEC-TELEMETRY-008: leaves telemetry on when the switch is ${value ?? "unset"}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_SDK_DISABLED: value })
          // The other enabled settings are not decided by the spec, so each decided part is checked on its own.
          expect(telemetry.disabled).toBe(false)
          expect(!telemetry.disabled && telemetry.endpoint.href).toBe(new URL(endpoint).href)
          expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual({})
        }))
    }

    for (const mode of ["development", "production", "test"]) {
      it.effect(`SPEC-TELEMETRY-008: leaves telemetry on with the switch unset and NODE_ENV ${mode}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, NODE_ENV: mode })
          expect(telemetry.disabled).toBe(false)
        }))
    }

    for (
      const [url, headers] of [
        [endpoint, "not pairs"],
        // With telemetry on, a deployed environment refuses headers over http:// to another machine.
        ["http://collector.example.test", "x-api-key=k"]
      ] as const
    ) {
      it.effect(`SPEC-START-020, SPEC-TELEMETRY-014: ignores the headers ${headers} beside ${url} when telemetry is off`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({
            ...base,
            OTEL_EXPORTER_OTLP_ENDPOINT: url,
            OTEL_EXPORTER_OTLP_HEADERS: headers,
            OTEL_SDK_DISABLED: "true"
          })
          expect(telemetry).toStrictEqual({ disabled: true })
        }))
    }

    it.effect("SPEC-START-020, SPEC-TELEMETRY-014: takes telemetry off with no collector endpoint set", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({ OTEL_SDK_DISABLED: "true", REDIS_URL: storeUrl })
        expect(telemetry).toStrictEqual({ disabled: true })
      }))

    it.effect("SPEC-START-020, SPEC-TELEMETRY-014: ignores the collector's settings when telemetry is off", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({
          OTEL_EXPORTER_OTLP_ENDPOINT: "collector.example.test:4318",
          OTEL_EXPORTER_OTLP_HEADERS: "",
          OTEL_SDK_DISABLED: "true",
          REDIS_URL: storeUrl
        })
        expect(telemetry).toStrictEqual({ disabled: true })
      }))

    for (const value of ["TRUE", "maybe", "1", "yes"]) {
      it.effect(
        `SPEC-CONFIG-004, SPEC-TELEMETRY-005, SPEC-TELEMETRY-008: names the switch ${
          JSON.stringify(value)
        } and not the unset endpoint`,
        () => expectNamed({ OTEL_SDK_DISABLED: value, REDIS_URL: storeUrl }, ["OTEL_SDK_DISABLED", "Invalid"])
      )
    }

    // Today's behaviour, which the spec contradicts: an empty setting counts as unset. Issue #1010 changes it.
    it.effect(
      "names an empty switch and not the unset endpoint",
      () => expectNamed({ OTEL_SDK_DISABLED: "", REDIS_URL: storeUrl }, ["OTEL_SDK_DISABLED", "Invalid"])
    )
  })

  describe("collector endpoint", () => {
    for (
      const [url, given] of [
        ["https://collector.example.test", "https://collector.example.test/"],
        ["https://collector.example.test/otlp", "https://collector.example.test/otlp"],
        [" https://collector.example.test", "https://collector.example.test/"],
        ["https://collector.example.test?#", "https://collector.example.test/"]
      ] as const
    ) {
      it.effect(`SPEC-TELEMETRY-006: gives the collector endpoint ${JSON.stringify(url)} as ${given}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url })
          expect(!telemetry.disabled && telemetry.endpoint.href).toBe(given)
        }))
    }

    for (
      const url of [
        "collector.example.test:4318",
        "/v1/traces",
        "https://",
        "not a url"
      ]
    ) {
      it.effect(
        `SPEC-TELEMETRY-012: names a collector endpoint that is no absolute URL with a host, ${JSON.stringify(url)}`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url }, ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"])
      )
    }

    for (
      const url of [
        "ftp://collector.example.test",
        "https://collector.example.test?x=1",
        "https://collector.example.test#top"
      ]
    ) {
      it.effect(
        `SPEC-TELEMETRY-018: names a collector endpoint with another scheme, a query or a fragment, ${
          JSON.stringify(url)
        }`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url }, ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"])
      )
    }

    for (
      const url of [
        "https://user:secret@collector.example.test",
        "https://user@collector.example.test",
        "https://:secret@collector.example.test"
      ]
    ) {
      it.effect(
        `SPEC-CONFIG-024: names a collector endpoint with a user name or password, ${JSON.stringify(url)}`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url }, ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"])
      )
    }

    // Today's behaviour, which the spec contradicts: an empty setting counts as unset. Issue #1010 changes it.
    it.effect(
      "names an empty collector endpoint as invalid",
      () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: "" }, ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"])
    )

    it.effect(
      "SPEC-TELEMETRY-005: names a missing collector endpoint when telemetry is on",
      () =>
        expectNamed(
          { OTEL_SERVICE_NAME: "pre-ets-frontend", REDIS_URL: storeUrl },
          ["OTEL_EXPORTER_OTLP_ENDPOINT", "Missing"]
        )
    )
  })

  describe("collector headers", () => {
    for (
      const [written, expected] of [
        ["x-api-key=k,x-team=7", { "x-api-key": "k", "x-team": "7" }],
        ["x-api-key=a%20b,x-team=7", { "x-api-key": "a b", "x-team": "7" }],
        ["Authorization=Basic a+b/c==,x-note=a%2Cb", { Authorization: "Basic a+b/c==", "x-note": "a,b" }]
      ] as const
    ) {
      it.effect(`SPEC-TELEMETRY-006: reads the collector headers ${written}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written })
          expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual(expected)
        }))
    }

    it.effect("SPEC-TELEMETRY-006: gives a repeated collector header the value of its last pair", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({
          ...base,
          OTEL_EXPORTER_OTLP_HEADERS: "x-team=1,x-team=2"
        })
        expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual({ "x-team": "2" })
      }))

    it.effect(
      "SPEC-TELEMETRY-015: names collector headers that are not name and value pairs",
      () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: "not pairs" }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
    )

    for (const written of ["=k", "x-api-key=k "]) {
      it.effect(
        `SPEC-TELEMETRY-016: names invalid collector headers ${JSON.stringify(written)}`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
      )
    }

    it.effect.prop(
      "SPEC-TELEMETRY-015: names collector headers with one pair that is no name and value pair",
      [headersWithNonPairArb],
      ([written]) =>
        expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
    )

    it.effect.prop(
      "SPEC-TELEMETRY-016: names collector headers with one pair that has an empty name or malformed percent-encoding",
      [headersWithUndecodablePairArb],
      ([written]) =>
        expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
    )

    it.effect(
      "SPEC-TELEMETRY-015, SPEC-TELEMETRY-016: names collector headers that are a lone comma",
      () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: "," }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
    )

    // Today's behaviour, which the spec contradicts: an empty setting counts as unset. Issue #1010 changes it.
    it.effect(
      "names empty collector headers as invalid",
      () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: "" }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
    )
  })

  const plainEndpoint = boundaryHost.chain((host) =>
    writtenHost(host).map((written) => ({ host, url: `http://${written}:4318` }))
  )

  // The pipeline applies the deployed environment's rule for headers to every start, here and in the address tests
  // below. Local development will take them for any host.
  fastCheck.prop([plainEndpoint])(
    "SPEC-CONFIG-028: takes headers over http:// exactly for a loopback host",
    ({ host, url }) => {
      const env = { ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url, OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k" }
      const headers = Result.map(
        Effect.runSync(Effect.result(validateConfiguration(env))),
        ({ telemetry }) => telemetry.disabled ? undefined : telemetry.headers
      )
      expect(headers).toStrictEqual(
        isLoopbackByRule(host)
          ? Result.succeed({ "x-api-key": "k" })
          : Result.fail(
            new InvalidConfiguration({ settings: [{ problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_HEADERS" }] })
          )
      )
    }
  )

  for (const address of ["10.0.0.5", "172.16.0.1", "192.168.0.1", "0.0.0.0"]) {
    it.effect(`SPEC-CONFIG-028: refuses headers over http:// to ${address}, which is no loopback host`, () =>
      expectNamed(
        { ...base, OTEL_EXPORTER_OTLP_ENDPOINT: `http://${address}:4318`, OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k" },
        ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"]
      ))
  }

  it.effect(
    "SPEC-CONFIG-004: names an unknown runtime mode when telemetry is on",
    () => expectNamed({ ...base, NODE_ENV: "staging" }, ["NODE_ENV", "Invalid"])
  )

  describe("browser tracing switch (provisional)", () => {
    it.effect("turns browser tracing on when the switch is true", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({ ...base, BROWSER_TRACING_ENABLED: "true" })
        expect(!telemetry.disabled && telemetry.browserTracing !== undefined).toBe(true)
      }))

    for (const value of ["", "maybe", " true"]) {
      it.effect(
        `names the browser tracing switch ${JSON.stringify(value)}`,
        () => expectNamed({ ...base, BROWSER_TRACING_ENABLED: value }, ["BROWSER_TRACING_ENABLED", "Invalid"])
      )
    }
  })
})
