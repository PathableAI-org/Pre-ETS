/** The settings judgements: telemetry's own, before telemetry starts, and then every other. */
import { Brand, ConfigProvider, Effect, Result, Schema } from "effect"

import type { EnvironmentRecord } from "./environment.js"
import { collect, InvalidConfiguration, optional } from "./invalid-configuration.js"
import { judgeSessionStore } from "./session-store.js"
import { judgeBrowserTracing, judgeTelemetry, type ServerTelemetrySettings } from "./telemetry-settings.js"

/** SPEC-START-011: made only by `validateTelemetrySettings`, and the only thing `startTelemetry` takes. */
export type ValidTelemetrySettings = Brand.Branded<ServerTelemetrySettings, "ValidTelemetrySettings">

const validTelemetrySettings = Brand.nominal<ValidTelemetrySettings>()

const RuntimeMode = Schema.Literals(["development", "production", "test"])

/** The runtime mode as judged, and what it says for the rules of the other settings. */
const judgeMode = Effect.fnUntraced(function*(provider: ConfigProvider.ConfigProvider) {
  const judged = yield* optional(provider, "NODE_ENV", RuntimeMode, undefined)
  // SPEC-CONFIG-031: only `development` says local development. An invalid mode counts as unset here, so the other
  // settings get the rules of a deployed environment.
  const mode = Result.getOrElse(judged, () => undefined)
  return { judged, localDevelopment: mode === "development", mode }
})

/** Judges telemetry's settings alone. It names no other setting, whatever the others hold. */
export const validateTelemetrySettings = Effect.fnUntraced(
  function*(env: EnvironmentRecord): Effect.fn.Return<ValidTelemetrySettings, InvalidConfiguration> {
    // SPEC-CONFIG-023: the provider reads an empty value as unset. One of whitespace alone is not empty.
    const provider = ConfigProvider.fromEnvRecord(env)
    const { localDevelopment, mode } = yield* judgeMode(provider)
    const judged = yield* judgeTelemetry(provider, localDevelopment, mode)
    if (Result.isSuccess(judged)) return validTelemetrySettings(judged.success)
    return yield* new InvalidConfiguration({ settings: judged.failure })
  }
)

/** Judges every setting but telemetry's, beside telemetry's valid ones. It starts and contacts nothing. */
export const judgeSystemConfiguration = Effect.fnUntraced(function*(
  telemetry: ValidTelemetrySettings,
  env: EnvironmentRecord
) {
  const provider = ConfigProvider.fromEnvRecord(env)
  // SPEC-CONFIG-004: the mode is judged in every configuration, whatever the telemetry switch says.
  const { judged: mode, localDevelopment } = yield* judgeMode(provider)
  const judged = collect({
    redis: yield* judgeSessionStore(provider, localDevelopment),
    ...(yield* judgeBrowserTracing(provider, telemetry)),
    // Last, so that its fault is named in the order of `settingNames`.
    mode
  })
  if (Result.isSuccess(judged)) {
    const { browserTracing, redis } = judged.success
    return { browserTracing, redis }
  }
  return yield* new InvalidConfiguration({ settings: judged.failure })
})
