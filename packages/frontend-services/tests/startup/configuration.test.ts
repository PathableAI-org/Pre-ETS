import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"

import { type EnvironmentRecord, InvalidConfiguration, StartupFailed } from "../../src/startup.ts"
import { type Fault, faultInTelemetry } from "../helpers/configuration.ts"
import { fakeCollector } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"
import { everythingIn, started } from "../helpers/startup.ts"

enableOtelSdk()

/** The whole failure of a whole start, so that a field holding a value would not compare equal. */
const expectFaults = Effect.fnUntraced(function*(env: EnvironmentRecord, first: Fault, ...others: readonly Fault[]) {
  const failure = yield* Effect.flip(Effect.scoped(started(env)))
  expect(failure).toStrictEqual(
    new StartupFailed({ reason: new InvalidConfiguration({ settings: [first, ...others] }) })
  )
})

// An operator corrects what the error names, so it names only what was judged. Whoever writes the error out relies on it
// holding no credential.
describe("Validating the configuration", () => {
  it.live.prop(
    "names the telemetry setting at fault and no other setting, whatever the others hold",
    [faultInTelemetry],
    ([{ env, faults }]) => expectFaults(env, ...faults),
    // One mistake among those drawn, such as an endpoint with a user name alone, comes up in one run of 200.
    { arbitrary: { runs: 1000 }, timeout: 20_000 }
  )

  // Fixed text, since a generated value as short as `a` would be found in any error.
  const marker = "qzvalue7"
  for (
    const [setting, overrides, written = ""] of [
      ["REDIS_URL", { REDIS_PASSWORD: marker, REDIS_URL: `redis://${marker}:${marker}@store.example.test` }],
      ["OTEL_SDK_DISABLED", { OTEL_SDK_DISABLED: marker }],
      ["OTEL_EXPORTER_OTLP_ENDPOINT", {
        OTEL_EXPORTER_OTLP_ENDPOINT: `https://${marker}:${marker}@collector.example.test`
      }, " in a URL"],
      ["OTEL_EXPORTER_OTLP_ENDPOINT", {
        OTEL_EXPORTER_OTLP_ENDPOINT: `https://${marker}:${marker}@collector.example.test:port`
      }, " in text that no parser reads as a URL"],
      ["OTEL_EXPORTER_OTLP_HEADERS", { OTEL_EXPORTER_OTLP_HEADERS: marker }],
      ["OTEL_EXPORTER_OTLP_HEADERS", {
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector.example.test",
        OTEL_EXPORTER_OTLP_HEADERS: `x-api-key=${marker}`
      }, " in headers for an unprotected endpoint"],
      ["BROWSER_TRACING_ENABLED", { BROWSER_TRACING_ENABLED: marker }],
      ["TELEMETRY_EXPORT_TIMING", { TELEMETRY_EXPORT_TIMING: marker }],
      ["NODE_ENV", { NODE_ENV: marker }]
    ] as const
  ) {
    it.live(
      `fails naming ${setting} and holding no credential and no written value but a host name${written}`,
      () =>
        Effect.gen(function*() {
          const collector = yield* fakeCollector()
          const failure = yield* Effect.flip(started({
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
            REDIS_URL: "redis://127.0.0.1:1",
            ...overrides
          }))
          const shown = everythingIn(failure)
          expect(shown).toContain(setting)
          expect(shown.toLowerCase()).not.toContain(marker)
        }),
      10_000
    )
  }
})
