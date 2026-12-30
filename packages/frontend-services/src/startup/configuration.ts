/** The first step: judge a plain environment record. */
import { Brand, ConfigProvider, Effect, Record, Result, Schema } from "effect"

import { type EnvironmentRecord, EnvironmentSettings } from "./environment.js"
import { collect, InvalidConfiguration } from "./invalid-configuration.js"
import { judgeSessionStore, type SessionStoreSettings } from "./session-store.js"
import { judgeTelemetry, type TelemetrySettings } from "./telemetry-settings.js"

/** SPEC-START-011: made only by `validateConfiguration`, and the only thing `buildRuntime` takes. */
export type ValidConfiguration = Brand.Branded<
  { readonly redis: SessionStoreSettings; readonly telemetry: TelemetrySettings },
  "ValidConfiguration"
>

const validConfiguration = Brand.nominal<ValidConfiguration>()

export const validateConfiguration = Effect.fnUntraced(
  function*(env: EnvironmentRecord): Effect.fn.Return<ValidConfiguration, InvalidConfiguration> {
    // SPEC-CONFIG-023: an empty value is exactly as if it had not been provided. One of whitespace alone is not empty.
    const set = Record.filter(env, (value) => value !== "")
    // Every variable is an optional string, as the record's are, so a decode failure here is a defect.
    const written = yield* Effect.orDie(Schema.decodeUnknownEffect(EnvironmentSettings)(set))
    const provider = ConfigProvider.fromEnvRecord(set)
    const redis = yield* judgeSessionStore(provider)
    const judged = collect({ redis, telemetry: judgeTelemetry(written) })
    if (Result.isSuccess(judged)) return validConfiguration(judged.success)
    return yield* new InvalidConfiguration({ settings: judged.failure })
  }
)
