/**
 * Telemetry's parts: ones that cannot start, what the others and the failed start still do, and none constructed for
 * invalid settings. What each part is built with is replaced by one that records it and throws when asked to.
 */
import { describe, expect, it } from "@effect/vitest"
import type * as HttpModule from "@opentelemetry/instrumentation-http"
import type * as RedisModule from "@opentelemetry/instrumentation-redis"
import type * as RuntimeNodeModule from "@opentelemetry/instrumentation-runtime-node"
import type * as ExportDelegateModule from "@opentelemetry/otlp-exporter-base/node-http"
import type * as SdkNodeModule from "@opentelemetry/sdk-node"

import { isSpanContextValid, logs, metrics, trace } from "@opentelemetry/api"
import { Effect, Exit, Fiber, Layer, Metric, Result } from "effect"
import { beforeEach, vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { type EnvironmentRecord, InvalidConfiguration, start, StartupFailed } from "../../src/startup.ts"
import { TelemetryFailedToStart, telemetryLayer } from "../../src/telemetry.ts"
import { setEnvironment } from "../helpers/environment.ts"
import { fakeCollector, fakeRedis, recordingServer } from "../helpers/local-servers.ts"
import { allGlobals, globals } from "../helpers/otel-globals.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"
import { bodies, occurrences, resourceAttributeValues, spanNameTag, stringValueTag } from "../helpers/otlp.ts"
import { started } from "../helpers/startup.ts"

enableOtelSdk()

const broken = vi.hoisted(() => {
  const state = {
    constructed: [] as string[],
    constructors: new Set<string>(),
    delegates: [] as { readonly name: string; shutDown: boolean }[],
    instrumentations: [] as { readonly instance: { isEnabled(): boolean }; readonly name: string; started: boolean }[],
    nodeSdkStarted: false,
    /** Run once the Node SDK has started. */
    onStarted: undefined as (() => void) | undefined,
    /** Whether a started Node SDK is sent one signal of each kind through the OpenTelemetry globals. */
    useGlobals: false
  }
  const throwIfBroken = (name: string) => {
    if (state.constructors.has(name)) throw new Error("synthetic-key")
  }
  /** Records that `name` is being constructed, and throws when it is a broken one. */
  const construction = (name: string) => {
    state.constructed.push(name)
    throwIfBroken(name)
  }
  return {
    construction,
    state,
    throwIfBroken,
    /**
     * A subclass of the instrumentation `real` whose construction throws while `name` is broken, and that records
     * whether each instance was ever enabled.
     */
    breakable: <Args extends unknown[], A extends { enable(): void; isEnabled(): boolean }>(
      name: string,
      real: new(...args: Args) => A
    ) =>
      new Proxy(real, {
        construct: (target, args: Args) => {
          construction(name)
          const instance = new target(...args)
          const record = { instance, name, started: instance.isEnabled() }
          const enable = instance.enable.bind(instance)
          instance.enable = () => {
            record.started = true
            enable()
          }
          state.instrumentations.push(record)
          return instance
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
      const name = exporters[args[2]] ?? args[2]
      broken.construction(name)
      const delegate = module.createOtlpHttpExportDelegate(...args)
      const record = { name, shutDown: false }
      const shutdown = delegate.shutdown.bind(delegate)
      delegate.shutdown = () => {
        record.shutDown = true
        return shutdown()
      }
      broken.state.delegates.push(record)
      return delegate
    }
  }
})
vi.mock("@opentelemetry/instrumentation-http", async (original) => {
  const module = await original<typeof HttpModule>()
  return { HttpInstrumentation: broken.breakable("HTTP instrumentation", module.HttpInstrumentation) }
})
vi.mock("@opentelemetry/instrumentation-redis", async (original) => {
  const module = await original<typeof RedisModule>()
  return { RedisInstrumentation: broken.breakable("instrumentation", module.RedisInstrumentation) }
})
vi.mock("@opentelemetry/instrumentation-runtime-node", async (original) => {
  const module = await original<typeof RuntimeNodeModule>()
  return {
    RuntimeNodeInstrumentation: broken.breakable("runtime instrumentation", module.RuntimeNodeInstrumentation)
  }
})
vi.mock("@opentelemetry/sdk-node", async (original) => {
  const module = await original<typeof SdkNodeModule>()
  return {
    ...module,
    NodeSDK: class extends module.NodeSDK {
      constructor(...args: ConstructorParameters<typeof module.NodeSDK>) {
        broken.throwIfBroken("Node SDK constructor")
        super(...args)
      }

      // The real start runs first, so there is something to release, except where a test needs a start that made nothing.
      override start() {
        broken.throwIfBroken("Node SDK start at once")
        super.start()
        if (broken.state.useGlobals) {
          trace.getTracer("test").startSpan("synthetic span").end()
          logs.getLogger("test").emit({ body: "synthetic log line" })
          metrics.getMeter("test").createCounter("synthetic_global_count").add(1)
        }
        broken.throwIfBroken("Node SDK start")
        broken.state.nodeSdkStarted = true
        broken.state.onStarted?.()
      }
    }
  }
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

/** A whole start against a working fake Redis and `collector`, with `overrides` over valid settings. */
const startedAgainst = Effect.fnUntraced(function*(collector: URL, overrides: EnvironmentRecord = {}) {
  const redis = yield* fakeRedis()
  const outcome = yield* Effect.result(started({
    OTEL_EXPORTER_OTLP_ENDPOINT: collector.href,
    REDIS_URL: redis.url.href,
    ...overrides
  }))
  return { outcome, redis }
})

/** A whole start against working fake servers, with `overrides` over valid settings. */
const startedAgainstFakes = Effect.fnUntraced(function*(overrides: EnvironmentRecord = {}) {
  const collector = yield* fakeCollector()
  return (yield* startedAgainst(collector.url, overrides)).outcome
})

/** A whole start with each of `names` broken and collector headers set, holding one Effect metric to export. */
const startedBroken = Effect.fnUntraced(function*(names: readonly string[], overrides: EnvironmentRecord = {}) {
  for (const name of names) broken.state.constructors.add(name)
  yield* Metric.update(Metric.counter("synthetic_count"), 1)
  const collector = yield* fakeCollector()
  // The parts' errors repeat only the key, not the whole header value.
  const { outcome, redis } = yield* startedAgainst(collector.url, {
    OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=Bearer%20synthetic-key",
    ...overrides
  })
  return { collector, outcome, redis }
})

/** The part a failed start's error names, or undefined when it did not fail on telemetry. */
const namedPart = (outcome: Effect.Success<ReturnType<typeof startedAgainstFakes>>) =>
  Result.isFailure(outcome) && outcome.failure.reason._tag === "TelemetryFailedToStart"
    ? outcome.failure.reason.part
    : undefined

/** The names alone, since an assertion that fails on the instances themselves crashes the worker that prints them. */
const stillEnabled = () =>
  broken.state.instrumentations.filter(({ instance }) => instance.isEnabled()).map(({ name }) => name)

beforeEach(() => {
  broken.state.constructed = []
  broken.state.constructors.clear()
  broken.state.delegates = []
  broken.state.instrumentations = []
  broken.state.nodeSdkStarted = false
  broken.state.onStarted = undefined
  broken.state.useGlobals = false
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
        broken.state.constructors.add(constructor)
        const failure = yield* Effect.flip(Layer.build(telemetryLayer(settings)))
        expect(failure).toMatchObject({ _tag: "TelemetryFailedToStart", part })
        expect(Object.keys(failure)).toHaveLength(2)
        expect(isSpanContextValid(trace.getTracer("test").startSpan("probe").spanContext())).toBe(false)
      }))

    it.live(`SPEC-START-019: fails the start naming ${part} when the ${constructor} throws`, () =>
      Effect.gen(function*() {
        broken.state.constructors.add(constructor)
        const outcome = yield* startedAgainstFakes()
        expect(outcome).toStrictEqual(
          Result.fail(new StartupFailed({ reason: new TelemetryFailedToStart({ part }) }))
        )
        // Shows that constructions are recorded, which the invalid settings below rely on.
        expect(broken.state.constructed).toContain(constructor)
      }))
  }
})

/** One telemetry setting that is wrong: what it is, the override, and the fault it gives. */
const wrongTelemetrySettings = [
  ["an invalid switch", { OTEL_SDK_DISABLED: "maybe" }, "OTEL_SDK_DISABLED", "Invalid"],
  ["a missing endpoint", { OTEL_EXPORTER_OTLP_ENDPOINT: undefined }, "OTEL_EXPORTER_OTLP_ENDPOINT", "Missing"],
  ["an invalid endpoint", { OTEL_EXPORTER_OTLP_ENDPOINT: "not a url" }, "OTEL_EXPORTER_OTLP_ENDPOINT", "Invalid"],
  [
    "an endpoint with a user name",
    { OTEL_EXPORTER_OTLP_ENDPOINT: "http://user@127.0.0.1:1" },
    "OTEL_EXPORTER_OTLP_ENDPOINT",
    "Invalid"
  ],
  ["bad headers", { OTEL_EXPORTER_OTLP_HEADERS: "not pairs" }, "OTEL_EXPORTER_OTLP_HEADERS", "Invalid"]
] as const

describe("A start with an invalid telemetry setting", () => {
  for (const [wrong, overrides, setting, problem] of wrongTelemetrySettings) {
    it.live(`SPEC-START-011: starts no part of telemetry with ${wrong}`, () =>
      Effect.gen(function*() {
        const outcome = yield* startedAgainstFakes(overrides)
        expect(outcome).toStrictEqual(
          Result.fail(new StartupFailed({ reason: new InvalidConfiguration({ settings: [{ problem, setting }] }) }))
        )
        expect(broken.state.constructed).toStrictEqual([])
      }))
  }
  for (const [wrong, overrides] of wrongTelemetrySettings) {
    it.live(`SPEC-START-011: starts no part of telemetry with ${wrong} beside an invalid session store address`, () =>
      Effect.gen(function*() {
        yield* startedAgainstFakes({ ...overrides, REDIS_URL: "not a url" })
        expect(broken.state.constructed).toStrictEqual([])
      }))
  }
})

describe("A start whose collector headers would cross the network unencrypted", () => {
  // Judged only by the looser rule of a local development environment, telemetry would start and send the headers.
  for (const mode of [undefined, "production", "test", "Development"]) {
    it.live(`SPEC-START-011, SPEC-CONFIG-031: starts no part of telemetry with the runtime mode ${mode ?? "unset"}`, () =>
      Effect.gen(function*() {
        const outcome = yield* startedAgainstFakes({
          NODE_ENV: mode,
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector.example.test:4318",
          OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=synthetic-key"
        })
        expect(Result.isFailure(outcome)).toBe(true)
        expect(broken.state.constructed).toStrictEqual([])
      }))
  }
})

const exporters = ["trace exporter", "log exporter", "metric exporter"]

/** What cannot start, as a title names it, and what to break for it. */
const brokenExporters = [
  ["trace exporter", ["trace exporter"]],
  ["log exporter", ["log exporter"]],
  ["metric exporter", ["metric exporter"]],
  ["trace and log exporters", ["trace exporter", "log exporter"]],
  ["trace, log and metric exporters", exporters]
] as const

/** Two ways the global Node SDK can fail to start: in its constructor, and once it has registered everything. */
const brokenNodeSdk = ["Node SDK constructor", "Node SDK start"] as const

describe("The parts of telemetry that can start", () => {
  for (
    const [name, names, signals] of [
      ["trace exporter", ["trace exporter"], ["logs", "metrics"]],
      ["log exporter", ["log exporter"], ["traces", "metrics"]],
      ["metric exporter", ["metric exporter"], ["logs", "traces"]],
      ["instrumentation", ["instrumentation"], ["logs", "traces", "metrics"]],
      ["trace and log exporters", ["trace exporter", "log exporter"], ["metrics"]]
    ] as const
  ) {
    for (const signal of signals) {
      it.live(
        `SPEC-START-010: the collector receives ${signal} when the ${name} cannot start`,
        () =>
          Effect.gen(function*() {
            const { collector } = yield* startedBroken(names)
            expect(collector.requests.map(({ path }) => path)).toContain(`/v1/${signal}`)
          }),
        10_000
      )
    }
  }

  for (const [name, names] of brokenExporters) {
    it.live(
      `SPEC-START-010: starts every instrumentation when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          yield* startedBroken(names)
          expect(new Set(broken.state.instrumentations.filter(({ started }) => started).map((it) => it.name)))
            .toStrictEqual(new Set(["HTTP instrumentation", "instrumentation", "runtime instrumentation"]))
          // An instrumentation records nothing until the Node SDK gives it a provider.
          expect(broken.state.nodeSdkStarted).toBe(true)
        }),
      10_000
    )
  }

  for (
    const [name, path, emitted] of [
      ["trace exporter", "/v1/logs", "synthetic log line"],
      ["trace exporter", "/v1/metrics", "synthetic_global_count"],
      ["log exporter", "/v1/traces", "synthetic span"],
      ["log exporter", "/v1/metrics", "synthetic_global_count"],
      ["metric exporter", "/v1/logs", "synthetic log line"],
      ["metric exporter", "/v1/traces", "synthetic span"]
    ] as const
  ) {
    it.live(
      `SPEC-START-010: what an instrumentation emits reaches ${path} when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          // Instrumentations emit through the OpenTelemetry globals.
          broken.state.useGlobals = true
          const { collector } = yield* startedBroken([name])
          expect(bodies(collector, path).includes(emitted)).toBe(true)
        }),
      10_000
    )
  }

  for (const name of brokenNodeSdk) {
    for (const signal of ["logs", "traces", "metrics"]) {
      it.live(
        `SPEC-START-010: the collector receives ${signal} when the global ${name} throws`,
        () =>
          Effect.gen(function*() {
            const { collector } = yield* startedBroken([name])
            expect(collector.requests.map(({ path }) => path)).toContain(`/v1/${signal}`)
          }),
        10_000
      )
    }

    // Logs, traces and metrics still leave without the global Node SDK. What an operator loses is instrumentation.
    it.live(
      `SPEC-START-019: fails the start naming Instrumentation when the global ${name} throws`,
      () =>
        Effect.gen(function*() {
          const { outcome } = yield* startedBroken([name])
          expect(outcome).toStrictEqual(
            Result.fail(new StartupFailed({ reason: new TelemetryFailedToStart({ part: "Instrumentation" }) }))
          )
        }),
      10_000
    )
  }
})

describe("A start with a part of telemetry that cannot start", () => {
  it.live(
    "SPEC-START-019: fails naming a failed part when the trace and log exporters cannot start",
    () =>
      Effect.gen(function*() {
        const { outcome } = yield* startedBroken(["trace exporter", "log exporter"])
        expect(
          (["Tracing", "Logging"] as const).map((part) =>
            Result.fail(new StartupFailed({ reason: new TelemetryFailedToStart({ part }) }))
          )
        ).toContainEqual(outcome)
      }),
    10_000
  )

  // Whoever starts again in the same process, as every test here does, relies on a failed start leaving nothing behind.
  for (
    const [name, names, expected] of [
      ["trace exporter", ["trace exporter"], ["log exporter", "metric exporter"]],
      ["log exporter", ["log exporter"], ["trace exporter", "metric exporter"]],
      ["metric exporter", ["metric exporter"], ["trace exporter", "log exporter"]],
      ["runtime instrumentation", ["runtime instrumentation"], exporters],
      ["trace and log exporters", ["trace exporter", "log exporter"], ["metric exporter"]],
      ["global Node SDK (constructor)", ["Node SDK constructor"], exporters],
      ["global Node SDK (start)", ["Node SDK start"], exporters],
      ["global Node SDK (start, at once)", ["Node SDK start at once"], exporters]
    ] as const
  ) {
    it.live(`shuts down every exporter that started when the ${name} cannot start`, () =>
      Effect.gen(function*() {
        yield* startedBroken(names)
        expect(new Set(broken.state.delegates.map((delegate) => delegate.name))).toStrictEqual(new Set(expected))
        expect(broken.state.delegates.filter(({ shutDown }) => !shutDown)).toStrictEqual([])
      }), 10_000)

    it.live(
      `leaves nothing enabled or registered when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          const { outcome } = yield* startedBroken(names)
          expect(Result.isFailure(outcome)).toBe(true)
          expect(stillEnabled()).toStrictEqual([])
          expect(globals()).toStrictEqual(allGlobals(false))
        }),
      10_000
    )
  }

  it.live("SPEC-START-001: never contacts Redis when a part of telemetry cannot start", () =>
    Effect.gen(function*() {
      const { outcome, redis } = yield* startedBroken(["metric exporter"])
      expect(Result.isFailure(outcome)).toBe(true)
      expect(redis.connections()).toBe(0)
    }), 10_000)
})

describe("The telemetry a start sends about a part that cannot start", () => {
  // An operator searches the collector for these names and this attribute to find why a start failed, so one record
  // names the part the start's error names, also when several parts failed.
  for (
    const [name, names] of [
      ["trace exporter", ["trace exporter"]],
      ["metric exporter", ["metric exporter"]],
      ["instrumentation", ["instrumentation"]],
      ["global Node SDK (constructor)", ["Node SDK constructor"]],
      ["global Node SDK (start)", ["Node SDK start"]],
      ["trace and metric exporters", ["trace exporter", "metric exporter"]],
      ["metric exporter and global Node SDK", ["metric exporter", "Node SDK constructor"]]
    ] as const
  ) {
    it.live(
      `records the part the error names in one log record when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          const { collector, outcome } = yield* startedBroken(names)
          const body = bodies(collector, "/v1/logs")
          expect(occurrences(body, stringValueTag, "Telemetry failed to start")).toBe(1)
          expect(resourceAttributeValues(body, "preets.telemetry.part")).toStrictEqual([namedPart(outcome)])
        }),
      10_000
    )
  }

  for (
    const [name, names] of [
      ["log exporter", ["log exporter"]],
      ["metric exporter", ["metric exporter"]],
      ["instrumentation", ["instrumentation"]],
      ["global Node SDK (constructor)", ["Node SDK constructor"]],
      ["global Node SDK (start)", ["Node SDK start"]],
      ["log and metric exporters", ["log exporter", "metric exporter"]],
      ["metric exporter and global Node SDK", ["metric exporter", "Node SDK constructor"]]
    ] as const
  ) {
    it.live(
      `records the part the error names on one span when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          const { collector, outcome } = yield* startedBroken(names)
          const body = bodies(collector, "/v1/traces")
          expect(occurrences(body, spanNameTag, "Startup.startTelemetry")).toBe(1)
          // A log record made inside the span is also an event on it, after the span's own attributes.
          const [attributes = ""] = body.toString("latin1").split("Telemetry failed to start")
          const own = Buffer.from(attributes, "latin1")
          expect(resourceAttributeValues(own, "preets.outcome")).toStrictEqual(["failed_to_start"])
          expect(resourceAttributeValues(own, "preets.telemetry.part")).toStrictEqual([namedPart(outcome)])
        }),
      10_000
    )
  }

  for (
    const [name, path, record] of [
      ["trace exporter", "/v1/logs", "Telemetry failed to start"],
      ["log exporter", "/v1/traces", "Startup.startTelemetry"],
      ["metric exporter", "/v1/logs", "Telemetry failed to start"],
      ["instrumentation", "/v1/logs", "Telemetry failed to start"],
      ["Node SDK constructor", "/v1/logs", "Telemetry failed to start"],
      ["Node SDK start", "/v1/logs", "Telemetry failed to start"]
    ] as const
  ) {
    it.live(
      `SPEC-SYS-003: sends no collector header value when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedBroken([name])
          // The failure was sent, so the absence below is not silence.
          expect(bodies(collector, path).includes(record)).toBe(true)
          expect(collector.requests.filter(({ body }) => body.includes("synthetic-key"))).toStrictEqual([])
        }),
      10_000
    )
  }

  // The first two each leave out one of the parts that carry the failure, so a wait for either one is noticed. Only batch
  // timing, the default in production, makes a flush of the log records wait for the collector.
  for (
    const [name, timing] of [
      ["trace exporter", "immediate"],
      ["log exporter", "immediate"],
      ["Node SDK start", "immediate"],
      ["trace exporter", "batch"]
    ] as const
  ) {
    it.live(
      `SPEC-START-017: waits at most 3 seconds for a collector that never replies when the ${name} cannot start, with ${timing} export`,
      () =>
        Effect.gen(function*() {
          broken.state.constructors.add(name)
          yield* Metric.update(Metric.counter("synthetic_count"), 1)
          const server = yield* recordingServer()
          const from = performance.now()
          yield* startedAgainst(new URL(`http://127.0.0.1:${server.port.toString()}`), {
            TELEMETRY_EXPORT_TIMING: timing
          })
          const millis = performance.now() - from
          expect(server.connections()).toBeGreaterThan(0)
          expect(millis).toBeLessThan(4500)
        }),
      15_000
    )
  }

  for (const [name, names] of brokenExporters) {
    it.live(
      `SPEC-TELEMETRY-006: sends nothing to a collector the process environment names when the ${name} cannot start`,
      () =>
        Effect.gen(function*() {
          const other = yield* fakeCollector()
          yield* setEnvironment({
            OTEL_EXPORTER_OTLP_ENDPOINT: other.url.href,
            OTEL_LOGS_EXPORTER: "otlp",
            OTEL_METRICS_EXPORTER: "otlp",
            OTEL_TRACES_EXPORTER: "otlp"
          })
          // A replacement would sit behind the globals, and stay silent if nothing used them.
          broken.state.useGlobals = true
          const { outcome } = yield* startedBroken(names)
          expect(Result.isFailure(outcome)).toBe(true)
          expect(other.connections()).toBe(0)
        }),
      10_000
    )
  }
})

/** The named examples of docs/spec/startup/telemetry.md's "Parts of telemetry" whose parts fail to start. */
const partExamples = [
  {
    carriers: [["/v1/logs", stringValueTag, "Telemetry failed to start"]],
    names: ["trace exporter"],
    parts: ["Tracing"]
  },
  {
    carriers: [["/v1/traces", spanNameTag, "Startup.startTelemetry"]],
    names: ["log exporter"],
    parts: ["Logging"]
  },
  // Only the process output can carry this one.
  { carriers: [], names: ["trace exporter", "log exporter"], parts: ["Tracing", "Logging"] },
  {
    carriers: [
      ["/v1/traces", spanNameTag, "Startup.startTelemetry"],
      ["/v1/logs", stringValueTag, "Telemetry failed to start"]
    ],
    names: ["metric exporter"],
    parts: ["Metrics"]
  }
] as const

const invalidStore = { REDIS_URL: "not a url" }

describe("A part of telemetry that cannot start, beside a setting that is not telemetry's and is invalid", () => {
  for (const { carriers, names, parts } of partExamples) {
    it.live(
      `SPEC-START-008: fails naming a broken part when the ${names.join(" and ")} cannot start`,
      () =>
        Effect.gen(function*() {
          const { outcome } = yield* startedBroken(names, invalidStore)
          expect(
            parts.map((part) => Result.fail(new StartupFailed({ reason: new TelemetryFailedToStart({ part }) })))
          ).toContainEqual(outcome)
        }),
      { fails: true, timeout: 10_000 }
    )

    for (const [path, tag, record] of carriers) {
      it.live(
        `SPEC-START-008, SPEC-START-010: the collector receives the failure on ${path} when the ${
          names.join(" and ")
        } cannot start`,
        () =>
          Effect.gen(function*() {
            const { collector } = yield* startedBroken(names, invalidStore)
            expect(occurrences(bodies(collector, path), tag, record)).toBeGreaterThan(0)
          }),
        { fails: true, timeout: 10_000 }
      )
    }
  }
})

// Whoever starts again in the same process, as every test here does, relies on a failed start leaving nothing behind.
describe("A start that stops once telemetry has started", () => {
  it.live(
    "shuts down every exporter when the session store address is invalid",
    () =>
      Effect.gen(function*() {
        yield* startedBroken([], invalidStore)
        expect(new Set(broken.state.delegates.map((delegate) => delegate.name))).toStrictEqual(new Set(exporters))
        expect(broken.state.delegates.filter(({ shutDown }) => !shutDown)).toStrictEqual([])
      }),
    { fails: true, timeout: 10_000 }
  )

  it.live(
    "leaves nothing enabled or registered when the session store address is invalid",
    () =>
      Effect.gen(function*() {
        yield* startedBroken([], invalidStore)
        expect(new Set(broken.state.instrumentations.map(({ name }) => name)))
          .toStrictEqual(new Set(["HTTP instrumentation", "instrumentation", "runtime instrumentation"]))
        expect(stillEnabled()).toStrictEqual([])
        expect(globals()).toStrictEqual(allGlobals(false))
      }),
    { fails: true, timeout: 10_000 }
  )

  /**
   * Runs a start that `interrupt` interrupts, and expects nothing of telemetry to be left. It runs `start` itself, since
   * acquiring the runtime in the test's scope would hold the interruption back.
   */
  const expectReleased = Effect.fnUntraced(
    function*(env: (interrupt: () => void) => Effect.Effect<EnvironmentRecord>) {
      let interrupted = false
      const record = yield* env(() => {
        interrupted = true
        fiber.interruptUnsafe()
      })
      const fiber = yield* Effect.forkChild(start(record))
      const exit = yield* Fiber.await(fiber)
      // A start that completed after all would leave its telemetry to the next test.
      if (Exit.isSuccess(exit)) yield* exit.value.disposeEffect
      expect(interrupted).toBe(true)
      expect(Exit.hasInterrupts(exit)).toBe(true)
      expect(stillEnabled()).toStrictEqual([])
      expect(broken.state.delegates.length).toBeGreaterThan(0)
      expect(broken.state.delegates.filter(({ shutDown }) => !shutDown)).toStrictEqual([])
      expect(globals()).toStrictEqual(allGlobals(false))
    }
  )

  it.live("releases telemetry when the start is interrupted while telemetry starts", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      yield* expectReleased((interrupt) => {
        broken.state.onStarted = interrupt
        return Effect.succeed({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
      })
      expect(redis.connections()).toBe(0)
    }), 10_000)

  it.live(
    "SPEC-START-008: judges the other settings once telemetry has started, and releases it when interrupted there",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        yield* expectReleased((interrupt) =>
          Effect.succeed({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            // Read again once telemetry has started, because that is when the setting is judged.
            get REDIS_URL() {
              if (broken.state.nodeSdkStarted) interrupt()
              return redis.url.href
            }
          })
        )
        expect(redis.connections()).toBe(0)
      }),
    { fails: true, timeout: 10_000 }
  )

  it.live(
    "releases telemetry when the start is interrupted while the collector is checked",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        // The collector tells of a request before it replies, so the interruption comes while the check waits.
        const contacts: string[] = []
        const collector = yield* fakeCollector({ contacts })
        yield* expectReleased((interrupt) => {
          contacts.push = (...paths) => {
            interrupt()
            return paths.length
          }
          return Effect.succeed({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
        })
        expect(redis.connections()).toBe(0)
      }),
    10_000
  )

  it.live("releases telemetry when the start is interrupted while Redis is checked", () =>
    Effect.gen(function*() {
      const contacts: string[] = []
      const redis = yield* fakeRedis({ contacts })
      const collector = yield* fakeCollector()
      yield* expectReleased((interrupt) => {
        contacts.push = (...names) => {
          interrupt()
          return names.length
        }
        return Effect.succeed({ OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: redis.url.href })
      })
    }), 10_000)
})
