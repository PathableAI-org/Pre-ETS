/** The first step: judge a plain environment record. */
import { Brand, ConfigProvider, Effect, Result, Schema } from "effect"

import type { EnvironmentRecord } from "./environment.js"
import { collect, InvalidConfiguration, optional } from "./invalid-configuration.js"
import { judgeSessionStore, type SessionStoreSettings } from "./session-store.js"
import { judgeTelemetry, type TelemetrySettings } from "./telemetry-settings.js"

/** SPEC-START-011: made only by `validateConfiguration`, and the only thing `buildRuntime` takes. */
export type ValidConfiguration = Brand.Branded<
  { readonly redis: SessionStoreSettings; readonly telemetry: TelemetrySettings },
  "ValidConfiguration"
>

const validConfiguration = Brand.nominal<ValidConfiguration>()

/** SPEC-START-011: made only by `validateTelemetrySettings`, and the only thing `startTelemetry` takes. */
export type ValidTelemetrySettings = Brand.Branded<TelemetrySettings, "ValidTelemetrySettings">

/** Judges telemetry's settings alone. Not built: it dies. */
export const validateTelemetrySettings = (
  _env: EnvironmentRecord
): Effect.Effect<ValidTelemetrySettings, InvalidConfiguration> =>
  Effect.die(new Error("validateTelemetrySettings is not built"))

const RuntimeMode = Schema.Literals(["development", "production", "test"])

export const validateConfiguration = Effect.fnUntraced(
  function*(env: EnvironmentRecord): Effect.fn.Return<ValidConfiguration, InvalidConfiguration> {
    // SPEC-CONFIG-023: the provider reads an empty value as unset. One of whitespace alone is not empty.
    const provider = ConfigProvider.fromEnvRecord(env)
    // SPEC-CONFIG-004: judged in every configuration, whatever the telemetry switch says.
    const judgedMode = yield* optional(provider, "NODE_ENV", RuntimeMode, undefined)
    // SPEC-CONFIG-031: only `development` says local development. An invalid mode counts as unset here, so the other
    // settings get the rules of a deployed environment.
    const mode = Result.getOrElse(judgedMode, () => undefined)
    const localDevelopment = mode === "development"
    const judged = collect({
      redis: yield* judgeSessionStore(provider, localDevelopment),
      telemetry: yield* judgeTelemetry(provider, localDevelopment, mode),
      // Last, so that its fault is named in the order of `settingNames`.
      mode: judgedMode
    })
    if (Result.isSuccess(judged)) {
      const { redis, telemetry } = judged.success
      return validConfiguration({ redis, telemetry })
    }
    return yield* new InvalidConfiguration({ settings: judged.failure })
  }
)
