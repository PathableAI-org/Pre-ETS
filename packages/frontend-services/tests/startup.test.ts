/** The whole pipeline: only what joining the steps adds. Each step's own rules are tested beside that step. */
import { describe, expect, expectTypeOf, it } from "@effect/vitest"
import { logs } from "@opentelemetry/api"
import { type Brand, Context, Duration, Effect, Result } from "effect"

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
import { fakeCollector, fakeRedis, recordingServer } from "./helpers/local-servers.ts"
import { heldSpan } from "./helpers/otel-globals.ts"
import { enableOtelSdk } from "./helpers/otel-sdk-enabled.ts"
import { bodies, occurrences, resourceAttributeValues, spanNameTag, stringValueTag } from "./helpers/otlp.ts"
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

/** Settings that are not telemetry's and are at fault, over a collector and a Redis that both work. */
const otherFaults = [
  {
    fault: { problem: "Invalid", setting: "REDIS_URL" },
    name: "a session store address with a path",
    overrides: (redis: URL): EnvironmentRecord => ({ REDIS_URL: `redis://127.0.0.1:${redis.port}/0` })
  },
  {
    fault: { problem: "Missing", setting: "REDIS_URL" },
    name: "no session store address",
    overrides: (): EnvironmentRecord => ({ REDIS_URL: undefined })
  },
  {
    fault: { problem: "Invalid", setting: "NODE_ENV" },
    name: "an unknown runtime mode",
    overrides: (): EnvironmentRecord => ({ NODE_ENV: "staging" })
  }
] as const

/** Settings at fault that the spec does not list, so no claim speaks of them. Telemetry starts with default timing. */
const unlistedFaults = [
  {
    fault: { problem: "Invalid", setting: "BROWSER_TRACING_ENABLED" },
    name: "an invalid browser tracing switch",
    overrides: (): EnvironmentRecord => ({ BROWSER_TRACING_ENABLED: "maybe" })
  },
  {
    fault: { problem: "Invalid", setting: "TELEMETRY_EXPORT_TIMING" },
    name: "an invalid export timing",
    overrides: (): EnvironmentRecord => ({ TELEMETRY_EXPORT_TIMING: "sometimes" })
  }
] as const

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

describe("A start with an invalid setting that is not telemetry's", () => {
  for (const { name, overrides } of otherFaults) {
    it.live(
      `SPEC-START-008: sends the collector the failure as a log record with ${name}`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(overrides)
          expect(occurrences(bodies(collector, "/v1/logs"), stringValueTag, invalidRecord)).toBeGreaterThan(0)
        }),
      { fails: true, timeout }
    )

    it.live(
      `SPEC-START-008: sends the collector the failure as a span with ${name}`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(overrides)
          expect(occurrences(bodies(collector, "/v1/traces"), spanNameTag, invalidSpan)).toBeGreaterThan(0)
        }),
      { fails: true, timeout }
    )
  }

  for (const { fault, name, overrides } of unlistedFaults) {
    it.live(
      `sends the collector one log record and one span that name the setting with ${name}`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(overrides)
          const logs = bodies(collector, "/v1/logs")
          const traces = bodies(collector, "/v1/traces")
          expect(occurrences(logs, stringValueTag, invalidRecord)).toBe(1)
          expect(occurrences(traces, spanNameTag, invalidSpan)).toBe(1)
          // The span holds the name twice when the log record is also an event on it.
          expect(
            [logs, traces].map((
              body
            ) => [...new Set(resourceAttributeValues(body, "preets.configuration.settings_at_fault"))])
          ).toStrictEqual([[fault.setting], [fault.setting]])
        }),
      { fails: true, timeout }
    )
  }

  const expectStopped = Effect.fnUntraced(
    function*({ fault, overrides }: (typeof otherFaults | typeof unlistedFaults)[number]) {
      const { outcome, redis } = yield* startedWith(overrides)
      expect(outcome).toStrictEqual(
        Result.fail(new StartupFailed({ reason: new InvalidConfiguration({ settings: [fault] }) }))
      )
      expect(redis.connections()).toBe(0)
    }
  )

  for (const faulty of otherFaults) {
    it.live(
      `SPEC-START-001, SPEC-CONFIG-004: never contacts Redis and names the setting with ${faulty.name}`,
      () => expectStopped(faulty),
      timeout
    )
  }

  for (const faulty of unlistedFaults) {
    it.live(
      `SPEC-START-001: never contacts Redis and names the setting with ${faulty.name}`,
      () => expectStopped(faulty),
      timeout
    )
  }
})

// An operator searches the collector for these names and attributes to find which settings stopped a start.
describe("The telemetry a start sends about settings at fault", () => {
  for (
    const [names, overrides] of [
      ["REDIS_URL", { REDIS_URL: "not a url" }],
      ["REDIS_URL,NODE_ENV", { NODE_ENV: "staging", REDIS_URL: undefined }]
    ] as const
  ) {
    it.live(
      `names ${names} on one log record`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(() => overrides)
          const body = bodies(collector, "/v1/logs")
          expect(occurrences(body, stringValueTag, invalidRecord)).toBe(1)
          expect(resourceAttributeValues(body, "preets.configuration.settings_at_fault")).toStrictEqual([names])
        }),
      { fails: true, timeout }
    )

    it.live(
      `names ${names} on one span, whose outcome is invalid`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(() => overrides)
          const body = bodies(collector, "/v1/traces")
          expect(occurrences(body, spanNameTag, invalidSpan)).toBe(1)
          // A log record made inside the span is also an event on it, after the span's own attributes.
          const [attributes = ""] = body.toString("latin1").split(invalidRecord)
          const own = Buffer.from(attributes, "latin1")
          expect(resourceAttributeValues(own, "preets.configuration.settings_at_fault")).toStrictEqual([names])
          expect(resourceAttributeValues(own, "preets.outcome")).toStrictEqual(["invalid"])
        }),
      { fails: true, timeout }
    )
  }
})

/** The settings whose value the span carries when they are at fault, each with its attribute, a good and a bad value. */
const sentValues = [
  ["NODE_ENV", "preets.configuration.node_env", "production", "QzMode7 "],
  ["BROWSER_TRACING_ENABLED", "preets.configuration.browser_tracing_enabled", "false", "QzSwitch7 "],
  ["TELEMETRY_EXPORT_TIMING", "preets.configuration.telemetry_export_timing", "immediate", " qztiming7"]
] as const

// An operator reads on the span exactly what was written, spaces and capitals included, for the settings that hold no secret and no address.
describe("The values a start sends of settings at fault", () => {
  const good = Object.fromEntries(sentValues.map(([setting, , valid]) => [setting, valid]))

  for (const [setting, attribute, , written] of sentValues) {
    it.live(
      `gives the value of ${setting} on the span, and of no setting that is valid`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(() => ({ ...good, [setting]: written }))
          const body = bodies(collector, "/v1/traces")
          expect(Object.fromEntries(sentValues.map(([, name]) => [name, resourceAttributeValues(body, name)])))
            .toStrictEqual(
              Object.fromEntries(sentValues.map(([, name]) => [name, name === attribute ? [written] : []]))
            )
        }),
      { fails: true, timeout }
    )

    it.live(
      `keeps the value of ${setting} out of the log record`,
      () =>
        Effect.gen(function*() {
          const { collector } = yield* startedWith(() => ({ ...good, [setting]: written }))
          const body = bodies(collector, "/v1/logs")
          // The record was sent, so the absence below is not silence.
          expect(occurrences(body, stringValueTag, invalidRecord)).toBeGreaterThan(0)
          expect(body.toString("latin1").toLowerCase()).not.toContain(written.trim().toLowerCase())
        }),
      { fails: true, timeout }
    )
  }

  it.live(
    "gives the value of each setting at fault on the span, when several are",
    () =>
      Effect.gen(function*() {
        const { collector } = yield* startedWith(() => ({
          ...Object.fromEntries(sentValues.map(([setting, , , written]) => [setting, written])),
          REDIS_URL: undefined
        }))
        const body = bodies(collector, "/v1/traces")
        expect(sentValues.map(([, attribute]) => resourceAttributeValues(body, attribute)))
          .toStrictEqual(sentValues.map(([, , , written]) => [written]))
      }),
    { fails: true, timeout }
  )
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

  /** With an address that parses as a URL, and with one that does not, whose parts no parser can take out. */
  const expectNothingOf = (marker: Marker, paths: readonly string[]) =>
    Effect.forEach([
      "redis://qzuser7:qzurlpass7@qzhost7.example.test:47017/qzpath7",
      "redis://qzuser7:qzurlpass7@qzhost7.example.test:47017/qzpath7 x"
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
      { fails: true, timeout }
    )
  }

  const addressParts: readonly (readonly [string, Marker])[] = [
    ["the password in the session store address", () => "qzurlpass7"],
    ["the port in the session store address", () => "47017"],
    ["the collector endpoint's IP address", ({ hostname }) => hostname],
    ["the collector endpoint's port", ({ port }) => port]
  ]

  for (const [name, marker] of addressParts) {
    it.live(
      `SPEC-SYS-003: holds nothing of ${name} outside its spans`,
      () => expectNothingOf(marker, outsideSpans),
      { fails: true, timeout }
    )
  }

  // The claim lets a span carry an address as written. This start names the setting and leaves out its value.
  for (
    const [name, marker] of [
      ...addressParts,
      ["the user in the session store address", () => "qzuser7"],
      ["the host in the session store address", () => "qzhost7.example.test"],
      ["the path in the session store address", () => "qzpath7"]
    ] as const
  ) {
    it.live(
      `sends no address, in its spans either: nothing of ${name}`,
      () => expectNothingOf(marker, everywhere),
      { fails: true, timeout }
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
      { fails: true, timeout: 15_000 }
    )
  }

  it.live(
    "SPEC-START-020: fails and contacts no collector with telemetry off and an invalid session store address",
    () =>
      Effect.gen(function*() {
        const { collector, outcome } = yield* startedWith(() => ({ OTEL_SDK_DISABLED: "true", REDIS_URL: "not a url" }))
        expect(outcome).toStrictEqual(
          Result.fail(
            new StartupFailed({
              reason: new InvalidConfiguration({ settings: [{ problem: "Invalid", setting: "REDIS_URL" }] })
            })
          )
        )
        expect(collector.connections()).toBe(0)
      }),
    timeout
  )
})

// An operator who turns telemetry off changes one setting and leaves the others as they are.
describe("A start with telemetry off", () => {
  it.live(
    "SPEC-START-025: completes whatever the browser tracing switch and the export timing hold",
    () =>
      Effect.gen(function*() {
        const { outcome } = yield* startedWith(() => ({
          BROWSER_TRACING_ENABLED: "maybe",
          OTEL_SDK_DISABLED: "true",
          TELEMETRY_EXPORT_TIMING: "sometimes"
        }))
        expect(Result.isSuccess(outcome)).toBe(true)
      }),
    timeout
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
            logs: occurrences(bodies(collector, "/v1/logs"), stringValueTag, "held log record"),
            spans: occurrences(bodies(collector, "/v1/traces"), spanNameTag, "held")
          })
          yield* heldSpan
          logs.getLogger("test").emit({ body: "held log record" })
          // Far longer than an immediate export takes, and far shorter than a batch waits.
          yield* Effect.sleep("500 millis")
          expect(sent()).toStrictEqual(timing === "batch" ? { logs: 0, spans: 0 } : { logs: 1, spans: 1 })
          yield* runtime.disposeEffect
          expect(sent()).toStrictEqual({ logs: 1, spans: 1 })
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
