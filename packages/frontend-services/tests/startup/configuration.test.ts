import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { inspect } from "node:util"

import { type EnvironmentRecord, InvalidConfiguration, StartupFailed } from "../../src/startup.ts"
import { type Fault, faultInTelemetry } from "../helpers/configuration.ts"
import { fakeCollector } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"
import { started } from "../helpers/startup.ts"

enableOtelSdk()

/** The whole failure of a whole start, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(Effect.scoped(started(env)))
  expect(failure).toStrictEqual(
    new StartupFailed({ reason: new InvalidConfiguration({ settings: [first, ...others] }) })
  )
})

// An operator corrects what the error names. So it names only what was judged, and repeats nothing that was written.
describe("Validating the configuration", () => {
  it.live.prop(
    "names the telemetry setting at fault and no other setting, whatever the others hold",
    [faultInTelemetry],
    ([{ env, faults }]) => expectFaults(env, ...faults),
    // One mistake among those drawn, such as an endpoint with a user name alone, comes up in one run of 200.
    { arbitrary: { runs: 1000 }, fails: true, timeout: 20_000 }
  )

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

  // Fixed text, since a generated value as short as `a` would be found in any error.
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
          const collector = yield* fakeCollector()
          const failure = yield* Effect.flip(started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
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
