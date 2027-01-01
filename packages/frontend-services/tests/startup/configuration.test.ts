import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { inspect } from "node:util"

import { type EnvironmentRecord, InvalidConfiguration, StartupFailed } from "../../src/startup.ts"
import { started } from "../helpers/startup.ts"

type Fault = InvalidConfiguration["settings"][number]

/** The whole failure of a whole start, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(started(env))
  expect(failure).toStrictEqual(
    new StartupFailed({ reason: new InvalidConfiguration({ settings: [first, ...others] }) })
  )
})

// An operator corrects what the error names. So it names only what was judged, all of it at once and always in the
// order of `settingNames`, and repeats nothing that was written.
describe("Validating the configuration", () => {
  it.live(
    "names the telemetry setting at fault and no other setting, when others are at fault too",
    () =>
      expectFaults(
        {
          BROWSER_TRACING_ENABLED: "maybe",
          NODE_ENV: "staging",
          OTEL_EXPORTER_OTLP_ENDPOINT: "collector.example.test:4318",
          REDIS_PASSWORD: "",
          REDIS_URL: "rediss://user:secret@store.example.test",
          TELEMETRY_EXPORT_TIMING: "sometimes"
        },
        { problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_ENDPOINT" }
      ),
    { fails: true, timeout: 10_000 }
  )

  it.live(
    "names every other setting at fault at once, in a fixed order, once telemetry's settings are valid",
    () =>
      expectFaults(
        {
          BROWSER_TRACING_ENABLED: "maybe",
          NODE_ENV: "staging",
          // Nothing listens there, so a start that sends its failure is refused at once.
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:1",
          REDIS_URL: "rediss://user:secret@store.example.test",
          TELEMETRY_EXPORT_TIMING: "sometimes"
        },
        { problem: "Invalid", setting: "REDIS_URL" },
        { problem: "Invalid", setting: "BROWSER_TRACING_ENABLED" },
        { problem: "Invalid", setting: "TELEMETRY_EXPORT_TIMING" },
        { problem: "Invalid", setting: "NODE_ENV" }
      ),
    10_000
  )

  for (
    const [wrong, overrides, setting, problem] of [
      ["an invalid telemetry switch", { OTEL_SDK_DISABLED: "maybe" }, "OTEL_SDK_DISABLED", "Invalid"],
      ["a missing collector endpoint", {}, "OTEL_EXPORTER_OTLP_ENDPOINT", "Missing"]
    ] as const
  ) {
    it.live(
      `names ${wrong} and no other setting, when others are at fault too`,
      () => expectFaults({ NODE_ENV: "staging", REDIS_URL: "not a url", ...overrides }, { problem, setting }),
      { fails: true, timeout: 10_000 }
    )
  }

  it.live("names every other setting at fault at once, in a fixed order, with telemetry off", () =>
    expectFaults(
      { NODE_ENV: "staging", OTEL_SDK_DISABLED: "true", REDIS_URL: "not a url" },
      { problem: "Invalid", setting: "REDIS_URL" },
      { problem: "Invalid", setting: "NODE_ENV" }
    ))

  // The row of docs/spec/system/start.md's environment examples for a collector with headers set.
  it.live(
    "SPEC-CONFIG-031: names the collector headers alone beside the runtime mode Development, which is also at fault",
    () =>
      expectFaults(
        {
          NODE_ENV: "Development",
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector.example.test:4318",
          OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k",
          REDIS_URL: "rediss://store.example.test"
        },
        { problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_HEADERS" }
      ),
    { fails: true, timeout: 10_000 }
  )

  const marker = "qzvalue7"
  for (
    const [setting, overrides] of [
      ["REDIS_URL", { REDIS_PASSWORD: marker, REDIS_URL: `redis://${marker}:${marker}@${marker}.example.test` }],
      ["OTEL_SDK_DISABLED", { OTEL_SDK_DISABLED: marker }],
      ["OTEL_EXPORTER_OTLP_ENDPOINT", { OTEL_EXPORTER_OTLP_ENDPOINT: `ftp://${marker}.example.test` }],
      ["OTEL_EXPORTER_OTLP_HEADERS", { OTEL_EXPORTER_OTLP_HEADERS: marker }],
      ["BROWSER_TRACING_ENABLED", { BROWSER_TRACING_ENABLED: marker }],
      ["TELEMETRY_EXPORT_TIMING", { TELEMETRY_EXPORT_TIMING: marker }],
      ["NODE_ENV", { NODE_ENV: marker }]
    ] as const
  ) {
    it.live(
      `fails naming ${setting} and holding neither what was written nor a cause`,
      () =>
        Effect.gen(function*() {
          const failure = yield* Effect.flip(started({
            // Nothing listens there, so a start that sends its failure is refused at once.
            OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:1",
            REDIS_URL: "redis://127.0.0.1:1",
            ...overrides
          }))
          // `cause` is not enumerable, so the hidden properties are read too.
          const shown = inspect(failure, { depth: Infinity, showHidden: true })
          expect(shown).toContain(setting)
          expect(shown.toLowerCase()).not.toContain(marker)
          expect([failure.cause, failure.reason.cause]).toStrictEqual([undefined, undefined])
        }),
      10_000
    )
  }
})
