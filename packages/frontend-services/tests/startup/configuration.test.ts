import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"

import { InvalidConfiguration, validateConfiguration } from "../../src/startup.ts"

describe("Validating the configuration", () => {
  it.effect(
    "V-002 names every setting at fault at once, in the environment variable table's order",
    () =>
      Effect.gen(function*() {
        const failure = yield* Effect.flip(validateConfiguration({
          BROWSER_TRACING_ENABLED: "maybe",
          OTEL_EXPORTER_OTLP_ENDPOINT: "collector.example.test:4318",
          OTEL_SERVICE_NAME: "pre-ets-frontend",
          REDIS_PASSWORD: "",
          REDIS_URL: "rediss://user:secret@store.example.test"
        }))
        expect(failure).toStrictEqual(
          new InvalidConfiguration({
            settings: [
              { problem: "Invalid", setting: "REDIS_URL" },
              { problem: "Invalid", setting: "OTEL_EXPORTER_OTLP_ENDPOINT" },
              { problem: "Invalid", setting: "BROWSER_TRACING_ENABLED" }
            ]
          })
        )
      })
  )
})
