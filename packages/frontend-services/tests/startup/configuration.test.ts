import { describe, expect, it } from "@effect/vitest"
import { it as fastCheck } from "@fast-check/vitest"
import { Effect, Result } from "effect"

import {
  type EnvironmentRecord,
  InvalidConfiguration,
  StartupFailed,
  validateConfiguration
} from "../../src/startup.ts"
import { boundaryHost, isLoopbackByRule, writtenHost } from "../helpers/hosts.ts"

const endpoint = "https://collector.example.test"
const storeUrl = "redis://store.example.test"

const base = { OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_SERVICE_NAME: "pre-ets-frontend", REDIS_URL: storeUrl }

type Setting = InvalidConfiguration["settings"][number]["setting"]
type Named = readonly [Setting, "Invalid" | "Missing"]

const named = ([setting, problem]: Named) => ({ problem, setting })

/** The whole failure, so that a field holding a value would not compare equal. */
const expectNamed = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Named, ...others: readonly Named[]) {
  const failure = yield* Effect.flip(validateConfiguration(env))
  expect(failure).toStrictEqual(
    new StartupFailed({ reason: new InvalidConfiguration({ settings: [named(first), ...others.map(named)] }) })
  )
})

describe("Validating the configuration", () => {
  describe("telemetry switch", () => {
    for (const value of [undefined, "false"]) {
      it.effect(`V-002 leaves telemetry on when the switch is ${value ?? "unset"}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_SDK_DISABLED: value })
          // The other enabled settings are not decided by the spec, so each decided part is checked on its own.
          expect(telemetry.disabled).toBe(false)
          expect(!telemetry.disabled && telemetry.endpoint.href).toBe(new URL(endpoint).href)
          expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual({})
        }))
    }

    it.effect("V-002 ignores the collector's settings when telemetry is off", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({
          OTEL_EXPORTER_OTLP_ENDPOINT: "collector.example.test:4318",
          OTEL_EXPORTER_OTLP_HEADERS: "",
          OTEL_SDK_DISABLED: "true",
          REDIS_URL: storeUrl
        })
        expect(telemetry).toStrictEqual({ disabled: true })
      }))

    for (const value of ["TRUE", "maybe", ""]) {
      it.effect(
        `V-002 names the switch ${JSON.stringify(value)} and not the unset endpoint`,
        () => expectNamed({ OTEL_SDK_DISABLED: value, REDIS_URL: storeUrl }, ["OTEL_SDK_DISABLED", "Invalid"])
      )
    }
  })

  describe("collector endpoint", () => {
    for (
      const [url, given] of [
        ["https://collector.example.test", "https://collector.example.test/"],
        ["https://collector.example.test:4318", "https://collector.example.test:4318/"],
        ["https://collector.example.test/otlp", "https://collector.example.test/otlp"],
        [" https://collector.example.test", "https://collector.example.test/"],
        ["https://@collector.example.test", "https://collector.example.test/"],
        ["https://collector.example.test?", "https://collector.example.test/"],
        ["https://collector.example.test?#", "https://collector.example.test/"],
        ["http://localhost:4318", "http://localhost:4318/"],
        ["http://[::1]:4318", "http://[::1]:4318/"]
      ] as const
    ) {
      it.effect(`V-002 gives the collector endpoint ${JSON.stringify(url)} as ${given}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url })
          expect(!telemetry.disabled && telemetry.endpoint.href).toBe(given)
        }))
    }

    for (
      const url of [
        "",
        "collector.example.test:4318",
        "/v1/traces",
        "https://",
        "https://user:secret@collector.example.test",
        "https://user@collector.example.test",
        "ftp://collector.example.test",
        "https://collector.example.test?x=1",
        "https://collector.example.test#top",
        "not a url"
      ]
    ) {
      it.effect(
        `V-002 names an invalid collector endpoint ${JSON.stringify(url)}`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url }, ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"])
      )
    }

    it.effect(
      "V-002 names a missing collector endpoint when telemetry is on",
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
        ["x-api-key=k", { "x-api-key": "k" }],
        ["x-api-key=k,x-team=7", { "x-api-key": "k", "x-team": "7" }],
        ["x-api-key=a%20b,x-team=7", { "x-api-key": "a b", "x-team": "7" }]
      ] as const
    ) {
      it.effect(`V-002 reads the collector headers ${written}`, () =>
        Effect.gen(function*() {
          const { telemetry } = yield* validateConfiguration({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written })
          expect(telemetry.disabled ? undefined : telemetry.headers).toStrictEqual(expected)
        }))
    }

    for (const written of ["", "=k", "not pairs"]) {
      it.effect(
        `V-002 names invalid collector headers ${JSON.stringify(written)}`,
        () => expectNamed({ ...base, OTEL_EXPORTER_OTLP_HEADERS: written }, ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"])
      )
    }

    it.effect(
      "V-002 names headers that would not be protected in transit, and not the endpoint",
      () =>
        expectNamed(
          {
            ...base,
            OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector.example.test",
            OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k"
          },
          ["OTEL_EXPORTER_OTLP_HEADERS", "Invalid"]
        )
    )

    it.effect("V-002 accepts headers over plain HTTP to a loopback host", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({
          ...base,
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318",
          OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k"
        })
        expect(telemetry.disabled).toBe(false)
      }))
  })

  const plainEndpoint = boundaryHost.chain((host) =>
    writtenHost(host).map((written) => ({ host, url: `http://${written}:4318` }))
  )

  fastCheck.prop([plainEndpoint])("V-002 takes headers over http:// exactly for a loopback host", ({ host, url }) => {
    const env = { ...base, OTEL_EXPORTER_OTLP_ENDPOINT: url, OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k" }
    const headers = Result.map(
      Effect.runSync(Effect.result(validateConfiguration(env))),
      ({ telemetry }) => telemetry.disabled ? undefined : telemetry.headers
    )
    expect(headers).toStrictEqual(
      isLoopbackByRule(host)
        ? Result.succeed({ "x-api-key": "k" })
        : Result.fail(
          new StartupFailed({
            reason: new InvalidConfiguration({
              settings: [{ problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_HEADERS" }]
            })
          })
        )
    )
  })

  describe("browser tracing switch (provisional)", () => {
    it.effect("V-002 turns browser tracing on when the switch is true", () =>
      Effect.gen(function*() {
        const { telemetry } = yield* validateConfiguration({ ...base, BROWSER_TRACING_ENABLED: "true" })
        expect(!telemetry.disabled && telemetry.browserTracing !== undefined).toBe(true)
      }))

    for (const value of ["", "maybe", " true"]) {
      it.effect(
        `V-002 names the browser tracing switch ${JSON.stringify(value)}`,
        () => expectNamed({ ...base, BROWSER_TRACING_ENABLED: value }, ["BROWSER_TRACING_ENABLED", "Invalid"])
      )
    }
  })

  it.effect(
    "V-002 names every setting at fault at once, in the environment variable table's order",
    () =>
      expectNamed(
        {
          BROWSER_TRACING_ENABLED: "maybe",
          OTEL_EXPORTER_OTLP_ENDPOINT: "collector.example.test:4318",
          OTEL_SERVICE_NAME: "pre-ets-frontend",
          REDIS_PASSWORD: "",
          REDIS_URL: "rediss://user:secret@store.example.test"
        },
        ["REDIS_URL", "Invalid"],
        ["OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"],
        ["BROWSER_TRACING_ENABLED", "Invalid"]
      )
  )
})
