/** The whole pipeline: only what joining the steps adds. Each step's own rules are tested beside that step. */
import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { logs } from "@opentelemetry/api"
import { type Brand, Context, Duration, Effect, Record, Result } from "effect"

import { BrowserTracing } from "../src/observability.ts"
import { RedisService } from "../src/redis.ts"
import {
  type buildRuntime,
  type EnvironmentRecord,
  failedStartSendLimit,
  InvalidConfiguration,
  type runHealthChecks,
  ServicesDidNotAnswer,
  start,
  type StartedTelemetry,
  type StartingRuntime,
  type startTelemetry,
  StartupFailed,
  type TelemetrySettings,
  type validateSystemConfiguration,
  type validateTelemetrySettings,
  type ValidConfiguration,
  type ValidTelemetrySettings
} from "../src/startup.ts"
import { Telemetry } from "../src/telemetry.ts"
import {
  faultsBesideTelemetry,
  faultsWithTelemetryOff,
  type Faulty,
  listedFaultsBesideTelemetry,
  telemetryOffConfiguration
} from "./helpers/configuration.ts"
import { fakeCollector, fakeRedis, recordingServer } from "./helpers/local-servers.ts"
import { heldSpan } from "./helpers/otel-globals.ts"
import { enableOtelSdk } from "./helpers/otel-sdk-enabled.ts"
import {
  bodies,
  errorStatus,
  eventNameTag,
  occurrences,
  resourceAttributeValues,
  spanNameTag,
  stringValueTag
} from "./helpers/otlp.ts"
import { started } from "./helpers/startup.ts"

enableOtelSdk()

/** Above the health check time limit, so that a check that retries until its limit still finishes. */
const timeout = 20_000

/** What must not compile. `pnpm typecheck` judges these assertions; running them shows nothing more. */
describe("The pipeline's types", () => {
  it("SPEC-PIPE-001: takes each step's input only from the step before it", () => {
    expectTypeOf<EnvironmentRecord>().not.toExtend<Parameters<typeof buildRuntime>[0]>()
    expectTypeOf<EnvironmentRecord>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
    expectTypeOf<ValidConfiguration>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
  })

  it("builds a starting runtime, which a valid configuration is not", () => {
    expectTypeOf<Effect.Success<ReturnType<typeof buildRuntime>>>().toEqualTypeOf<StartingRuntime>()
    expectTypeOf<ValidConfiguration>().not.toExtend<StartingRuntime>()
  })

  it("SPEC-START-011: starts telemetry only with validated telemetry settings", () => {
    type Taken = Parameters<typeof startTelemetry>[0]
    expectTypeOf<Effect.Success<ReturnType<typeof validateTelemetrySettings>>>().toExtend<Taken>()
    expectTypeOf<TelemetrySettings>().not.toExtend<Taken>()
    expectTypeOf<Brand.Brand.Unbranded<ValidTelemetrySettings>>().not.toExtend<Taken>()
    expectTypeOf<EnvironmentRecord>().not.toExtend<Taken>()
  })

  it("SPEC-START-008: validates the system configuration only with started telemetry", () => {
    type Taken = Parameters<typeof validateSystemConfiguration>[0]
    expectTypeOf<StartedTelemetry>().toExtend<Taken>()
    expectTypeOf<ValidTelemetrySettings>().not.toExtend<Taken>()
    expectTypeOf<Brand.Brand.Unbranded<StartedTelemetry>>().not.toExtend<Taken>()
  })

  it("SPEC-PIPE-001: builds a runtime only from a configuration that validation gave", () => {
    expectTypeOf<ValidConfiguration>().toExtend<Parameters<typeof buildRuntime>[0]>()
    expectTypeOf<Brand.Brand.Unbranded<ValidConfiguration>>().not.toExtend<Parameters<typeof buildRuntime>[0]>()
  })

  // The checks dispose the runtime they are given when one fails, so they rely on being given a whole one.
  it("checks only a runtime that the build gave", () => {
    expectTypeOf<StartingRuntime>().toExtend<Parameters<typeof runHealthChecks>[0]>()
    expectTypeOf<Brand.Brand.Unbranded<StartingRuntime>>().not.toExtend<Parameters<typeof runHealthChecks>[0]>()
  })
})

describe("The startup pipeline", () => {
  it("SPEC-START-017: sets the failed start send limit to 3 seconds", () => {
    expect(Duration.toMillis(failedStartSendLimit)).toBe(3000)
  })

  it.live("asks no service when a telemetry setting is invalid", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const failure = yield* Effect.flip(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        OTEL_EXPORTER_OTLP_HEADERS: "not pairs",
        REDIS_URL: redis.url.href
      }))
      expect(failure).toStrictEqual(
        new StartupFailed({
          reason: new InvalidConfiguration({
            settings: [{ problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_HEADERS" }]
          })
        })
      )
      expect(redis.connections()).toBe(0)
      expect(collector.connections()).toBe(0)
    }))

  it.live(
    "SPEC-START-001, SPEC-START-019: never contacts Redis when the collector's check fails",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector({ behavior: 401 })
        const failure = yield* Effect.flip(
          started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            REDIS_URL: redis.url.href
          })
        )
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "collector" }] })
        )
        expect(redis.connections()).toBe(0)
      }),
    timeout
  )

  it.live("SPEC-START-001: contacts the collector before Redis", () =>
    Effect.gen(function*() {
      const contacts: string[] = []
      const redis = yield* fakeRedis({ contacts })
      const collector = yield* fakeCollector({ contacts })
      yield* started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_URL: redis.url.href
      })
      expect(contacts[0]).toBe("collector:/v1/traces")
      expect(contacts).toContain("redis")
    }), timeout)

  it.live(
    "SPEC-START-019: fails when Redis refuses, releasing what it opened and sending the telemetry it holds",
    () =>
      Effect.gen(function*() {
        // Asks for a password that is not set, so the check connects and is refused.
        const contacts: string[] = []
        const redis = yield* fakeRedis({ contacts, password: "secret" })
        const collector = yield* fakeCollector({ contacts })
        // The test's scope stays open while the servers are read, so only the pipeline can have released.
        const failure = yield* Effect.flip(
          start({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            REDIS_URL: redis.url.href
          })
        )
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        )
        expect(redis.connections()).toBeGreaterThan(0)
        yield* redis.closed
        yield* collector.closed
        // The collector's check sends a span before Redis is asked, so only a later one carries the failed check.
        const lastRedisContact = contacts.lastIndexOf("redis")
        expect(lastRedisContact).toBeGreaterThanOrEqual(0)
        expect(contacts.slice(lastRedisContact + 1)).toContain("collector:/v1/traces")
      }),
    timeout
  )

  it.live(
    "SPEC-START-017: gives up sending a failed start's telemetry when the collector stops answering",
    () =>
      Effect.gen(function*() {
        const contacts: string[] = []
        const redis = yield* fakeRedis({ contacts, password: "secret" })
        const collector = yield* fakeCollector({ behavior: "silent-after-first", contacts })
        const failure = yield* Effect.flip(
          started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            REDIS_URL: redis.url.href
          })
        )
        const finished = performance.now()
        expect(failure.reason).toStrictEqual(
          new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        )
        // The unanswered send happened, so the limit is what ended the wait.
        expect(contacts.slice(contacts.lastIndexOf("redis") + 1)).toContain("collector:/v1/traces")
        // Timed from the last Redis command, because how long the check retries is not decided. The margin is 1.5 s.
        expect(finished - (redis.lastContactAt() ?? 0)).toBeLessThan(4500)
      }),
    timeout
  )

  it.live(
    "SPEC-START-020: contacts no collector and gives the browser no settings with telemetry off",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        const runtime = yield* started({
          BROWSER_TRACING_ENABLED: "true",
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
          OTEL_SDK_DISABLED: "true",
          REDIS_URL: redis.url.href
        })
        const context = yield* runtime.contextEffect
        yield* Context.get(context, Telemetry).check
        expect(Context.get(context, BrowserTracing).settings).toBeUndefined()
        expect(collector.connections()).toBe(0)
      }),
    timeout
  )

  it.live(
    "SPEC-TELEMETRY-006, SPEC-START-019: sends the collector every header that is set, each value whole",
    () =>
      Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        yield* started({
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
          OTEL_EXPORTER_OTLP_HEADERS: "Authorization=Basic dXNlcjpwdw==,x-team=7",
          REDIS_URL: redis.url.href
        })
        const requests = [...collector.requests]
        expect(requests.map(({ path }) => path)).toContain("/v1/traces")
        expect(requests.map(({ headers }) => [headers.authorization, headers["x-team"]])).toStrictEqual(
          requests.map(() => ["Basic dXNlcjpwdw==", "7"])
        )
      }),
    timeout
  )

  it.live("SPEC-CONFIG-008: takes a password that Redis refuses as a failed check", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis({ password: "secret" })
      const collector = yield* fakeCollector()
      const outcome = yield* Effect.result(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_PASSWORD: "another",
        REDIS_URL: redis.url.href
      }))
      expect(outcome).toStrictEqual(Result.fail(
        new StartupFailed({
          reason: new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
        })
      ))
    }), timeout)

  it.live("SPEC-START-019: gives Redis the password that is set", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis({ password: "secret" })
      const collector = yield* fakeCollector()
      const outcome = yield* Effect.result(started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_PASSWORD: "secret",
        REDIS_URL: redis.url.href
      }))
      // The fake Redis refuses every command until it is given this password.
      expect(Result.map(outcome, () => "completed")).toStrictEqual(Result.succeed("completed"))
    }), timeout)

  it.live("SPEC-START-025: gives a runtime that can use Redis", () =>
    Effect.gen(function*() {
      const redis = yield* fakeRedis()
      const collector = yield* fakeCollector()
      const runtime = yield* started({
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
        REDIS_URL: redis.url.href
      })
      const service = Context.get(yield* runtime.contextEffect, RedisService)
      yield* service.redis.send("SET", "startup-proof", "usable")
      expect(yield* service.redis.send("GET", "startup-proof")).toBe("usable")
    }), timeout)
})

/** A whole start with telemetry on, and `overrides` over settings that work. */
const startedWith = Effect.fnUntraced(function*(overrides: (redis: URL) => EnvironmentRecord) {
  const redis = yield* fakeRedis()
  const collector = yield* fakeCollector()
  const outcome = yield* Effect.result(started({
    OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
    REDIS_URL: redis.url.href,
    ...overrides(redis.url)
  }))
  return { collector, outcome, redis }
})

const invalidRecord = "System configuration is invalid"
const invalidSpan = "Startup.validateSystemConfiguration"

/** What a start with `env` sent a local collector, which stands in for its endpoint. Everything of it is released. */
const reported = (env: EnvironmentRecord) =>
  Effect.scoped(Effect.gen(function*() {
    const collector = yield* fakeCollector()
    yield* Effect.result(started({ ...env, OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href }))
    return { logs: bodies(collector, "/v1/logs"), traces: bodies(collector, "/v1/traces") }
  }))

/** For a property whose every run is a whole start, which takes some tens of milliseconds. */
const wholeStarts = 30_000
const waiting = { timeout: wholeStarts }

const settingsAtFault = "preets.configuration.settings_at_fault"

describe("A start with settings at fault that are not telemetry's", () => {
  it.live.prop(
    "SPEC-START-008: sends the collector the failure as a log record",
    [listedFaultsBesideTelemetry],
    Effect.fnUntraced(function*([{ env }]) {
      const { logs } = yield* reported(env)
      expect(occurrences(logs, stringValueTag, invalidRecord)).toBeGreaterThan(0)
    }),
    waiting
  )

  it.live.prop(
    "SPEC-START-008: sends the collector the failure as a span",
    [listedFaultsBesideTelemetry],
    Effect.fnUntraced(function*([{ env }]) {
      const { traces } = yield* reported(env)
      expect(occurrences(traces, spanNameTag, invalidSpan)).toBeGreaterThan(0)
    }),
    waiting
  )

  it.live.prop(
    "SPEC-START-001, SPEC-CONFIG-004: never contacts Redis, and names the settings",
    [faultsBesideTelemetry],
    ([{ env, faults }]) =>
      Effect.scoped(Effect.gen(function*() {
        const redis = yield* fakeRedis()
        // It refuses, since a start that checked its collector before it judged these settings would tell that instead.
        const collector = yield* fakeCollector({ behavior: 401 })
        // The local Redis's own address, so that a contact would be seen, and with a path where it is to be invalid.
        const store = faults.find(({ setting }) => setting === "REDIS_URL")?.problem
        const address = { Invalid: `${redis.url.href}/0`, Missing: undefined, none: redis.url.href }[store ?? "none"]
        const failure = yield* Effect.flip(
          started({ ...env, OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href, REDIS_URL: address })
        )
        expect(failure).toStrictEqual(new StartupFailed({ reason: new InvalidConfiguration({ settings: faults }) }))
        expect(redis.connections()).toBe(0)
      })),
    wholeStarts
  )
})

// An operator searches the collector for these names and attributes to find which settings stopped a start.
describe("The telemetry a start sends about settings at fault", () => {
  const names = (faults: Faulty["faults"]) => faults.map(({ setting }) => setting).join(",")

  it.live.prop(
    "names them on one log record",
    [faultsBesideTelemetry],
    Effect.fnUntraced(function*([{ env, faults }]) {
      const { logs } = yield* reported(env)
      expect(occurrences(logs, stringValueTag, invalidRecord)).toBe(1)
      expect(resourceAttributeValues(logs, settingsAtFault)).toStrictEqual([names(faults)])
    }),
    waiting
  )

  it.live.prop(
    "names them on one span, whose outcome is invalid",
    [faultsBesideTelemetry],
    Effect.fnUntraced(function*([{ env, faults }]) {
      const { traces } = yield* reported(env)
      expect(occurrences(traces, spanNameTag, invalidSpan)).toBe(1)
      // A log record made inside the span is also an event on it, after the span's own attributes.
      const [attributes = ""] = traces.toString("latin1").split(invalidRecord)
      const own = Buffer.from(attributes, "latin1")
      expect(resourceAttributeValues(own, settingsAtFault)).toStrictEqual([names(faults)])
      expect(resourceAttributeValues(own, "preets.outcome")).toStrictEqual(["invalid"])
    }),
    waiting
  )

  it.live("ends that span as an error, with the failure as its one exception", () =>
    Effect.gen(function*() {
      const { traces } = yield* reported({ REDIS_URL: "not a url" })
      expect(occurrences(traces, spanNameTag, invalidSpan)).toBe(1)
      expect(traces.includes(errorStatus)).toBe(true)
      expect(occurrences(traces, eventNameTag, "exception")).toBe(1)
      expect(resourceAttributeValues(traces, "exception.type")).toStrictEqual(["InvalidConfiguration"])
      // The start of the error's own stack trace.
      expect(traces.toString("utf8")).toContain("InvalidConfiguration: \n    at ")
    }))
})

/** The settings whose value the span carries when they are at fault, each with its attribute. */
const sentValues = {
  REDIS_URL: "preets.configuration.redis_url",
  NODE_ENV: "preets.configuration.node_env",
  BROWSER_TRACING_ENABLED: "preets.configuration.browser_tracing_enabled",
  TELEMETRY_EXPORT_TIMING: "preets.configuration.telemetry_export_timing"
} as const

// An operator reads on the span exactly what was written, in every such setting but a credential setting.
describe("The values a start sends of settings at fault", () => {
  it.live.prop(
    "are on the span as they were written, and no valid setting's value is",
    [faultsBesideTelemetry],
    Effect.fnUntraced(function*([{ env, faults }]) {
      const { traces } = yield* reported(env)
      expect(Record.map(sentValues, (attribute) => resourceAttributeValues(traces, attribute))).toStrictEqual(
        Record.map(
          sentValues,
          (_, name) =>
            faults.some(({ problem, setting }) => setting === name && problem === "Invalid") ? [env[name]] : []
        )
      )
    }),
    waiting
  )

  // Fixed text, since a generated value as short as `1` would be found in any log record.
  for (
    const [setting, written] of [
      ["REDIS_URL", "qzstore7 "],
      ["NODE_ENV", "QzMode7 "],
      ["BROWSER_TRACING_ENABLED", "QzSwitch7 "],
      ["TELEMETRY_EXPORT_TIMING", " qztiming7"]
    ] as const
  ) {
    it.live(
      `are not in the log record, for ${setting}`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(() => ({ [setting]: written }))
          const body = bodies(collector, "/v1/logs")
          // The record was sent, so the absence below is not silence.
          expect(occurrences(body, stringValueTag, invalidRecord)).toBeGreaterThan(0)
          expect(body.toString("latin1").toLowerCase()).not.toContain(written.trim().toLowerCase())
        }),
      { timeout }
    )
  }
})

/** How protobuf writes `value` as an attribute's integer, since a number would not be found as text. */
const integerAttribute = (value: number) => {
  const bytes = [0x18]
  for (let rest = value; rest > 0; rest = Math.floor(rest / 128)) bytes.push(rest % 128 + (rest >= 128 ? 128 : 0))
  return Buffer.from(bytes).toString("latin1")
}

/** A value as text, in base64 and, for a port, as a number. */
const formsOf = (value: string) => [
  value.toLowerCase(),
  Buffer.from(value).toString("base64").replace(/=+$/, "").toLowerCase(),
  ...(/^\d+$/.test(value) ? [integerAttribute(Number(value)).toLowerCase()] : [])
]

describe("What a start that fails on its settings sends", () => {
  type Marker = (collector: URL) => string

  /** That the failure was sent and that no form of a marker was sent to `paths`, for a start with this address. */
  const expectNothingOfIn = Effect.fnUntraced(function*(marker: Marker, paths: readonly string[], address: string) {
    const { collector } = yield* startedWith(() => ({
      NODE_ENV: "staging",
      OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=qzheader7",
      REDIS_PASSWORD: "qzstorepass7",
      REDIS_URL: address
    }))
    // The failure was sent, so the absence below is not silence.
    expect(occurrences(bodies(collector, "/v1/logs"), stringValueTag, invalidRecord)).toBeGreaterThan(0)
    expect(occurrences(bodies(collector, "/v1/traces"), spanNameTag, invalidSpan)).toBeGreaterThan(0)
    const sent = paths.map((path) => bodies(collector, path).toString("latin1").toLowerCase())
    expect(formsOf(marker(collector.url)).filter((form) => sent.some((body) => body.includes(form)))).toStrictEqual([])
  })

  /**
   * With an invalid address that parses as a URL, one that no parser takes apart, one with an IP address, and a valid one
   * beside another setting at fault.
   */
  const expectNothingOf = (marker: Marker, paths: readonly string[]) =>
    Effect.forEach([
      "redis://qzuser7:qzurlpass7@qzhost7.example.test:47017/qzpath7",
      "redis://qzuser7:qzurlpass7@qzhost7.example.test:47017x/qzpath7",
      "rediss://192.0.2.77:47017/qzpath7",
      "rediss://192.0.2.77:47017"
    ], (address) => expectNothingOfIn(marker, paths, address))

  const outsideSpans = ["/v1/logs", "/v1/metrics"]
  const everywhere = [...outsideSpans, "/v1/traces"]

  for (
    const [name, marker] of [
      ["the session store password", "qzstorepass7"],
      ["the collector header value", "qzheader7"]
    ] as const
  ) {
    it.live(
      `SPEC-SYS-003: holds nothing of ${name}`,
      () => expectNothingOf(() => marker, everywhere),
      { timeout }
    )
  }

  const addressParts: readonly (readonly [string, Marker])[] = [
    ["the password in the session store address", () => "qzurlpass7"],
    ["the port in the session store address", () => "47017"],
    ["the IP address in the session store address", () => "192.0.2.77"],
    ["the collector endpoint's IP address", ({ hostname }) => hostname],
    ["the collector endpoint's port", ({ port }) => port]
  ]

  for (const [name, marker] of addressParts) {
    it.live(
      `SPEC-SYS-003: holds nothing of ${name} outside its spans`,
      () => expectNothingOf(marker, outsideSpans),
      { timeout }
    )
  }

  // SPEC-SYS-003 lets a span carry the endpoint too. This start has no reason to send it, since it is not at fault.
  for (const [name, marker] of addressParts.filter(([name]) => name.startsWith("the collector endpoint's"))) {
    it.live(
      `sends nothing of ${name}, in its spans either`,
      () => expectNothingOf(marker, everywhere),
      { timeout }
    )
  }
})

describe("A start that fails on its settings", () => {
  // Only batch timing, the default in production, makes a flush of the log records wait for the collector.
  for (const timing of ["immediate", "batch"] as const) {
    it.live(
      `SPEC-START-017: waits at most 3 seconds for a collector that never replies, with ${timing} export`,
      () =>
        Effect.gen(function*() {
          const server = yield* recordingServer()
          const from = performance.now()
          yield* Effect.result(started({
            OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${server.port.toString()}`,
            REDIS_URL: "not a url",
            TELEMETRY_EXPORT_TIMING: timing
          }))
          const millis = performance.now() - from
          expect(server.connections()).toBeGreaterThan(0)
          expect(millis).toBeLessThan(4500)
        }),
      { timeout: 15_000 }
    )
  }
})

// An operator who turns telemetry off changes one setting and leaves the others as they are.
describe("A start with telemetry off", () => {
  /** The local collector's address where `env` has one that parses, so that a contact would be seen. */
  const endpointOf = (env: EnvironmentRecord, collector: URL) =>
    URL.canParse(env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "") ? collector.href : env.OTEL_EXPORTER_OTLP_ENDPOINT

  it.live.prop(
    "SPEC-START-020, SPEC-START-025: completes and contacts no collector, whatever telemetry's other settings hold",
    [telemetryOffConfiguration],
    ([{ env }]) =>
      Effect.scoped(Effect.gen(function*() {
        const redis = yield* fakeRedis()
        const collector = yield* fakeCollector()
        const outcome = yield* Effect.result(started({
          ...env,
          OTEL_EXPORTER_OTLP_ENDPOINT: endpointOf(env, collector.url),
          // The local Redis asks for none.
          REDIS_PASSWORD: undefined,
          REDIS_URL: redis.url.href
        }))
        expect(Result.map(outcome, () => "completed")).toStrictEqual(Result.succeed("completed"))
        expect(collector.connections()).toBe(0)
      })),
    wholeStarts
  )

  it.live("SPEC-START-019: still fails when Redis refuses", () =>
    Effect.gen(function*() {
      // Asks for a password that is not set.
      const redis = yield* fakeRedis({ password: "secret" })
      const failure = yield* Effect.flip(started({ OTEL_SDK_DISABLED: "true", REDIS_URL: redis.url.href }))
      expect(failure.reason).toStrictEqual(
        new ServicesDidNotAnswer({ services: [{ reason: "RefusedCredentials", service: "redis" }] })
      )
    }), timeout)

  it.live.prop(
    "SPEC-START-020: names only the settings at fault and contacts no collector",
    [faultsWithTelemetryOff],
    ([{ env, faults }]) =>
      Effect.scoped(Effect.gen(function*() {
        const collector = yield* fakeCollector()
        const failure = yield* Effect.flip(
          started({ ...env, OTEL_EXPORTER_OTLP_ENDPOINT: endpointOf(env, collector.url) })
        )
        expect(failure).toStrictEqual(new StartupFailed({ reason: new InvalidConfiguration({ settings: faults }) }))
        expect(collector.connections()).toBe(0)
      })),
    wholeStarts
  )
})

// An operator sets one timing for spans, log records and the browser's traces, and gets the runtime mode's default by
// leaving it unset.
describe("The export timing of a started runtime", () => {
  for (
    const [set, mode, timing] of [
      ["batch", undefined, "batch"],
      ["immediate", "production", "immediate"],
      [undefined, undefined, "immediate"],
      [undefined, "production", "batch"]
    ] as const
  ) {
    const given = `with the timing ${set ?? "unset"} and the runtime mode ${mode ?? "unset"}`
    const environment = { BROWSER_TRACING_ENABLED: "true", NODE_ENV: mode, TELEMETRY_EXPORT_TIMING: set }

    it.live(
      `${
        timing === "batch" ? "holds" : "sends"
      } an ended span and a log record ${given}, and sends each once by its end`,
      () =>
        Effect.gen(function*() {
          const { collector, outcome } = yield* startedWith(() => environment)
          const runtime = yield* Effect.fromResult(outcome)
          const sent = () => ({
            effectLogs: occurrences(bodies(collector, "/v1/logs"), stringValueTag, "held Effect log"),
            effectSpans: occurrences(bodies(collector, "/v1/traces"), spanNameTag, "held Effect span"),
            logs: occurrences(bodies(collector, "/v1/logs"), stringValueTag, "held log record"),
            spans: occurrences(bodies(collector, "/v1/traces"), spanNameTag, "held")
          })
          const all = (count: number) => ({ effectLogs: count, effectSpans: count, logs: count, spans: count })
          // Through the OpenTelemetry globals, as a library does, and through Effect, as the application does.
          yield* heldSpan
          yield* Effect.log("held Effect log").pipe(
            Effect.withSpan("held Effect span"),
            Effect.provide(yield* runtime.contextEffect)
          )
          logs.getLogger("test").emit({ body: "held log record" })
          // Far longer than an immediate export takes, and far shorter than a batch waits.
          yield* Effect.sleep("500 millis")
          expect(sent()).toStrictEqual(all(timing === "batch" ? 0 : 1))
          yield* runtime.disposeEffect
          expect(sent()).toStrictEqual(all(1))
        }),
      timeout
    )

    it.live(`gives browser tracing the timing ${timing} ${given}`, () =>
      Effect.gen(function*() {
        const { outcome } = yield* startedWith(() => environment)
        const runtime = yield* Effect.fromResult(outcome)
        expect(Context.get(yield* runtime.contextEffect, BrowserTracing).settings?.exportTiming).toBe(timing)
      }), timeout)
  }
})
