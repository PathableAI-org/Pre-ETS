/**
 * Telemetry's parts: one that cannot be constructed, and none constructed for invalid settings. What each part is built
 * with is replaced by one that records it and throws when asked to.
 */
import { describe, expect, it } from "@effect/vitest"
import type * as RedisModule from "@opentelemetry/instrumentation-redis"
import type * as ExportDelegateModule from "@opentelemetry/otlp-exporter-base/node-http"

import { isSpanContextValid, trace } from "@opentelemetry/api"
import { Effect, Layer, Result } from "effect"
import { beforeEach, vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { type EnvironmentRecord, InvalidConfiguration, start, StartupFailed } from "../../src/startup.ts"
import { TelemetryFailedToStart, telemetryLayer } from "../../src/telemetry.ts"
import { fakeCollector, fakeRedis } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"

enableOtelSdk()

const broken = vi.hoisted(() => {
  const state = { constructed: [] as string[], constructor: "" }
  /** Records that `name` is being constructed, and throws when it is the broken one. */
  const construction = (name: string) => {
    state.constructed.push(name)
    if (state.constructor === name) throw new Error("synthetic-key")
  }
  return {
    construction,
    state,
    /** A subclass of `real` whose construction throws while `name` is the broken one. */
    breakable: <Args extends unknown[], A extends object>(name: string, real: new(...args: Args) => A) =>
      new Proxy(real, {
        construct: (target, args: Args) => {
          construction(name)
          return new target(...args)
        }
      })
  }
})

// Every signal's exporter is built on this delegate, so the component type says which one is being constructed.
vi.mock("@opentelemetry/otlp-exporter-base/node-http", async (original) => {
  const module = await original<typeof ExportDelegateModule>()
  const exporters: Record<string, string> = {
    otlp_http_log_exporter: "log exporter",
    otlp_http_metric_exporter: "metric exporter",
    otlp_http_span_exporter: "trace exporter"
  }
  return {
    ...module,
    createOtlpHttpExportDelegate: (...args: Parameters<typeof module.createOtlpHttpExportDelegate>) => {
      broken.construction(exporters[args[2]] ?? args[2])
      return module.createOtlpHttpExportDelegate(...args)
    }
  }
})
vi.mock("@opentelemetry/instrumentation-redis", async (original) => {
  const module = await original<typeof RedisModule>()
  return { RedisInstrumentation: broken.breakable("instrumentation", module.RedisInstrumentation) }
})

const settings: OtelEnabled = {
  browserTracing: undefined,
  disabled: false,
  endpoint: new URL("http://127.0.0.1:1"),
  exportTiming: "immediate",
  headers: { "x-api-key": "synthetic-key" },
  serviceName: "pre-ets-frontend",
  serviceVersion: "UNKNOWN"
}

const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)

/** A whole start against working fake servers, with `overrides` over valid settings. */
const startedAgainstFakes = Effect.fnUntraced(function*(overrides: EnvironmentRecord = {}) {
  const redis = yield* fakeRedis()
  const collector = yield* fakeCollector()
  return yield* Effect.result(started({
    OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
    OTEL_SERVICE_NAME: "pre-ets-frontend",
    REDIS_URL: redis.url.href,
    ...overrides
  }))
})

beforeEach(() => {
  broken.state.constructed = []
  broken.state.constructor = ""
})

describe("A part of telemetry that cannot start", () => {
  for (
    const [constructor, part] of [
      ["trace exporter", "Tracing"],
      ["log exporter", "Logging"],
      ["metric exporter", "Metrics"],
      ["instrumentation", "Instrumentation"]
    ] as const
  ) {
    it.live(`SPEC-START-019: fails naming ${part} and no value when the ${constructor} throws`, () =>
      Effect.gen(function*() {
        broken.state.constructor = constructor
        const failure = yield* Effect.flip(Layer.build(telemetryLayer(settings)))
        expect(failure).toMatchObject({ _tag: "TelemetryFailedToStart", part })
        expect(Object.keys(failure)).toHaveLength(2)
        expect(isSpanContextValid(trace.getTracer("test").startSpan("probe").spanContext())).toBe(false)
      }))

    it.live(`SPEC-START-019: fails the start naming ${part} when the ${constructor} throws`, () =>
      Effect.gen(function*() {
        broken.state.constructor = constructor
        const outcome = yield* startedAgainstFakes()
        expect(outcome).toStrictEqual(
          Result.fail(new StartupFailed({ reason: new TelemetryFailedToStart({ part }) }))
        )
        // Shows that constructions are recorded, which the invalid settings below rely on.
        expect(broken.state.constructed).toContain(constructor)
      }))
  }
})

describe("A start with an invalid telemetry setting", () => {
  for (
    const [wrong, overrides, setting, problem] of [
      ["an invalid switch", { OTEL_SDK_DISABLED: "maybe" }, "OTEL_SDK_DISABLED", "Invalid"],
      ["a missing endpoint", { OTEL_EXPORTER_OTLP_ENDPOINT: undefined }, "OTEL_EXPORTER_OTLP_ENDPOINT", "Missing"],
      ["an invalid endpoint", { OTEL_EXPORTER_OTLP_ENDPOINT: "not a url" }, "OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"],
      ["bad headers", { OTEL_EXPORTER_OTLP_HEADERS: "not pairs" }, "OTEL_EXPORTER_OTLP_HEADERS", "Invalid"]
    ] as const
  ) {
    it.live(`SPEC-START-011: starts no part of telemetry with ${wrong}`, () =>
      Effect.gen(function*() {
        const outcome = yield* startedAgainstFakes(overrides)
        expect(outcome).toStrictEqual(
          Result.fail(new StartupFailed({ reason: new InvalidConfiguration({ settings: [{ problem, setting }] }) }))
        )
        expect(broken.state.constructed).toStrictEqual([])
      }))
  }
})
